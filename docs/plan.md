# openlangen plan

This plan was agreed in the planning session of Nov 3–4, 2026. Related docs:
- `docs/adr/`: the decisions and their reasons.
- `GLOSSARY.md`: the vocabulary.
- `AGENTS.md`: the UX contract.
- `docs/research/`: sources.

GitHub milestones and issues are created from this file in four phases (see the last section). After that, GitHub is the tracker. `vision/` is frozen research input; never edit it.

## Product

- openlangen is an open-source (AGPL-3.0) CRM with cold outbound and a built-in AI agent, Kyla.
- It is for founder-led B2B teams of 1–20 people (US/EU, Google Workspace, email first) and for outbound agencies. Recruiting is out of scope.
- **Hosted:** $69/mo per workspace, including $10 of credits. One credit is $1, spent at the provider's price with no markup. Seats and mailboxes are unlimited, with fair-use lines.
- **Self-hosted:** free and complete. Hosted sells shared infrastructure, not withheld code.
- **Customer zero:** wepair, Alvaro's staffing agency, sends from openlangen from MVP 3 on. It uses openlangen to win clients, not to source candidates.

## Stages

| Stage | Done when |
|---|---|
| POC | One page proves every layer (see below) |
| MVP | wepair runs find → send → replies → deals on openlangen |
| Beta | 5 founder-led teams and 3 agencies use hosted openlangen; the demo flows are recorded; billing is live; self-host setup and docs are ready |
| Launch | The repo is public; hosted sign-up and the pricing page are live |
| Post-MVP | The features that were designed but cut from the MVP are built |
| Post-launch | Driven by what customers ask for |

A spec is a week of work or less. A milestone's tickets are cut with `/to-tickets` when that milestone starts.

## POC

- **Page:** a Deals board with one pipeline and sample deals.
- **Action:** moving a deal to another stage, through one `packages/core` function behind `can()`, from five places:
  1. dragging on the board (a Zero mutator);
  2. Kyla in the app's chat (TanStack AI, streamed);
  3. Claude Desktop over MCP, after signing in through Better Auth on a consent page that picks the workspace;
  4. a Hatchet task that Kyla hands work to, its progress shown live from a synced row;
  5. the API, with an API key.
- **Also:**
  - Renaming "Deals" by hand and through Kyla, with the sidebar updating live.
  - Every model call writes a usage row at the provider's cost, shown as a credit balance.
  - Kyla's threads are stored in Postgres and synced by Zero, so a reload or a second tab keeps them, including an answer still being written.
  - A Kyla turn that outgrows its time budget continues on the worker, shown as a live job card. The worker picks model keys the same way as the chat route (ADR 0011).
  - Passwordless sign-up and sign-in through Better Auth: a one-time code sent by email, after typing an email address or a username (prefilled at sign-up as `<email name>#<4 digits>`, changeable in account settings); Google; or a passkey added after the first sign-in. Resend sends the codes. Google sign-in asks only for the basic profile; Gmail and Calendar access wait until a mailbox connects (ADR 0009). Details: `docs/research/better-auth-plugins.md`.
  - The auth package also switches on the free plugins that help win bigger clients: enterprise SSO (SAML and OIDC per workspace, with domain checks), SCIM, and custom roles. Their setup screens come later (see Open items).
- **Setup.** Apply each PlanetScale change only with Alvaro's explicit approval at that moment.
  - **PlanetScale** (`dev__openlangen`, Postgres 18.6, a single PS-5 node):
    - `max_connections` 70, which restarts the node;
    - PgBouncer `default_pool_size` 10.
  - **Zero's publication** (`ZERO_APP_PUBLICATIONS`): only the app's tables, plus display columns of Better Auth's `organization` and `member` tables (ADR 0013). Never sessions, accounts, verification rows, passkeys or API keys. Set it before the first sync, because changing it later forces a re-sync.
  - **A `jobs` role**, created in SQL, that reads only the membership and role columns `can()` needs from Better Auth's tables (ADR 0013).
  - **zero-cache on Fly:** start on the smallest machine that holds it (1 GB first).
    - Connections: the `postgres` role; a direct `ZERO_UPSTREAM_DB`; pooled `ZERO_CVR_DB` and `ZERO_CHANGE_DB`.
    - Settings: `ZERO_ENABLE_CRUD_MUTATIONS=false`, `ZERO_UPSTREAM_MAX_CONNS=1`, `ZERO_CVR_MAX_CONNS=10`, `ZERO_INITIAL_SYNC_TABLE_COPY_WORKERS=2`.
    - That totals 40 of 70 connections. Zero's docs ask for at least 100; 70 works only with these lowered settings.
  - **Hatchet Cloud** (no card yet) and our worker on Fly. Payloads carry IDs only.
  - **Deploys:** on every push to `main`, [Alchemy deploys Kyla's worker](https://github.com/statusunknown418/openlangen/issues/9) after tests pass. A separate job uses [Fly's CLI to deploy zero-cache](https://github.com/statusunknown418/openlangen/issues/7): Zero allows 10 minutes for its first sync before health checks start, but our Alchemy version waits at most 5 minutes for a passing check. Vercel still deploys the web app. See the [deployment research](research/alchemy-on-fly.md).
  - **Not yet:** Zero's high-availability steps (the failover flag and the slot script) wait for Beta's replicas. Don't set `max_slot_wal_keep_size`.
- **Exit tests:**
  1. Every entry point writes the same audit row, and a second tab shows the move within 1 s.
  2. A member without permission is refused everywhere. An MCP token without the write scope gets a 403.
  3. Removing a member stops their chat and MCP calls on the next request.
  4. Kyla's first word appears in under 2 s.
  5. zero-cache restarts on Fly without a full re-copy.
  6. The `jobs` role is refused on `session`, and Zero's publication holds no Better Auth column outside ADR 0013's lists.
  7. PS-5 has no out-of-memory kills during the tests.
  8. The POC records whether Zero created its event triggers. Without them, each schema change resets Zero's copy, which Zero's docs call acceptable under 10 GB. Add Zero's manual schema hooks only if resets start to hurt.
  9. A Kyla turn past its time budget finishes on the worker, and its answer reaches every open tab.
  10. A reload or a second tab shows Kyla's thread, including an answer still being written.
- **PlanetScale doesn't document two things, so the POC tests them:** whether a role created in SQL can log in through PgBouncer, and whether `CONNECTION LIMIT` works on that role.
- **Measured on the deployed POC, for the MVP's decisions:** Kyla's first word (p50 and p95); how long Kyla's turns run and how often the budget hands one to the worker; Hatchet's dispatch from Vercel to the Fly worker; and how fast another tab shows a write through Zero. Settings such as the turn budget start as guesses and are set from these numbers.
- **Not in the POC:** mailboxes, sending, billing, plugins.

## MVP milestones

| # | Milestone | Contents | Demo | Specs |
|---|---|---|---|---|
| 1 | Records | People, companies and deals; custom objects and fields; pipelines with a meeting stage; list and board views, with deals reordered by dragging within a board column (ADR 0012); customization rows with history and undo (ADR 0003); a Cmd+K menu that searches records, views and commands; module switches; CSV import with field mapping, a dry run and duplicate merging | wepair's data imported; a custom object with five field types filtered live in two tabs; a deletion undone; Cmd+K finds any record | 5 |
| 2 | Sending | Gmail mailboxes through our own app (ADR 0009); domain checks; plays with imported people; the sending engine with daily limits, ramp-up, sending windows and random gaps; automatic pauses on bounces and spam; one-click unsubscribe; suppression; the address source in emails; Germany blocked by default; AI disclosure; daily batch approval; mailbox reconnect | a play sends from three mailboxes within their limits; a simulated bounce spike pauses one | 5 |
| 3 | Unibox and meetings (wepair goes live) | Replies from every mailbox in one inbox, linked to the person and the deal; Kyla sorts them; unsubscribe replies add the sender to suppression; win probability rules; meetings from Google Calendar move deals to the meeting stage | a reply lands on its deal within 2 minutes, sorted, with the deal's win probability and reasons; a booked meeting moves its deal | 4 |
| 4 | Kyla | Chat with record tools; drafts of first emails and replies, each sent with one click; customization tools; approval cards and audit rows; prices shown before spending, and the usage bar; plain-language questions from Cmd+K answered as filtered views | Kyla drafts replies to today's positive replies; "rename Deals to Projects" updates the sidebar live; a question typed in Cmd+K opens the matching view | 3 |
| 5 | Find | Managed enrichment (ADR 0004); hiring and funding signals; people search by job title; email finding and verification; daily play runs capped by mailbox capacity, with exclusions and a daily approval batch; a play preview with the cost per run; cost per reply and per meeting | wepair's "funded in the last 60 days" play finds 25 people every weekday and shows the cost before it runs | 4 |
| 6 | Play setup | A website plus the five-question ideal-customer interview gives draft plays with previews; three starter templates with undo; two message variants; the home screen; play tools over MCP | a new workspace goes from a website URL to an approved first batch in under 15 minutes | 3 |
| 7 | Self-host | The docker-compose file (ADR 0007) and its docs | a clean machine reaches a working workspace | 1 |

Moved out of the MVP:
- **To Beta:**
  - Outlook mailboxes and calendars;
  - the HubSpot and Pipedrive importers;
  - hosted onboarding, billing and the new-workspace cap;
  - suggestions;
  - the ICP reach page;
  - Google Postmaster Tools data;
  - plugins, with QuickBooks;
  - `setup` and `doctor`;
  - the "make this fit us" demo.
- **To Post-MVP:** embedding search and LinkedIn drafts.

## Beta milestones

| # | Milestone | Contents | Demo | Specs |
|---|---|---|---|---|
| 1 | Production | PlanetScale primary plus 2 replicas, with Zero's high-availability steps; Vercel Pro; Hatchet with a card and a second worker; a restore-from-backup test; terms, privacy policy, and a DPA with its sub-processor list; a lawyer reviews enrichment and sending (ADR 0004) | a forced failover with no full Zero re-sync; a backup restored into a branch | 3 |
| 2 | Billing | ADR 0010: Polar products and team customers, checkout and portal, webhooks into the credit ledger, overage up to the admin's limit, top-ups, the 7-day grace period | a workspace runs into overage up to its limit, then turns read-only 7 days after a failed payment (simulated clock) | 3 |
| 3 | Self-serve onboarding | Sign-up to a first approved batch without help; the new-workspace cap; fair-use lines; acceptable-use terms; a guide for trusting our Google app; Outlook mailboxes and calendars; Google Postmaster Tools data | a stranger with a Microsoft 365 mailbox reaches an approved first batch alone | 4 |
| 4 | Importers | HubSpot and Pipedrive | a Pipedrive account imports with its deals and stages | 2 |
| 5 | Agency mode | Linking and unlinking; the agency subscription; spending caps per workspace; white-label (name, logo); costs hidden in linked workspaces; an overview across linked workspaces | an agency links three workspaces and pays one bill; a client's admin sees no cost anywhere | 3 |
| 6 | Plugins | ADR 0006: manifest, plugin actor, install with scope approval; the QuickBooks plugin | an invoice from a won deal; its paid status lands on the deal's timeline | 3 |
| 7 | Kyla learns | Suggestions measured at 14 and 28 days; the ICP reach page (layer 1); the "make this fit us" demo (a dev agency: Deals become Projects, with Discovery → Proposal → Negotiation → Signed, Budget and Start date fields, and a "Proposals due this week" view) | the prompt reshapes a workspace in under 2 minutes, with one approval | 3 |
| 8 | Self-host tooling | `setup`, `doctor`, upgrade notes | a fresh install reaches a working workspace in under 30 minutes; `doctor` names the fix for each service broken on purpose | 2 |

- **Who joins when:** the founder-led teams join after milestone 4, and the agencies after milestone 5.
- **Why milestone 7 is last:** suggestions need 2–4 weeks of the teams' sending data.
- **Decided at the Beta gate:** the price per extra linked workspace, the included credits for linked workspaces, and any trial.

## Launch milestones

| # | Milestone | Contents | Demo | Specs |
|---|---|---|---|---|
| 1 | Open-source readiness | Scan the git history for secrets and rotate anything found; the CLA check (ADR 0008); CONTRIBUTING, SECURITY and issue templates; dependency licenses compatible with the AGPL; docs for plugin builders | a test PR from another account gets the CLA check and CI | 2 |
| 2 | Public launch | A pricing page with live provider prices and an explanation of credits; a docs site for users and self-hosters; open sign-up; a status page; abuse monitoring against the fair-use lines | someone goes from the pricing page to a workspace that sends, with no help | 3 |

## Post-MVP and Post-launch

- **Post-MVP:**
  - the content engine: LinkedIn post drafts and carousels, posted through LinkedIn's official API;
  - our own scheduling (booking pages): about 6 specs, porting Cal.diy's MIT-licensed slot and .ics code. It's unlimited for paying workspaces, with add-ons priced later;
  - deal documents;
  - a results portal for agencies' clients;
  - newsletters;
  - embedding search, if Kyla's answers fall short;
  - Kyla auto-replies;
  - optional workspace-shared Kyla threads (currently per-user), so teams and agencies can triage plays and deals with Kyla together (see [Planhat comparison](research/planhat-comparison.md));
  - Code Mode batching.
- **Post-MVP hosting decision (not a feature):** compare the cost and upkeep of running zero-cache on Fly with [Cloud Zero](https://zero.rocicorp.dev/docs/cloud-zero), Rocicorp's managed service. Use the POC measurements: can a second tab still show a write within 1 second? Stay on Fly unless switching is worthwhile. This decision affects hosted openlangen only, not Kyla's worker or the self-hosted Docker Compose setup.
- **Post-MVP scheduling decision:** before speccing booking pages, compare the Cal.diy port with [coss.com Scheduling](https://coss.com/docs/scheduling), the hosted scheduling API from the Cal.com team. Port Cal.diy unless switching is worthwhile. Switching would skip the port, but:
  - it [costs](https://coss.com/pricing) $0.10 per booking, plus $0.99 a month per host beyond those its plan includes (25 on Pro, 100 on Scale);
  - members would connect their calendars to coss as well, on top of the calendar access their mailbox already gives us;
  - only its Scale plan ($250/mo) removes coss's name from booking pages and puts our app on the calendar consent screen;
  - self-hosters would need their own coss key.

  As of Nov 29, 2026, Scheduling is the only coss.com product we'd use: its [acceptable-use policy](https://coss.com/legal/acceptable-use) bans cold outbound (§2), and its [email sub-accounts](https://coss.com/docs/email/subaccounts) send transactional email only.
- **Post-launch:**
  - the invoicing review;
  - a plugin directory, and third-party plugins in a sandbox;
  - Xero and LATAM accounting plugins;
  - UI translation, Spanish and Portuguese first, with the approach chosen then;
  - automatic top-ups, once volume pays for Polar's paid plan;
  - a trained win-probability model;
  - whether hosted keeps using Hatchet Cloud.

## Agreed rules

### Sending
- **Daily limit:** each mailbox has one, 30 by default. New mailboxes ramp up automatically: 10 a day, plus 5 a week, until they reach it. Volume grows by adding mailboxes, not by raising limits.
- **Admins** can set any limit up to the provider's cap. The screen explains the risk at each level:
  - up to 30: "recommended";
  - 31–50: "higher risk: watch bounces and spam reports";
  - above 50: "high risk: Google may block this mailbox for 24 hours or suspend it, and your domain's reputation can fall until most mail lands in spam".
- **Timing:** sends go out during the recipient's business hours, Monday to Friday, with random 2–8 minute gaps and at most 5 an hour to one recipient domain.
- **Always on, whatever the limit:**
  - automatic pauses on high bounce or spam rates;
  - suppression;
  - one-click unsubscribe;
  - the address source in first emails;
  - Germany blocked by default.

  Kyla can never change limits. There is no shared warm-up pool.
- **Hosted only:**
  - a new workspace sends at most 100 cold emails a day for its first 14 days;
  - fair-use lines of 20,000 sends a month and 100,000 records per workspace appear in the usage bar but never block.
- **Self-hosted installs** have no limits.

### Kyla and plays
- **Drafts:** Kyla and MCP clients only draft email; plays do the sending. A play's send autonomy is either:
  - `approve` (the default): one click per daily batch;
  - `auto`: sends within the limits, with the AI disclosure on.
- **Replies:** Kyla's replies are drafts that need a click.
- **Settings:** only sessions a person started in chat can change settings. Sessions triggered by inbound email get no settings tools. Team changes become change requests that an admin approves.
- **Plays only, with no separate sequences.** A play gets people from an import, from its own play runs, or both.
  - Finding is the play's first block, for example "Find 25 people every weekday at 8:00 → approve → email 1 → wait 3 days → email 2".
  - Each run finds at most as many people as the play's mailboxes can contact before the next run.
- **Costs:** each play shows its cost per run before it runs, and its cost per positive reply and per meeting.

### Records and deals
- **Deals:** each has an amount, a currency (the workspace default unless set) and a result of won or lost. Totals are grouped by currency, with no conversion. The core has no product catalog, line items or quote builder.
- **External IDs:** from MVP 1, map records (`person`, `company`, `deal` and custom objects) to external system identifiers (`source` + `external_id`) so CSV dedupe, HubSpot/Pipedrive importers (Beta 4) and accounting/downstream syncs stay idempotent. Prefer a separate joinable table (e.g. `record_external_id`) over single-source columns so one record can link to multiple external systems without bloating Zero sync; finalize the schema when speccing MVP 1 (see [Planhat comparison](research/planhat-comparison.md)).
- **Order:** anything people arrange by hand keeps its place in a position key that sorts as text, so a drag rewrites one row and syncs one change (ADR 0012). That covers stages, deals within a board column, sidebar items, views, page blocks and record-page sections. The public API shows the order as an integer rank, never the key.
- **Accounting plugins** create quotes and invoices in the customer's tool. They write the status, a link and the PDF back to the deal timeline. QuickBooks comes first (Beta), Xero next, and LATAM tools when a design partner asks.
- **Win probability:** the stage's default, adjusted by fixed rules with the reasons shown. The rules use the latest reply type, whether a meeting is booked, days since the last activity, and days in the stage. A value set by hand always wins and is labelled manual.
- **Meetings:**
  - Each pipeline has one meeting stage, and a deal that reaches it counts as a meeting.
  - A Google Calendar event whose outside attendees match an open deal's people or company moves the deal there automatically, with undo.
  - We store only matching events (time, title, matched attendees) and ignore private and internal-only events.
- **Search:**
  - Cmd+K searches records, views and commands, using Zero's `ILIKE` on synced data.
  - Plain-language questions typed there go to Kyla.

### Money
- **What credits pay for:** only managed AI and managed data (finding, enrichment, verification). Sending, seats and records are included, within the fair-use lines.
- **Own keys:** a workspace's own keys are used first and never use credits.
- **Pricing:** credits charge exactly the provider's price. Card fees on top-ups appear as their own line.
- **At zero credits:** paid work pauses and sending continues, unless an admin allows overage up to a monthly limit, billed at the end of the month.
- **Credit lifetime:** included credits reset monthly; bought credits roll over. Top-ups are one-time checkouts.
- **Missing payment:** after a 7-day grace period the workspace becomes read-only. Its data is kept and sending pauses.
- **Agency mode (ADR 0010):**
  - A user links workspaces they administer that aren't linked elsewhere.
  - One bill goes to their card: $69, plus a price per extra linked workspace, plus overage.
  - Each linked workspace keeps its own credits, can have a spending cap, is white-labelled, and hides costs from its other members.
  - Linking takes effect at once. Unlinking needs a payment method, from the person unlinking or any other admin.
  - The agency user can't delete their account while workspaces are linked.

### Data and integrations
- **Mailboxes:** Gmail first through our own app; Microsoft 365 in Beta (ADR 0009).
- **Calendars:** Google Calendar read access is requested when a mailbox connects.
- **Composio** handles every other integration. Plugins call it through openlangen (ADR 0006).
- **Enrichment** is managed by default and runs per workspace, as the customer's processor (ADR 0004). People search by job title is on by default.
- **LinkedIn** uses assisted connects, with a suggested daily maximum. Posting goes through the official API in the content phase (ADR 0005).

### Infrastructure and security
- **Stack:**
  - TanStack Start on Vercel (Hobby now, Pro at Beta);
  - Better Auth with its first-party plugins wherever one exists: organizations, email codes, usernames, passkeys, Google, SSO, SCIM, API keys, and MCP for outside agents. Custom code only fills gaps, such as signing in by username with an emailed code;
  - Resend for auth emails;
  - oRPC, Drizzle, Zero and TanStack AI;
  - Polar for billing and Composio for integrations;
  - Axiom logs through evlog;
  - Bun and Turborepo, with Biome/Ultracite for linting and formatting.
- **PlanetScale:**
  - A single PS-5 node ($5/mo) until Beta, then a primary plus 2 replicas ($15/mo).
  - Accepted trade-offs: about a minute of downtime during maintenance, and a full Zero re-sync after a resize.
  - Never change PlanetScale settings without Alvaro's explicit approval.
- **Hosted sync:** run zero-cache as its own Fly app through the MVP. Keep its deploy separate from the worker so changing who runs sync doesn't require redeploying Kyla.
- **Background jobs:** Hatchet Cloud until Launch, with our worker on Fly (ADR 0001).
- **Running costs:** about $16/mo now, and about $57–86/mo at Beta.
- **One write path:** every change runs as a `packages/core` function `(tx, actor, input)` behind `can()`. That covers the UI, Kyla, MCP, the API, jobs and plugins. Zero enforces nothing by itself: permissions are checked in our queries and mutators. Roles and their permissions are defined with Better Auth's organization access control, which `can()` checks.
- **IDs:** every ID is its table's prefix plus a cuid2 from `@paralleldrive/cuid2`: `usr_…`, `acc_…`, `org_…` and so on. One helper makes them for Better Auth's tables and ours, in the browser too, because Zero mutators get new IDs from the client.
- **Data protection:**
  - Zero's publication and the `jobs` role reach Better Auth's tables only through ADR 0013's column lists: never sessions, accounts, verification rows or keys.
  - Hatchet payloads carry IDs only.
  - Mailbox tokens are encrypted with AES-256-GCM and decrypted only where sends happen.
  - Own model keys are encrypted with AES-256-GCM in Postgres, and only the web app and the worker hold the key that opens them (ADR 0011).

### Services, boundaries and languages
- **Design partners:** until the MVP is done, design partners only, at a discount in exchange for a weekly call.
- **"Guided":** after the MVP, about $500/mo with at most 5 slots. It covers setup plus a weekly review of strategy, deliverability and copy; the customer's own team sends. Done-for-you requests go to partner agencies.
- **Never in the product:** our own contact database, project management, or an ERP. Invoicing is reviewed after Launch, if customers ask for it.
- **Language:** the UI is in English through Launch. From day one, every number, date and amount is formatted with `Intl` in the user's locale, Kyla answers in the user's language, and each play writes in the language it's set to.
- **License:** AGPL-3.0, with a CLA before Launch (ADR 0008).

## Open items
- **Beta-gate prices:** the price per extra linked workspace, the included credits for linked workspaces, and any trial.
- **Composio's terms, §3:** they say the license "does not include any resale or commercial use of the platform". Ask Composio before Beta. If needed (or alongside Composio in Beta 6 Plugins), evaluate letting Kyla consume external MCP tool servers directly (bidirectional MCP with workspace or per-user auth; see [Planhat comparison](research/planhat-comparison.md)).
- **SSO and SCIM setup screens:** which milestone builds them. The plugins are free; Better Auth sells only these screens.
- **Tested in the POC:** whether Zero gets event triggers on PlanetScale; whether a role created in SQL works through PgBouncer; `CONNECTION LIMIT` on that role; and whether Claude Desktop speaks the 2026-07-28 MCP protocol that Better Auth's recommended MCP setup expects.

## Next steps: four phases

Start each phase in a fresh chat that first reads this file, `GLOSSARY.md` and `docs/adr/`. Use scouts for codebase context, and one subagent per milestone when drafting several specs.

1. **POC.**
   - Alvaro runs `/setup-matt-pocock-skills` with its defaults: the GitHub tracker, the default triage labels and one glossary at the root.
   - Create the `POC` milestone, then run `/to-spec` for the POC and `/to-tickets` for its tickets.
   - The first tickets apply the PlanetScale settings, with approval for each change, and switch every ID to the prefixed format (see **IDs** under Infrastructure and security) before the first app table exists.
2. **MVP.** Create milestones `MVP 1 · Records` through `MVP 7 · Self-host`, with descriptions from this file, and write their specs. Cut tickets for MVP 1 only.
3. **Beta.** Create milestones `Beta 1 · Production` through `Beta 8 · Self-host tooling`, and write their specs.
4. **Launch and after.** Create `Launch 1 · Open-source readiness`, `Launch 2 · Public launch`, `Post-MVP` and `Post-launch`, and write the Launch specs.

Phases 3 and 4 can wait until the MVP is under way, so their specs reflect what it teaches.
