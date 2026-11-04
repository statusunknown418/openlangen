# Composio: sending, accounting toolkits, Midday

## Answers (2026-11-03)

1. **Pricing.** There are three plans ([pricing](https://composio.dev/pricing)):
   - **Hobby**, $0. Includes 100K tool calls/mo (at most 20K on Composio-managed apps) and 50K trigger events/mo (at most 10K on managed apps). Usage stops at the cap.
   - **Pro**, $29/mo with $29 of credits included. Overage is $0.0003 per tool call and $0.003 per trigger event. Managed-app polling triggers cost $0.006 per event past 10K. Each managed connected account past 1K costs $0.10 once.
   - **Enterprise**, custom pricing.
   - **Rate limits** are per organization: 2,000 req/min on Hobby, 10,000 on Pro, custom on Enterprise ([rate limits](https://docs.composio.dev/reference/rate-limits)).
2. **Terms and spam.** I found no AUP page; /acceptable-use-policy and /aup both return 404. The [Terms](https://composio.dev/terms) (effective Oct 17, 2026) have no clause specific to Gmail or Outlook.
   - §4 bans transmitting "advertising or promotional material, including any 'junk mail,' … 'spam,' or any other similar solicitation".
   - §10 allows termination "without prior notice … for any reason whatsoever".
   - So cold outbound through Composio is exposed on its face.
3. **Gmail and Outlook OAuth.**
   - **Scopes.** Composio's documented default Outlook scopes include Mail.Read/ReadWrite/Send, Calendars.*, Contacts.ReadWrite, Chat.ReadWrite, MailboxSettings.* and offline_access/User.Read. The default Gmail scope list is Unverified.
   - **Shared app.** The managed app is shared, and so is its quota "across all users".
   - **Sending limits.** Composio documents no sending limits of its own; Google's quotas apply.
   - **Own app.** You can bring your own app through a custom auth config. That gives you your own branding, scopes and quota, but Composio still stores and uses the tokens. Composio stays in the trust path unless you use "self-managed credentials" or customer-managed keys.
4. **Toolkits.** Composio has toolkits for QuickBooks, Xero, Stripe and Holded. I found none for Midday, Alegra, Siigo, Contpaqi, Bind ERP, Conta Azul, Omie, Bling or Facturama (their pages return 404). Stripe is the only one of the four with triggers (40). See the table below.
5. **Midday.**
   - **API.** Yes, there is a REST API at `https://api.midday.ai/v1` covering invoices and customers. It authenticates with Bearer API keys or OAuth 2.0 using scopes such as `invoices.write` and `customers.write`.
   - **MCP.** There is an MCP server, `npx @midday-ai/mcp`, which authenticates with `MIDDAY_API_KEY`.
   - **Shutdown.** On 2026-05-07 Midday announced it is joining Ramp and "winding down the Midday product over the next three months". Treat it as defunct.

## 1. Pricing details ([composio.dev/pricing](https://composio.dev/pricing))

| | Hobby | Pro | Enterprise |
|---|---|---|---|
| Price | $0, no card | $29/mo, includes $29 credits (no rollover) | Custom |
| Tool calls | 100K/mo, then stops | then $0.0003/call | Custom |
| Trigger events | 50K/mo, then stops | then $0.003/event | Custom |
| Managed-app tool calls (within the 100K) | 20K, then stops | 20K, then "by app" (the per-app rate table loads dynamically and I could not see it) | Custom |
| Managed-app polling triggers (Gmail etc.) | 10K, then stops | 10K, then $0.006/event | Custom |
| Managed-app realtime triggers (Outlook etc.) | 10K, then stops | 10K, then $0.003/event | Custom |
| Managed connected accounts | First 1K free | 1K free, then $0.10 once each | Custom |
| API rate limit | 2,000 req/min | 10,000 req/min | Custom |

Add-ons on Pro:
- Direct execution outside a Session: +$0.0001/call (Hobby gets 10K/mo free).
- Proxy execute: +$0.0002/call (Hobby gets 1K free).
- Shared connected-account reuse: +$0.0003/call.

The pricing page also says: "Composio-managed apps … Works in production, not built for production scale. Move to your own app before you scale."

Rate limits are enforced "**per organization** over a fixed one-minute window. Every authenticated endpoint draws from the same budget" ([rate-limits](https://docs.composio.dev/reference/rate-limits)).

## 2. Terms ([composio.dev/terms](https://composio.dev/terms), effective Oct 17, 2026)

I found no separate AUP or Fair Usage Policy page:
- https://composio.dev/acceptable-use-policy, /aup and /fair-usage-policy all return HTTP 404.
- The Terms cite a "Fair Usage Policy", but I could not locate it. Unverified.

Exact clauses:

- §3 Fair Usage Policy: "All access and usage must remain within reasonable limits as defined under our Fair Usage Policy. Excessive, abusive, or automated use beyond those limits may result in suspension or termination of access."
- §3 License Grant: "This license does not include any resale or commercial use of the platform or its contents, any derivative use of the platform or its contents, or any use of data mining, robots, or similar data gathering and extraction tools."
  - Note: this wording is awkward for a product that resells Composio-powered features. Get legal review.
- §4 Restrictions: "You shall not: Use the platform in any way that violates any applicable federal, state, local, or international law or regulation." and "Transmit any advertising or promotional material, including any "junk mail," "chain letter," "spam," or any other similar solicitation."
- §5 Google: "Your use of Google Workspace data through Composio is subject to Google's API Services User Data Policy."
- §10 Termination: "We may terminate or suspend your access to the platform, without prior notice or liability, at our sole discretion, for any reason whatsoever and without limitation, including but not limited to a breach of the Terms."
- §14 Co-Marketing: Composio may name you as a customer.

There is no clause specific to the Gmail or Outlook toolkits.
- [INFERENCE] Read literally, §4 covers promotional email sent through Composio, which is exactly cold outbound. There is no carve-out for consented or B2B mail.

## 3. Gmail / Outlook via managed OAuth

**Managed app available.** Both toolkits list `"is_composio_managed": true` ([gmail.md](https://composio.dev/toolkits/gmail.md), [outlook.md](https://composio.dev/toolkits/outlook.md)).
- Gmail has 61 tools and 2 triggers. Outlook has 310 tools and 5 triggers.

**Scopes**
- **Outlook.** Composio's guide lists "Composio's current default Outlook scopes" ([composio.dev/auth/outlook](https://composio.dev/auth/outlook)): `Calendars.Read`, `Calendars.ReadWrite`, `Calendars.ReadWrite.Shared`, `Contacts.ReadWrite`, `Chat.ReadWrite`, `Mail.Read`, `Mail.ReadWrite`, `Mail.Send`, `MailboxSettings.Read`, `MailboxSettings.ReadWrite`, `offline_access`, `User.Read`.
  - The same guide adds: "sending requires `Mail.Send`".
- **Gmail.** Unverified: I could not find the exact default Gmail scope list.
  - [docs gmail](https://docs.composio.dev/toolkits/gmail) only says that adding scopes beyond the defaults (for example `gmail.settings.basic`) can trigger Google's "app is blocked" screen, and that `gmail.metadata` is incompatible with content scopes.
  - [googleapps guide](https://composio.dev/auth/googleapps): "default scopes are usually sufficient".
  - The API that would list the scopes (`backend.composio.dev/api/v3.1/toolkits/gmail`) needs an API key and returned 401.

**Shared app.** Yes, the managed app is shared.
- Pricing page: "Shared OAuth apps Composio runs".
- [custom-auth-configs](https://docs.composio.dev/docs/auth-configuration/custom-auth-configs): "Composio's default OAuth app shares quota across all users."
- [docs gmail](https://docs.composio.dev/toolkits/gmail): "If you're using Composio's default OAuth app, you share that quota with other users".
- Consent branding: "By default, the consent screen uses Composio's OAuth app."

**Sending limits.** Composio publishes no per-mailbox send cap. The documented limits are:
- Gmail attachments: "Total message size including base64-encoded attachments must be under 25 MB" ([docs gmail](https://docs.composio.dev/toolkits/gmail)).
- Outlook batch operations: max 20 items per batch ("Microsoft Graph API limit") ([docs outlook](https://docs.composio.dev/toolkits/outlook)).
- Google refresh tokens: "~50 per account" limit.
- Managed-auth polling: 2-minute minimum interval ([triggers](https://docs.composio.dev/docs/triggers)).
- Google/Microsoft quotas apply on top of these, and on the managed app they are shared with other Composio customers.

**Bring your own app.** Yes, through a custom auth config with your own client ID and secret.
- Redirect URI for Google: `https://backend.composio.dev/api/v1/auth-apps/add` ([googleapps](https://composio.dev/auth/googleapps)).
- A session uses the config via `authConfigs: { gmail: "ac_…" }` ([managed vs custom](https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app)).

Trust path: your own app does **not** remove Composio.
- ([managed vs custom](https://docs.composio.dev/docs/authentication/custom-app-vs-managed-app)): "Both options use Composio to store and refresh connected-account credentials. Choosing your own OAuth app changes app ownership, branding, scopes, and provider quota, not token custody."
- ([token custody](https://docs.composio.dev/docs/security/token-custody)): "In Composio Cloud, Composio still stores and uses the resulting connected-account tokens. Owning the OAuth app does not move the token store into your infrastructure".

What owning the app does change:
- Google's verification and CASA obligations, and the consent identity, become yours.
- Abuse by another Composio customer can no longer get the shared app suspended and take your mailboxes down with it.

There are two ways to get tokens out of Composio's custody:
- **Self-managed credentials** (pricing page): "Pass your own access tokens at execution time. Composio never stores or refreshes them."
- **Customer-managed keys** (KMS, Enterprise only).

## 4. Accounting/billing toolkits

The pages were checked at `https://composio.dev/toolkits/<slug>.md`, and the trigger counts come from each page's "Toolkit Details". For the missing toolkits I tried slugs such as `midday`, `midday_ai`, `alegra`, `siigo`, `contpaqi`, `bind_erp`, `bind`, `conta_azul`, `contaazul`, `omie`, `bling`, `facturama`; all returned 404.

| Tool | Composio toolkit | Auth / managed | Create invoice | Create estimate/quote | Create customer | Triggers |
|---|---|---|---|---|---|---|
| QuickBooks | [quickbooks](https://composio.dev/toolkits/quickbooks) (114 tools) | OAuth2, managed | `QUICKBOOKS_CREATE_INVOICE` | `QUICKBOOKS_CREATE_ESTIMATE` | `QUICKBOOKS_CREATE_CUSTOMER` | None listed |
| Xero | [xero](https://composio.dev/toolkits/xero) (74 tools) | OAuth2, **not** managed (bring your own app) | `XERO_CREATE_INVOICE`, `XERO_BULK_CREATE_INVOICES` | `XERO_CREATE_QUOTE` | `XERO_CREATE_CONTACT` | None listed |
| Stripe | [stripe](https://composio.dev/toolkits/stripe) (428 tools) | API key or OAuth2, managed | `STRIPE_CREATE_INVOICE` (+ `_INVOICE_ITEM`, `_PREVIEW_INVOICE`) | `STRIPE_CREATE_QUOTE`, `STRIPE_ACCEPT_QUOTE` | `STRIPE_CREATE_CUSTOMER` | **40** triggers (names not on page) |
| Holded | [holded](https://composio.dev/toolkits/holded) (10 tools) | API key, not managed | `HOLDED_CREATE_INVOICE` | Not found | `HOLDED_CREATE_CONTACT` (customer/supplier/lead…) | None listed |
| Midday | None (404) | — | — | — | — | — |
| Alegra | None (404) | — | — | — | — | — |
| Siigo | None (404) | — | — | — | — | — |
| Contpaqi | None (404) | — | — | — | — | — |
| Bind ERP | None (404) | — | — | — | — | — |
| Conta Azul | None (404) | — | — | — | — | — |
| Omie | None (404) | — | — | — | — | — |
| Bling | None (404) | — | — | — | — | — |
| Facturama | None (404) | — | — | — | — | — |

Notes:
- "None listed" means the toolkit page shows no "Triggers:" line, whereas Gmail, Outlook and Stripe pages do.
- Unverified: the Stripe trigger names. The trigger-types API needs an API key (it returned 401).
- Composio's pricing page lists "Custom integrations" as Enterprise-only and "on request". For tools with no toolkit, the alternatives are custom tools/MCP (all plans) or calling the vendor API directly.

## 5. Midday

**Status.** "Midday is joining Ramp … we'll be winding down the Midday product over the next three months" ([announcement](https://midday.ai/updates/joining-ramp/), dated 2026-05-07).
- [INFERENCE] By 2026-11-03 the hosted product is likely shut down. Do not integrate against it.

**REST API** ([api reference](https://midday.ai/docs/api-reference/)):
- Base URL `https://api.midday.ai/v1`. Covers transactions, **invoices**, **customers**, time tracking, reports, documents and bank accounts.
- Rate limit: 100 req/min with bursts to 200.
- SDK: `@midday-ai/sdk`.

**Auth:**
- API keys from Settings → Developer, sent as `Authorization: Bearer <key>`.
- OAuth 2.0 for user-facing apps ([build OAuth app](https://midday.ai/docs/build-oauth-app/)).
- Scopes ([oauth scopes](https://midday.ai/docs/oauth-scopes/)):
  - `invoices.read`
  - `invoices.write` ("Create, update, send, and delete invoices")
  - `customers.read`
  - `customers.write`

**MCP** ([assistant-mcp](https://midday.ai/docs/assistant-mcp/)):
- Runs locally over stdio with `npx -y @midday-ai/mcp` and env `MIDDAY_API_KEY`. The key's scopes are "read-only by default, enable write scopes for full capabilities".
- Claimed abilities include "creating invoices" ([midday.ai/mcp](https://midday.ai/mcp/)).
- No remote/hosted MCP URL is documented.

**Source.** [github.com/midday-ai/midday](https://github.com/midday-ai/midday) is under AGPL-3.0. The README says it is AGPL "for non-commercial use", with a commercial license available from engineer@midday.ai.
- The older [docs.midday.ai](https://docs.midday.ai/llms.txt) only documents the "Engine" banking API (transactions/accounts).
