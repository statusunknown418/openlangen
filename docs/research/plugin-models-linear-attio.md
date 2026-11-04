# Plugin models: Linear vs Attio (plus HubSpot, Twenty)

Research for openlangen's extensibility decision. Primary sources only, fetched 2026-11-03.

## Answers (2026-11-03)

1. **Linear's extension model is all outside-in.** A third party registers an OAuth2 app ([OAuth](https://linear.app/developers/oauth-2-0-authentication)). The app calls the public GraphQL API, which is "the same API we use internally" ([GraphQL](https://linear.app/developers/graphql)), either directly or through the typed `@linear/sdk` ([SDK](https://linear.app/developers/sdk)). It gets HTTPS webhooks ([Webhooks](https://linear.app/developers/webhooks)). Installing with `actor=app` makes the app a workspace member in its own right ([actor auth](https://linear.app/developers/oauth-actor-authorization)). "Linear for Agents" builds on that: agent sessions and activities are driven by webhooks ([Agents](https://linear.app/developers/agents)). The MCP server is hosted by Linear ([MCP](https://linear.app/docs/mcp)). Getting into the directory means filling in a form and passing a manual curation step, where Linear accepts apps built "by formal companies" ([Directory](https://linear.app/docs/integration-directory)).
2. **No.** I found no Linear facility that hosts or runs third-party code, and no UI-extension SDK. The docs say a webhook consumer must be "a publicly accessible HTTPS, non-localhost URL", and they suggest hosting it on Netlify, Vercel or Cloudflare ([Webhooks](https://linear.app/developers/webhooks)). Linear's sample agent runs on Cloudflare ([Agents](https://linear.app/developers/agents)). Apps can only show up inside Linear through UI that Linear renders from API data: attachments, agent activities, `externalUrls`, and `createAsUser` names.
3. **Linear permissions work at three levels.**
   - OAuth scopes: `read`, `write`, `issues:create`, `comments:create`, `admin`, plus app scopes such as `app:assignable`, `app:mentionable`, `customer:*` and `initiative:*`.
   - Admin approval: for an `actor=app` install, "admin permissions are required". On paid plans, admins can also require approval before any third-party app is installed.
   - Team access: the admin picks teams at install time and can change them later; a `PermissionChange` webhook fires when access changes ([Agents](https://linear.app/developers/agents), [Agent platform](https://linear.app/docs/agents-in-linear), [App approvals](https://linear.app/docs/third-party-application-approvals)).
4. **Attio runs app code itself.** Server functions run "inside a secure sandbox within the Attio infrastructure". The runtime is not Node-compatible and has a 30 s timeout. Client code is React built from Attio's own component set, and it renders record actions, bulk actions, record widgets, tabs, pages, workflow blocks, settings and dialogs ([SDK](https://docs.attio.com/sdk/overview), [Server functions](https://docs.attio.com/sdk/server/server-functions)). Permissions come from scopes plus a token level (workspace or user). Only admins can grant workspace-level access ([Auth](https://docs.attio.com/rest-api/guides/authentication)). The App Store requires Attio's code review; private apps are capped at 25 workspaces ([Lifecycle](https://docs.attio.com/share/the-publication-lifecycle)).
   **HubSpot is similar.** React UI extensions run in "a secure, sandboxed environment" ([UI ext](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensions/overview)). Serverless functions run on HubSpot's infrastructure, and installing an app that uses them requires an Enterprise subscription ([Serverless](https://developers.hubspot.com/docs/apps/developer-platform/add-features/serverless-functions/overview)). Permissions are OAuth scopes (required, optional, conditional). Marketplace listings are reviewed by HubSpot's Ecosystem Quality team ([Listing](https://developers.hubspot.com/docs/apps/developer-platform/list-apps/listing-your-app/listing-your-app)).
5. See [Comparison table](#comparison-table). Linear is API-and-webhooks only with no in-product code. Attio, HubSpot and Twenty all host sandboxed server code and in-product React UI. Twenty is the only one of these that can be self-hosted: its docs say apps work "against any Twenty instance, including self-hosted" ([Quick start](https://docs.twenty.com/developers/extend/apps/getting-started/quick-start)). It scopes apps with an RBAC role.

---

## 1. How third parties extend Linear

**OAuth2 apps.** You create an app at Settings → API → Applications. The authorize URL takes `client_id`, `redirect_uri`, `scope`, `state`, optional PKCE, and `actor=user|app`. Access tokens last 24 h and come with refresh tokens; every app was moved onto refresh tokens on 2026-04-01. A `client_credentials` grant is also available. It issues an `app`-actor token that covers "all public teams" and is valid for 30 days ([OAuth](https://linear.app/developers/oauth-2-0-authentication)). Apps can be defined as a URL-parameter or JSON manifest, with `distribution: private|public` and the webhook resource types to subscribe to ([Manifests](https://linear.app/developers/oauth-app-manifests)).

**App actor (`actor=app`).** "The user will instead authorize installing the app within the workspace, actions performed with the received OAuth token will come from the app itself… useful for agents and service accounts." `createAsUser` and `displayIconUrl` show as "User (via Application)". The older `actor=application` is deprecated ([actor auth](https://linear.app/developers/oauth-actor-authorization)). The app gets "a unique ID for each workspace" through `viewer { id }`, and an `actor=app` install cannot also request `admin` ([Agents](https://linear.app/developers/agents)). Rate limits are 5,000 req/h per user or app user. For app-actor installs they "dynamically increase… based on number of paid users" ([Rate limiting](https://linear.app/developers/rate-limiting)).

**Webhooks.**
- Webhooks are org-scoped, covering either all public teams or a single team. They exist for Issues, Attachments, Comments, Labels, Reactions, Projects, Project updates, Documents, Initiatives, Cycles, Customers, Customer Requests and Users, plus Issue SLA and OAuthApp revoked.
- Every delivery is signed with HMAC (`Linear-Signature`). Your endpoint must respond within 5 s; failed deliveries are retried at 1 min, 1 h and 6 h.
- "Only workspace admins, or OAuth applications with the `admin` scope, can create or read webhooks." When a workspace authorizes an OAuth app that has webhooks configured, Linear creates the webhook automatically ([Webhooks](https://linear.app/developers/webhooks)).
- Quotas: 30 webhooks per team and 50 per workspace ([Changelog](https://linear.app/changelog)).

**GraphQL API + SDK.** The endpoint is `https://api.linear.app/graphql`. It supports introspection and accepts either personal API keys or OAuth tokens ([GraphQL](https://linear.app/developers/graphql)). `@linear/sdk` is a TypeScript client generated from the schema ([SDK](https://linear.app/developers/sdk)). Linear also offers "Attachments": links to external resources that Linear renders on issues "similarly to GitHub Pull Requests", keyed idempotently by URL ([Attachments](https://linear.app/developers/attachments)).

**Agents API ("Linear for Agents").**
- Agents "behave similar to other users… can be @mentioned, delegated issues… App users are installed and managed by workspace admins."
- Building one costs nothing, and installed agents "do not count as billable users".
- To set one up, you enable webhooks with **Agent session events** turned on. Mentioning or delegating to the agent creates an `AgentSessionEvent` webhook ([Agents](https://linear.app/developers/agents)).
- The agent replies by emitting Agent Activities, which come in five server-validated types: `thought`, `action`, `elicitation`, `response`, `error`. It can also attach `externalUrls` and an Agent Plan checklist (tech preview).
- Timing: the receiver must return within 5 s, and the agent must post an activity within 10 s or the session is marked unresponsive ([Agent interaction](https://linear.app/developers/agent-interaction)).
- Elicitations can use a `select` signal ([Signals](https://linear.app/developers/agent-signals)).
- "Agents cannot sign in to the app, access admin functionality or manage users" ([Agent platform](https://linear.app/docs/agents-in-linear)).

**MCP server.** "Linear's MCP server follows the authenticated remote MCP spec, so the server is centrally hosted and managed." It runs at `https://mcp.linear.app/mcp` over Streamable HTTP and authenticates with OAuth 2.1 with dynamic client registration, or with a bearer token or API key. A read-only variant lives at `/mcp/readonly` ([MCP](https://linear.app/docs/mcp)). This is Linear's own code, not a way for third parties to plug in.

**Integration directory: listing and review.**
- The directory lists "over 250 integrations built by other apps and third parties". Linear tells users: "We recommend doing your own research into the integration owner and permissions."
- Admission criteria, quoted: "We'll accept integrations that we think are useful to the community and are built by formal companies. We generally do not accept scripts, low-effort/vibe coded or apps built by hobbyists."
- To submit, you fill in a Google Form and email assets (icons and 1–3 showcase images) to integrations@linear.app ([Directory](https://linear.app/docs/integration-directory), [dev copy](https://linear.app/developers/integration-directory)).
- Unverified: whether that review covers code or security. The page only describes an editorial and asset submission.

## 2. Does Linear run third-party code?

Linear does not run third-party code, based on everything below:
- Webhooks: "Your webhook consumer is a simple HTTP endpoint… available in a publicly accessible HTTPS, non-localhost URL." The docs then suggest "Netlify Functions, Vercel Functions, or Cloudflare Workers" ([Webhooks](https://linear.app/developers/webhooks)).
- Manifests: the webhook URL host "must not be a loopback host, private-network host, or `linear.app`" ([Manifests](https://linear.app/developers/oauth-app-manifests)).
- Sample agent: "built on our Typescript SDK and Cloudflare" ([Agents](https://linear.app/developers/agents)).
- Responsibility for agent data: "Agents themselves would be 3rd party integrations… we can't speak to how the agent provider operates" ([Agent platform](https://linear.app/docs/agents-in-linear)).
- Linear's docs index lists GraphQL, Webhooks, OAuth, Agents, SDK and Guides, and has no functions, sandbox or UI-extension section ([llms.txt](https://linear.app/llms.txt)).

Two caveats, neither of which is third-party app hosting:
- Linear's *own* Linear Agent "writes and tests the change in a secure cloud environment". Admins can add a repo's prepare script and environment variables to that environment ([Coding sessions](https://linear.app/docs/coding-sessions)). This runs customer repo code for a first-party agent.
- "Custom script" runs a local command on the user's machine through `~/.linear/coding-tools.json`: "Linear will run your command locally" ([Custom scripts](https://linear.app/docs/open-issues-with-custom-scripts)).

The in-Linear UI that apps can drive is entirely rendered by Linear from data the app sends: attachments, agent activities and plans, `externalUrls`, `createAsUser`, and the app's name and icon in mention menus.

## 3. Linear permission scoping

| Layer | Mechanism | Source |
|---|---|---|
| OAuth scopes | `read` is always included. Others: `write`, `issues:create`, `comments:create`, `timeSchedule:write`, `admin` ("never ask… unless absolutely needed") | [OAuth](https://linear.app/developers/oauth-2-0-authentication) |
| App scopes | `app:assignable`, `app:mentionable`, `customer:read/write`, `initiative:read/write`. Not combinable with `admin` | [Agents](https://linear.app/developers/agents) |
| Actor | `user` (the default) acts as the authorizing user. `app` acts as the app's own workspace member | [actor auth](https://linear.app/developers/oauth-actor-authorization) |
| Admin approval | `actor=app` install: "admin permissions are required". Most directory integrations need an admin to install. Paid plans can enable **Third-Party App Approvals**, where members request approval and admins or owners approve or deny | [Agents](https://linear.app/developers/agents), [Directory](https://linear.app/docs/integration-directory), [Approvals](https://linear.app/docs/third-party-application-approvals) |
| Team access | The installer "choose[s] which teams the agent has access to". Admins can change or revoke it at any time, and a `PermissionChange` / `teamAccessChanged` webhook reports `addedTeamIds` and `removedTeamIds`. Client-credentials tokens start with all public teams | [Agent platform](https://linear.app/docs/agents-in-linear), [Best practices](https://linear.app/developers/agent-best-practices), [OAuth](https://linear.app/developers/oauth-2-0-authentication) |
| API keys | Personal API keys can be limited to Read, Write, Admin, Create issues or Create comments, and to specific teams. Admins can stop members from creating keys at all | [API & Webhooks](https://linear.app/docs/api-and-webhooks) |

Unverified: whether a `user`-actor token is capped at the user's own team visibility. The docs describe `read` as "Read access for the user's account", which points that way, but they say nothing explicit. I also could not confirm whether app users can be granted *private* teams; I found no statement either way.

## 4. Comparison: Attio and HubSpot

### Attio App SDK
- **Where code runs.** "Apps run inside Attio's infrastructure and can surface custom UI directly inside Attio's interface" ([SDK](https://docs.attio.com/sdk/overview)).
  - Server functions (`*.server.ts`) run "inside a secure sandbox within the Attio infrastructure". The runtime "is not Node.js compatible", has a fixed 30 s timeout, and makes outbound calls from egress IP 35.195.204.73 ([Server functions](https://docs.attio.com/sdk/server/server-functions)).
  - Client-side `fetch` is not allowed, and only web globals are available: no `fs` or `http` ([Globals](https://docs.attio.com/sdk/server/available-globals)).
  - Workflow blocks run in the same sandbox ([Concepts](https://docs.attio.com/sdk/deep-dives/overview)).
  - Client code also runs in Attio's mobile app ([platform](https://docs.attio.com/sdk/system/platform)).
  - Unverified: the isolation mechanism for client code (worker or iframe). The docs say only that apps "embed Typescript React applications within the Attio interface" ([Overview](https://docs.attio.com/docs/overview)).
- **What apps can add.**
  - UI: record actions (record page and CMD+K), bulk record actions, record widgets, record tabs, object actions, call-recording text actions, full app pages, workspace settings pages, dialogs and toasts. All of these are built from Attio's own component library ([SDK](https://docs.attio.com/sdk/overview), [llms.txt](https://docs.attio.com/llms.txt)).
  - Server side: server functions, webhook handlers, a KV store, connections (OAuth to third parties), lifecycle events, and workflow triggers and steps.
- **Permissions.**
  - The app gets an `ATTIO_API_TOKEN` whose rights "depend on the scopes granted to your app" ([API token](https://docs.attio.com/sdk/server/attio-api-token)).
  - Tokens are either `workspace`-level (the default; only admins can grant it) or `user`-level (requires PKCE and is limited to that member's permissions). A non-admin can only *request* an install, and an admin must approve it ([Auth](https://docs.attio.com/rest-api/guides/authentication)).
- **Review and listing.**
  - The App Store requires review of the listing, design assets and code, and Attio aims to finish within 1 week ([Publishing](https://docs.attio.com/share/publishing-to-the-app-store)).
  - The code checklist covers no secrets in client code, verified webhooks, and no PII in logs ([Code review](https://docs.attio.com/share/code-review)).
  - Private invites skip review but show a warning, and unpublished apps max out at 25 workspaces ([Private invites](https://docs.attio.com/share/private-invites)).

### HubSpot UI extensions + serverless functions
- **UI extensions.** These are React components; at runtime, "HubSpot loads your extension in a secure, sandboxed environment".
  - Extension points include app cards on CRM records (`crm.record.tab` and sidebar), `crm.preview`, `helpdesk.sidebar`, app home pages and settings pages.
  - External calls go through `hubspot.fetch()`. Its default timeout is 15 s, configurable up to 120 s, with a cap of 20 concurrent requests per account ([UI ext](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensions/overview)).
  - The URLs it can call must be allowlisted in `permittedUrls`, and requests are signed so your backend can verify them ([Fetching data](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensibility/fetching-data)).
- **Serverless.** From platform `2026.03`, serverless functions "execute within HubSpot's infrastructure". An **Enterprise** subscription is required to install any app that uses them ([Serverless](https://developers.hubspot.com/docs/apps/developer-platform/add-features/serverless-functions/overview)). Apps with Sensitive Data scopes cannot use `hubspot.fetch()` or serverless functions ([UI ext](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensions/overview)).
- **Permissions.**
  - `requiredScopes`, `optionalScopes` and `conditionallyRequiredScopes` are declared in `app-hsmeta.json` ([App config](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/app-configuration)).
  - Installers must be a Super Admin or hold the Marketplace Access permission.
  - Tokens "do not reflect the permissions or limitations of what a user can do" ([OAuth](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/oauth/working-with-oauth)).
  - Distribution is either `private` (up to 10 accounts) or `marketplace` ([Auth overview](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/overview)).
- **Review.** The HubSpot Ecosystem Quality team reviews Marketplace listings ([Listing](https://developers.hubspot.com/docs/apps/developer-platform/list-apps/listing-your-app/listing-your-app)). App cards have a separate review, with first feedback within 10 business days ([App card](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensions/extension-points/app-cards/create-an-app-card)).

### Twenty (for the table)
- **What an app is.** A TypeScript package that defines objects and fields, logic functions, front components, skills and agents, and views ([Apps](https://docs.twenty.com/getting-started/core-concepts/apps)).
- **Where code runs.** Logic functions "execute in isolated Node.js processes, sandboxed from the host". Front components "run in Web Workers using Remote DOM… (not iframes)" ([Apps](https://docs.twenty.com/getting-started/core-concepts/apps)). The front-component page is more specific: the worker sits in "a sandboxed, opaque-origin iframe" and the UI renders natively in the page ([Front components](https://docs.twenty.com/developers/extend/apps/layout/front-components)).
- **Permissions.** Each app has a default role (`defineRole`) that sets object and field permissions and system flags, with row-level predicates on the Organization plan and above. "A run acting as a person can never exceed that role, nor theirs" ([Roles](https://docs.twenty.com/developers/extend/apps/config/roles), [Logic functions](https://docs.twenty.com/developers/extend/apps/logic/logic-functions)).
- **Publishing and review.** Apps are published with `twenty app publish` (to npm and the marketplace) or `--private` (a tarball to one server). A marketplace listing needs a security and quality review: publisher provenance, least-privilege permissions, and a privacy disclosure ([Publishing](https://docs.twenty.com/developers/extend/apps/operations/publishing), [Marketplace review](https://docs.twenty.com/developers/extend/apps/operations/marketplace-review)).

## Comparison table

| Platform | Where plugin code runs | Auth and permission model | Review and listing | UI inside the product? |
|---|---|---|---|---|
| **Linear** | Developer's own infrastructure only. Webhooks need a public HTTPS URL, and the docs suggest Netlify, Vercel or Cloudflare ([Webhooks](https://linear.app/developers/webhooks), [Agents](https://linear.app/developers/agents)) | OAuth2 scopes. `actor=user` or `actor=app`, where `app` needs an admin to install and gets per-team access chosen by the admin. Optional admin approval of all third-party apps on paid plans ([OAuth](https://linear.app/developers/oauth-2-0-authentication), [Agent platform](https://linear.app/docs/agents-in-linear), [Approvals](https://linear.app/docs/third-party-application-approvals)) | Form plus email to integrations@linear.app. Curated, "formal companies" only, no hobbyist or vibe-coded apps ([Directory](https://linear.app/docs/integration-directory)) | No custom UI. Only Linear-rendered surfaces: attachments, agent activities and plans, `externalUrls` ([Attachments](https://linear.app/developers/attachments), [Agent interaction](https://linear.app/developers/agent-interaction)) |
| **Attio** | Attio's infrastructure. Server functions run in a non-Node sandbox with a 30 s timeout, and client React runs inside Attio ([SDK](https://docs.attio.com/sdk/overview), [Server functions](https://docs.attio.com/sdk/server/server-functions)) | Scopes plus a workspace- or user-level token. Only admins grant workspace-level tokens, and member install requests need admin approval ([Auth](https://docs.attio.com/rest-api/guides/authentication)) | App Store requires a code, listing and asset review (target 1 week). Private invites skip review but are limited to 25 workspaces ([Publishing](https://docs.attio.com/share/publishing-to-the-app-store), [Lifecycle](https://docs.attio.com/share/the-publication-lifecycle)) | Yes: actions, widgets, tabs, pages, settings, workflow blocks ([SDK](https://docs.attio.com/sdk/overview)) |
| **HubSpot** | UI extensions in a HubSpot sandbox. Serverless functions on HubSpot's infrastructure, which needs Enterprise to install. Otherwise the developer's backend via `hubspot.fetch()` ([UI ext](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensions/overview), [Serverless](https://developers.hubspot.com/docs/apps/developer-platform/add-features/serverless-functions/overview)) | OAuth with required, optional and conditional scopes. Installer must be a Super Admin or have Marketplace Access. `permittedUrls` allowlist ([OAuth](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/oauth/working-with-oauth), [App config](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/app-configuration)) | Marketplace reviewed by the Ecosystem Quality team, plus a separate app-card review. Private apps limited to 10 accounts ([Listing](https://developers.hubspot.com/docs/apps/developer-platform/list-apps/listing-your-app/listing-your-app), [Auth overview](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/overview)) | Yes: app cards (record, preview, help desk), home pages, settings pages ([UI ext](https://developers.hubspot.com/docs/apps/developer-platform/add-features/ui-extensions/overview)) |
| **Twenty** | On the Twenty server, whether cloud or self-hosted. Logic functions in isolated Node processes; front components in a Web Worker (Remote DOM) inside an opaque-origin iframe ([Apps](https://docs.twenty.com/getting-started/core-concepts/apps), [Front components](https://docs.twenty.com/developers/extend/apps/layout/front-components)) | An app RBAC role covering objects, fields, flags and optional row-level rules. Runs as a person are capped by both the app's role and the person's ([Roles](https://docs.twenty.com/developers/extend/apps/config/roles)) | npm publish plus a marketplace security and quality review. Private tarball deploys skip review ([Marketplace review](https://docs.twenty.com/developers/extend/apps/operations/marketplace-review), [Publishing](https://docs.twenty.com/developers/extend/apps/operations/publishing)) | Yes: side panel, widgets, command menu, page layouts, views and navigation ([Apps](https://docs.twenty.com/developers/extend/apps/getting-started/quick-start)) |
