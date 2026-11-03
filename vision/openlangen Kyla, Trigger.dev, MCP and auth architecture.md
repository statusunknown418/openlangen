# openlangen: Kyla, Trigger.dev, MCP and auth architecture

Nov 3, 2026 · @Alvaro · *(Proposal)*

## Summary

Kyla becomes one TanStack AI agent in a new `packages/kyla`. `apps/web` runs her for chat, and a new `apps/jobs` (Trigger.dev) runs her for background work. Outside agents such as Claude and ChatGPT reach the same tools through an MCP endpoint in `apps/web`. Every caller, human or agent, is turned into the same `Actor` by one function in `packages/auth`, and `packages/core` checks that actor with `can()` before any write.

The proposal asks for six decisions:

1. **Add four packages and one app:** `packages/core` (business logic), `packages/ai` (models, keys, costs), `packages/kyla` (the agent), `packages/tools` (the tool catalog shared with MCP), and `apps/jobs` (Trigger.dev tasks).
2. **One tool catalog** feeds both Kyla and the MCP server. Each tool lists the session origins allowed to use it; config tools are never given to sessions started by an email or a job.
3. **One `resolveActor()`** in `packages/auth` handles every way of signing in: a browser cookie, an API key, an MCP OAuth token, or a Trigger.dev task payload.
4. **Extend Better Auth** with the organization, JWT, API key and OAuth provider plugins.
5. **Add `origin` and `scopes` to the actor.** Tasks carry the actor in their payload and re-check it when they run.
6. **Chat runs on Vercel, long work on Trigger.dev.** Resumable streams wait until after launch, because Kyla's real changes already arrive through Zero.

## Starting point

The repo is a Better-T-Stack fullstack monorepo: Bun workspaces, Turborepo and Biome, with API and auth mounted inside `apps/web` rather than a separate `apps/server`. Keep `bts.jsonc`: [Better-T-Stack's docs](https://www.better-t-stack.dev/docs/project-structure) say the CLI uses it to detect the stack when you run `create-better-t-stack add` later. Everything below is read from the file tree; the contents of `api`, `auth` and `config` are assumed and marked so.

| Path | Today | Change in this proposal |
| --- | --- | --- |
| `apps/web` | TanStack Start app on Vercel, serving the API and auth routes | Add the Kyla chat route, the MCP endpoint and the OAuth discovery routes |
| `apps/fumadocs` | Docs site | None. Later it can host the MCP and API docs |
| `packages/api` | oRPC routers and request context *(assumed)* | Context takes an `Actor` instead of a raw session; procedures call `packages/core` |
| `packages/auth` | Better Auth config *(assumed: email and password, Drizzle adapter)* | Add plugins and `resolveActor()` (Auth layer, below) |
| `packages/db` | Drizzle on `node-postgres`, a pool of 5, idle timeout 5 s, connection lifetime 1 h | Keep. Jobs create their own pool from the same function |
| `packages/config` | Shared TypeScript config; Better-T-Stack always creates it | Keep. Add the env schema for the new apps |
| `packages/infra` | Alchemy config that provisions Axiom observability on Cloudflare | Keep. Send `apps/jobs` and Kyla telemetry to the same Axiom setup |
| `scripts/sync-vercel-env.ts` | Pushes env vars to Vercel | Extend to push the same vars to Trigger.dev |

What the repo lacks for Kyla: a `packages/core` with one write path and `can()`, an actor that can be an agent, a jobs app, a model and key layer, a tool catalog, an MCP endpoint, and the Better Auth plugins for workspaces, tokens and OAuth.

## Target repo structure

The repo gains one app (`apps/jobs`) and four packages (`core`, `ai`, `tools`, `kyla`); `auth`, `api` and `db` change. The MCP server is small enough to live inside `apps/web`. File paths under `routes/` are illustrative; keep whatever naming Better-T-Stack generated.

```text
openlangen/
├─ apps/
│  ├─ web/            TanStack Start on Vercel (Node runtime)
│  │  └─ src/
│  │     ├─ routes/api/auth/…        Better Auth, now also /oauth2/* and discovery
│  │     ├─ routes/api/rpc/…         oRPC handler
│  │     ├─ routes/api/kyla/chat.ts  Kyla chat, streams the reply        NEW
│  │     ├─ routes/api/mcp.ts        MCP endpoint for outside agents     NEW
│  │     ├─ routes/consent.tsx       OAuth consent + workspace picker    NEW
│  │     ├─ routes/api/webhooks/…    Composio and Stripe webhooks in     NEW
│  │     └─ server/mcp.ts            createMCPServer from the catalog    NEW
│  ├─ jobs/           Trigger.dev tasks                                  NEW
│  │  ├─ trigger.config.ts           runtime: node-24
│  │  └─ src/trigger/kyla/…          reply sorting, weekly suggestions, research
│  └─ fumadocs/       docs site
├─ packages/
│  ├─ auth/     Better Auth + plugins, roles, resolveActor()           CHANGED
│  ├─ api/      oRPC router + contracts; context = { actor, db }       CHANGED
│  ├─ core/     domain functions (tx, actor, input), can(), audit      NEW
│  ├─ db/       Drizzle pool + schema (+ OAuth, Kyla tables)           CHANGED
│  ├─ ai/       TanStack AI adapters, BYOK keys, cost-ledger middleware NEW
│  ├─ tools/    tool catalog + origin gate → TanStack AI tools         NEW
│  ├─ kyla/     runKyla(), instructions, message store; /client types  NEW
│  ├─ config/   shared tsconfig + env schemas
│  └─ infra/    Alchemy: Axiom observability (Cloudflare)
└─ scripts/sync-vercel-env.ts   also pushes env vars to Trigger.dev    CHANGED
```

**Import rules.** Enforce them with a lint rule so they can't drift.

- `core` imports only `db`. It owns the `Actor` type and knows nothing about HTTP, Better Auth or AI.
- `auth` turns credentials into an `Actor`; it imports `db` and the `Actor` type from `core`.
- `api` imports `core`, `db` and the `Actor` type. Procedures stay thin: validate, call `core`, return.
- `tools` imports `api` (router and input schemas) and `@tanstack/ai`. It is the only place a tool is defined.
- `ai` is the only package that imports provider adapters such as `@tanstack/ai-anthropic`.
- `kyla` imports `tools`, `ai` and `db`. Browser code imports only `@openlangen/kyla/client`.
- Packages never import apps. `apps/web` imports only *types* from `apps/jobs`, to trigger tasks with a typed payload.
- Run Trigger.dev tasks on Node, not Bun: [Trigger.dev's config docs](https://trigger.dev/docs/trigger-config) call the Bun runtime experimental, and an [open issue](https://github.com/triggerdotdev/trigger.dev/issues/3272) shows Bun deploys failing on workspaces. Bun stays your package manager.

## Services and who calls what

Every request from outside passes through Better Auth and `resolveActor()` in `apps/web`, then reaches the shared packages; tasks in `apps/jobs` start from an actor in their payload instead.

&#91;embedded content: services and who calls what\]

Webhooks queue tasks in `apps/jobs`, and sequences there call `packages/core` directly. API-key clients use the same oRPC route as the browser. The dashed line is Zero pushing every committed change back to open tabs.

## Auth layer

Every request ends as one `Actor`, and `can()` in `packages/core` never sees how the caller signed in. `packages/auth` owns the step from credential to actor; `core` owns the decision.

### The actor

```ts
// packages/core/src/actor.ts
export type Origin = "app" | "chat" | "inbound" | "job" | "mcp" | "api";

export type Actor = {
  kind: "user" | "agent" | "system";
  userId: string;          // the human; or the agent's id ("kyla", an OAuth client id)
  orgId: string;           // the workspace this request acts in
  onBehalfOf?: string;     // required when kind is "agent": the human it works for
  agentSessionId?: string; // a kyla_session row, for Kyla
  origin: Origin;          // how the work started; the tool gate reads this
  scopes?: string[];       // from an API key or OAuth token; absent means the role decides
};
```

Two fields are new compared with blueprint 13.2: `origin` and `scopes`. An agent never exceeds the person it works for: `can()` checks the agent's own limits **and** the human's role, as the blueprint already requires.

### Every way a request is authenticated

| Caller | Credential | Checked by | Resulting actor |
| --- | --- | --- | --- |
| Browser app (UI, oRPC) | Better Auth session cookie | `auth.api.getSession()` | `user`, origin `app` |
| Zero sync | Short-lived JWT from the JWT plugin | Zero endpoints, against the JWKS | `user`, origin `app` |
| Kyla chat | Session cookie | `getSession()`, then a new `kyla_session` row | `agent` "kyla" for the user, origin `chat` |
| Outside agent over MCP | OAuth access token for `/api/mcp` | JWKS check in the MCP route | `agent` (the OAuth client) for the user, origin `mcp`, token scopes |
| Public API, scripts | API key | API key plugin | `user`, origin `api`, key scopes |
| Trigger.dev task | Actor in the payload, written by our server | `can()` reloads the membership when the task runs | as queued, re-checked |
| Webhooks in (Composio, Stripe) | Provider signature | Per-provider verifier | `system` for the mailbox or workspace owner, origin `inbound` |

### What to add to `packages/auth`

| Plugin | Why openlangen needs it | Notes |
| --- | --- | --- |
| Organization | Workspaces, members, roles, invitations; the active workspace on the session | Its access-control statements are the ones `can()` evaluates |
| JWT | Zero's short-lived tokens; required by the MCP plugin | Serves the JWKS that Zero and the MCP route verify against |
| API key | Keys for the public API and scripts | Map key permissions to `scopes` |
| MCP (`@better-auth/mcp`) + CIMD | Makes openlangen the OAuth server for MCP clients | Needs a login page and a consent page; details in the MCP section |

[Better Auth's MCP docs](https://better-auth.com/docs/plugins/mcp) say `mcp()` is itself the OAuth provider, so don't also register `oauthProvider()`. Pin `@better-auth/oauth-provider` at 1.7.0 or later: [an advisory](https://osv.dev/vulnerability/GHSA-p2fr-6hmx-4528) shows earlier releases could issue tokens for audiences the grant never covered.

Keep `apps/web` on Vercel's Node runtime. The same docs say CIMD's bundled fetch transport is for Node, and Bun or Workers deployments must supply their own hardened one.

### One function from credential to actor

```ts
// packages/auth/src/actor.ts (sketch)
export async function resolveActor(req: Request, origin: Origin): Promise<Actor> {
  const s = await auth.api.getSession({ headers: req.headers });
  if (s?.session.activeOrganizationId) {
    return { kind: "user", userId: s.user.id, orgId: s.session.activeOrganizationId, origin };
  }
  const key = req.headers.get("x-api-key");
  if (key) {
    const r = await auth.api.verifyApiKey({ body: { key } });
    if (r.valid) return { kind: "user", userId: r.key.userId, orgId: r.key.metadata.orgId,
                         origin: "api", scopes: toScopes(r.key.permissions) };
  }
  throw new UnauthorizedError();
}

export const actorFromMcpClaims = (c: McpClaims): Actor => ({
  kind: "agent", userId: c.azp, onBehalfOf: c.sub, orgId: c.org_id, origin: "mcp", scopes: c.scope.split(" "),
});
```

The oRPC context, the Kyla route and the MCP route all start from these two functions, so there is one place to audit. Kyla has no Better Auth user of her own: she exists as an agent actor tied to a `kyla_session` row, and `can()` rejects the actor if that row is gone or the human has left the workspace.

## Kyla runtime

Kyla is one function, `runKyla()`, run by two hosts: `apps/web` for chat and `apps/jobs` for everything in the background. She never knows which host she is in; only the actor's `origin` differs.

| Host | Runs | Time limit | Reply reaches the user |
| --- | --- | --- | --- |
| `apps/web` chat route (Vercel) | Chat turns | [300 s by default, up to 800 s on Pro](https://vercel.com/docs/functions/limitations) | Streamed to `useChat` |
| `apps/jobs` tasks (Trigger.dev) | Reply sorting, weekly suggestions, research, the daily find loop, long jobs from chat | None | Results land in Postgres and show through Zero |

**Hand-off.** A chat tool such as `start_research` triggers a task and returns its id at once. Progress is a `kyla_job` row that Zero syncs, so the browser keeps one live channel. Trigger.dev's [realtime streams](https://trigger.dev/docs/tasks/streams) are an option for token-by-token progress later, at the cost of a second token type in the browser.

**Models and costs.** `packages/ai` resolves the workspace's own key into a TanStack AI adapter; [TanStack AI 1.0](https://tanstack.com/blog/tanstack-ai-1-0) has `defineByok` and keyed adapters for this. A middleware writes tokens and cost to the ledger on every model call.

**History.** The chat route loads the thread from Postgres and takes only the newest user message from the browser. Otherwise a caller could send a made-up earlier message, such as a fake tool result.

```ts
// packages/kyla/src/server/run.ts (sketch)
export async function runKyla({ actor, threadId, runId, messages }: KylaRun) {
  return chat({
    adapter: await resolveTextAdapter(actor.orgId),  // workspace key (BYOK)
    systemPrompts: await buildInstructions(actor),    // AGENTS.md, house rules, memory
    tools: toolsFor(actor),                           // from @openlangen/tools, gated by origin
    messages, threadId, runId,
    middleware: [costLedger(actor)],
  });
}
```

```ts
// apps/web/src/routes/api/kyla/chat.ts (sketch)
POST: async ({ request }) => {
  const user = await resolveActor(request, "chat");
  const actor = await startKylaSession(user);           // kyla_session row → agent actor
  const { messages, threadId, runId } = await chatParamsFromRequest(request);
  const history = await loadThread(threadId, actor, lastUserMessage(messages));
  return toServerSentEventsResponse(await runKyla({ actor, threadId, runId, messages: history }));
}
```

```ts
// apps/jobs/src/trigger/kyla/classify-reply.ts (sketch)
export const kylaClassifyReply = task({
  id: "kyla-classify-reply",
  run: async ({ actor, threadId, messageId }: Payload, { ctx }) => {
    const stream = await runKyla({ actor: { ...actor, origin: "inbound" }, threadId,
                                   runId: ctx.run.id, messages: await replyContext(messageId) });
    for await (const _ of stream) {}                  // tools write through core; Zero shows it
  },
});
```

**Later, not at launch.** Resuming a half-streamed reply after a reload needs a durability adapter; [TanStack AI's resumable streams](https://tanstack.com/ai/latest/docs/resumable-streams/overview) take any store that implements a four-method interface, so Postgres works and no new service is needed. Skip TanStack AI's agent harness until it leaves 0.x.

## Tool layer

Every agent tool is defined once, in `packages/tools`, as a thin wrapper over an oRPC procedure. Kyla and the MCP server both call `toolsFor(actor)`, so they get the same tools under the same rules, and every call still runs `can()` inside the procedure.

```ts
// packages/tools/src/catalog.ts (sketch)
export const catalog = [
  defineTool({ name: "search_records", input: schemas.searchRecords, scope: "records:read",
    origins: ["chat", "inbound", "job", "mcp"], call: (api, i) => api.records.search(i) }),
  defineTool({ name: "config_propose", input: schemas.configPropose, scope: "config:write",
    origins: ["chat", "mcp"], call: (api, i) => api.config.propose(i) }),
];

export function toolsFor(actor: Actor) {
  const api = createRouterClient(router, { context: { actor } }); // in-process; can() runs
  return catalog
    .filter((t) => t.origins.includes(actor.origin))                // the origin gate
    .filter((t) => !actor.scopes || actor.scopes.includes(t.scope)) // token or key scopes
    .map((t) => toolDefinition({ name: t.name, description: t.description, inputSchema: t.input })
      .server((input) => t.call(api, input)));
}
```

**Which tools each origin gets.** The rows are tool groups; the exact list comes from the Kyla doc.

| Tool group | `chat` | `inbound` | `job` | `mcp` | Scope |
| --- | --- | --- | --- | --- | --- |
| Read and search records | Yes | That thread only | Yes | Yes | `records:read` |
| Change records (fields, notes, stages, tasks) | Yes | Labels, tasks, stop enrollment | Yes | Yes | `records:write` |
| Email | Draft only | Draft only | Draft only | Draft only | `mail:draft` |
| Settings (`config_*`) | Yes | No | No | Yes | `config:write` |
| Start long jobs | Yes | No | Yes | Yes | `jobs:start` |

Sending always goes through an approval card a person clicks, whatever the origin. The gate is the first line; the second is in `core`, where config functions refuse any actor whose origin is not `app`, `chat` or `mcp`, so a bug in the catalog can't open them to an email-triggered session.

**Outside MCP servers Kyla uses.** Later, Kyla can also call other MCP servers, such as a customer's own; [TanStack AI's MCP client](https://tanstack.com/ai/latest/docs/mcp/server) connects to one over HTTP. Those tools join the catalog under the same gate and are never given to `inbound` sessions, because a hostile email could steer them.

## MCP server and OAuth

Better Auth issues and verifies the tokens; TanStack AI serves the tools. Outside agents connect to one URL, `https://app.openlangen.com/api/mcp`, which is also the OAuth resource every token is bound to.

**What each library does.** [Better Auth's MCP plugin](https://better-auth.com/docs/plugins/mcp) handles discovery, client identification, PKCE sign-in, token issuance and refresh, and the 401 challenge that tells a client where to sign in. [TanStack AI's `createMCPServer`](https://tanstack.com/ai/latest/docs/mcp/server) turns TanStack tool definitions into an MCP endpoint, so it serves `toolsFor(actor)` directly.

**Protocol choices.** Target the stateless MCP 2026-07-28 profile. Better Auth's docs say that profile pairs with Client ID Metadata Documents (CIMD), that MCP deprecates dynamic client registration, and that Better Auth never turns registration on by itself. Some clients, which the docs name as Cursor and older Claude Code releases, still register dynamically; enable that fallback only if early users need those clients.

```ts
// packages/auth/src/auth.ts — additions (sketch)
plugins: [
  organization({ ac, roles }),
  jwt(),
  apiKey(),
  mcp({
    loginPage: "/sign-in",
    consentPage: "/consent",
    resource: `${env.APP_URL}/api/mcp`,
    scopes: ["openid", "profile", "offline_access",
             "records:read", "records:write", "mail:draft", "config:write", "jobs:start"],
    customAccessTokenClaims: async (ctx) => ({ org_id: await grantedOrg(ctx) }), // see below
  }),
  cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" }),
],
```

```ts
// apps/web/src/routes/api/mcp.ts (sketch)
const handler = requireMcpAuth(auth, async (request, claims) => {
  const actor = actorFromMcpClaims(claims);           // agent for claims.sub, origin "mcp"
  const server = createMCPServer({ name: "openlangen", version: "1.0.0", tools: toolsFor(actor) });
  return server.fetch(request);
}, { resource: `${env.APP_URL}/api/mcp` });
```

`requireMcpAuth` checks the token's signature, issuer, audience and expiry against the JWKS without a database call, enforces DPoP when a token is bound to a key, and answers a missing scope with a 403 that lets the client ask for more. The server is built per request from the caller's own tool list, so a token only ever sees the tools its origin and scopes allow.

**Binding a token to one workspace.** OAuth knows the user, not the workspace. The consent page shows the scopes in plain words plus a workspace picker; approving writes an `mcp_grant` row (user, client, workspace, scopes). The token then carries `org_id` from that row, and `can()` still re-checks membership on every call, so leaving a workspace cuts access at once.

**Discovery routes.** Better Auth is mounted under `/api/auth`, but MCP clients look for metadata under `/.well-known/`. Add TanStack Start routes that forward those paths to Better Auth, then test discovery with a real client before anything else.

**Connected apps.** A settings page lists each `mcp_grant` with a Revoke button that deletes the consent and its refresh tokens. Access tokens are checked locally, so keep their lifetime short; a revoked client loses access when its current token expires.

## Request flows

A chat turn, an inbound reply and an MCP call take different roads in, but each builds an actor first and ends in the same `core` write.

&#91;embedded content: request flows · chat, inbound email, MCP\]

Only two things change between the lanes: who the actor is and which tools `toolsFor(actor)` returns. That is why the origin gate and the scopes carry the security, and why `can()` runs once more inside every procedure.

## Database, environment and deploys

Keep the existing `createPool()` and call it once per process in both apps, never per request or per task run. Both apps use the PlanetScale pooled URL, as blueprint 13.1 already says for the API and Trigger.dev tasks.

**Connection budget.** Today each process opens up to 5 connections. The total across Vercel instances plus concurrent Trigger.dev runs must stay under the pooler's limit, so give `apps/jobs` a smaller pool (proposed: 2) through `DatabaseConfig`, and cap task concurrency in `trigger.config.ts`.

**New tables.** Generate the Better Auth ones with `auth generate` into `packages/db`, then add openlangen's own:

| Table | Written by | Purpose |
| --- | --- | --- |
| Organization, member, invitation | Better Auth organization plugin | Workspaces and roles |
| JWKS | Better Auth JWT plugin | Signing keys for Zero and MCP tokens |
| API key | Better Auth API key plugin | Public API keys |
| OAuth client, access token, refresh token, consent, client assertion | Better Auth MCP plugin | MCP sign-in records ([schema list](https://better-auth.com/docs/plugins/mcp)) |
| `mcp_grant` | Consent page | Which workspace and scopes a client was granted |
| `kyla_session` | Chat route, tasks | The agent actor's anchor; origin and owner |
| `kyla_thread`, `kyla_message` | `packages/kyla` | Chat history, synced to every tab through Zero |
| `kyla_job` | Tasks | Progress of long work, synced through Zero |
| `audit_log`, cost ledger | `packages/core`, `packages/ai` | Every write and every model call |

**Environment.** `packages/config` gets one schema per app so a missing variable fails at boot, not mid-request.

| Variable | `apps/web` | `apps/jobs` |
| --- | --- | --- |
| `DATABASE_URL` (pooled) | Yes | Yes |
| `APP_URL` | Yes | Yes |
| `BETTER_AUTH_SECRET` | Yes | No |
| `TRIGGER_SECRET_KEY` | Yes, to trigger tasks | No, Trigger.dev provides its own |
| Key-encryption key for BYOK | Yes | Yes |
| `COMPOSIO_API_KEY` | Yes | Yes |

Extend `scripts/sync-vercel-env.ts` to push the `apps/jobs` column to Trigger.dev too; the SDK's [`envvars.upload`](https://github.com/triggerdotdev/trigger.dev/releases/tag/v.docker.4.5.0) can mark variables as secret.

**Deploy order.** Run migrations, then `trigger deploy` for `apps/jobs`, then the Vercel deploy of `apps/web`. That way the web app never triggers a task version that doesn't exist yet. Add a `deploy:jobs` task to `turbo.json` and run it from CI.

## Build order

Build from the bottom up: the actor and `can()` first, then one host at a time, and MCP last, because it reuses everything before it. Each ticket ends with something that runs.

1. **`packages/core`:** the `Actor` type, `can()`, `audit()`, and one real domain function moved out of an oRPC procedure.
2. **`packages/auth`:** the organization, JWT and API key plugins; `resolveActor()`; the oRPC context takes an `Actor`.
3. **`apps/jobs`:** Trigger.dev on Node 24, the shared pool, and one task that calls `core` with an actor from its payload.
4. **`packages/ai`:** one provider with workspace keys, plus the cost-ledger middleware.
5. **`packages/tools`:** three tools (`search_records`, `update_record`, `config_propose`), the origin gate, and unit tests for the gate.
6. **`packages/kyla` and the chat route:** `runKyla()`, `kyla_session`, threads and messages synced through Zero, and the chat panel on `useChat`.
7. **Reply sorting:** the Composio webhook queues `kyla-classify-reply` with origin `inbound`.
8. **MCP:** the MCP and CIMD plugins, discovery routes, the consent page with its workspace picker, `mcp_grant`, and `/api/mcp`.
9. **Ops:** env schemas, the Trigger.dev env sync, and the deploy order in CI.

**Exit tests**

- [ ] The same `core` write works from an oRPC procedure, a Zero mutator, a Trigger.dev task, a Kyla tool call and an MCP tool call, each checked by `can()`.
- [ ] A Kyla session started by an inbound email can't list or call `config_*` tools, and `core` refuses a forced call.
- [ ] An MCP client connects to `/api/mcp`, signs in, picks a workspace on the consent page, and calls `search_records`.
- [ ] A token without `records:write` gets a 403 on `update_record`.
- [ ] Removing a user from a workspace stops their Kyla sessions and MCP calls on the next request.
- [ ] Every model call writes a cost-ledger row with the workspace id.
- [ ] Kyla's first word appears in chat in under 2 seconds.

## Open questions

None of these blocks the first three tickets; each should be answered before the ticket that depends on it.

- [ ] Does `bts.jsonc` say `api: "orpc"`? This proposal assumes oRPC; tRPC would change the tool wrapper, not the design.
- [ ] Today `packages/infra` provisions Axiom observability through Alchemy on Cloudflare. Should `apps/jobs` and the Kyla runtime send their traces there too? [Trigger.dev's config docs](https://trigger.dev/docs/trigger-config) say exporters are set in `trigger.config.ts`.
- [ ] Which Better Auth version and plugins are installed now? The MCP plugin needs 1.7.0 or later.
- [ ] Does the `customAccessTokenClaims` callback receive the OAuth client id, so it can look up `mcp_grant`? If not, key the grant on the consent record instead.
- [ ] Can `createMCPServer` be built per request without losing anything? The stateless 2026 profile suggests yes; avoid TanStack AI's task tools, which need a shared task store.
- [ ] Which discovery paths do Claude and ChatGPT actually request when auth lives under `/api/auth`? Test with both before building the consent page.
- [ ] Which MCP clients must work at launch, and does any of them still need dynamic client registration?
- [ ] What access-token lifetime should MCP tokens have? Set it explicitly rather than relying on the default.
- [ ] What is the PlanetScale pooler's connection limit? It sets the pool sizes and the Trigger.dev concurrency cap.
- [ ] Is `apps/web` deployed on Vercel's Node runtime? CIMD's bundled transport needs Node.
