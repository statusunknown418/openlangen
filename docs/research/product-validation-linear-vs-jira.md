# Product validation: Can openlangen reach users and become a "Linear vs Jira" for outbound CRM?

Checked 2026-12-03. Evaluates whether `openlangen` has sufficient structural differentiation and viable distribution paths to become a category-defining challenger (on the model of Linear vs Jira) in B2B outbound + CRM, and lays out a falsifiable, stage-gated validation plan before committing to the full 48-spec MVP + Beta build.

**Source discipline.** Primary sources only: repository specs, code, ADRs and research notes; official vendor sites, pricing pages, help centers, API docs, legal terms, GitHub repositories, and SEC/investor filings. Secondary blogs, SEO pricing aggregators, and unverified third-party estimates are excluded. Anything not confirmed directly from a primary source is marked **Unverified:**; analytical synthesis is marked `[INFERENCE]`.

---

## Executive verdict (2026-12-03)

1. **Can openlangen be "Linear vs Jira" on UI craft and local-first speed alone? No.** `[INFERENCE]` Linear won issue tracking because software teams live in an internal, closed-loop workflow where <50 ms speed, keyboard ergonomics, and opinionated defaults directly define daily quality of work ([Linear Method](https://linear.app/method), [Linear](https://linear.app)). Outbound sales is an open-loop revenue system judged first on **meetings booked per dollar**, **contact data coverage**, and **inbox placement**—all gated by hostile external platforms (Google, Microsoft, LinkedIn, EU data regulators). Nobody switches outbound tools for a faster Kanban board if deliverability or lead data lags.
2. **Does openlangen have a real structural wedge that incumbents struggle to copy? Yes—if framed as stack consolidation + business-model inversion + open-source ownership, not just craft.** `[INFERENCE]` Combining (a) a Zero local-first single record graph (`Plays + Unibox + Deals`), (b) flat $69/mo workspace pricing with unlimited seats/mailboxes and $1 pass-through at-cost credits, (c) AGPL-3.0 self-hostability, and (d) agency-native single-payer workspaces with hidden client costs directly attacks three structural conflicts incumbents cannot easily match:
   - Modern CRMs (**Attio**, **HubSpot**, **Twenty**) either explicitly prohibit cold outbound ([Attio Help Center](https://attio.com/help)) or lack native multi-mailbox cold sending and deliverability guardrails ([Twenty docs](https://docs.twenty.com)).
   - Cold sequencers and AI outbound tools (**Instantly**, **Smartlead**, **lemlist**, **Origami**, **Clay**) are not full CRMs, lock teams into multi-tool webhook glue, or carry opaque credit/seat sprawl and closed-source repricing risk.
3. **The differentiation window is narrower than the repo's Oct 2026 assumptions.** Primary-source checks as of December 2026 show the market moved fast:
   - **Clay** rolled out Launch/Growth tiers with dual **Actions + Data Credits**, a native **Clay Sequencer**, and a built-in pre-launch cost estimate ([Clay](https://clay.com)).
   - **Origami** (`origami.chat`, YC F24) already ships website-to-play onboarding, unlimited seats, at-cost data pass-through, a built-in sequencer, BYOK AI keys, MCP access, reply drafting, Google Calendar meeting attribution, and $3.20–$4/mo done-for-you (DFY) inboxes ([Origami](https://origami.chat/), [origami-composio-sending.md](origami-composio-sending.md)).
   - Open-source outbound is no longer empty: `eracle/OpenOutreach` (Apache-2.0) and `Kandid-ai/AgentSDR` (MIT) have appeared on GitHub alongside `twentyhq/twenty` (~60k stars, AGPL-3.0).
4. **Biggest internal blockers already surfaced by repo research:**
   - **Enrichment supply & legal cliff:** Under public terms checked 2026-12-02, **6 of 8** candidate enrichment providers on `treg.to` prohibit onward supply to openlangen's workspaces without separate reseller agreements—leaving only **LeadMagic** permitted outright—and `treg.to` offers no DPA ([treg-terms.md](treg-terms.md)).
   - **Google OAuth / CASA friction:** Google's Workspace API policy disallows Gmail scopes for "unsolicited commercial mail," and unverified apps hit a 100-user cap unless each customer's Workspace admin manually marks the app Trusted ([mailbox-oauth-paths.md](mailbox-oauth-paths.md)). That creates acute self-serve PLG friction.
   - **Build-scope vs. time-to-validation:** Today the repo is at **early POC** (5 app tables, Deals board on Zero). The plan specifies **25 MVP specs + 23 Beta specs** before hosted billing, self-serve onboarding, and Agency Mode ship ([plan.md](../plan.md)). Shipping for 6–12 months before validating switching willingness is the single highest strategic risk.
5. **Can it reach users? Yes, through three concrete wedges—in a specific order:** (1) **Founder-led anti-stack-sprawl** ("replace Attio + Clay + Instantly with one $69/mo workspace"), proven publicly via `wepair` cost-per-meeting numbers; (2) **Open-source / GitHub / technical founder wedge**, contingent on an actually frictionless 1-command self-host path; and (3) **Outbound agency wedge** (1 agency = 10–50 linked workspaces), which has the highest ARPU leverage *provided* deliverability tooling (ramp-up/warmup clarity, multi-mailbox ergonomics) meets agency expectations and Agency Mode is pulled forward or validated early via design partners.

---

## 1. Product ground truth: Today vs. planned

### What exists in code today (2026-12-03)

Direct inspection of the repository shows `openlangen` is in the **POC stage** ([plan.md](../plan.md), [README.md](../../README.md)):

- **Implemented stack:** Turborepo + Bun monorepo with TanStack Start (`apps/web`), oRPC (`packages/api`), Better Auth (`packages/auth`), Drizzle + PostgreSQL 18 (`packages/db`), `packages/core` (`can()`, `deals`, `customization`, `seed`), prefixed cuid2 IDs (`packages/id`), Fly `zero-cache` + Alchemy observability (`packages/infra`), and Vitest integration harness (`packages/testing`).
- **Implemented database tables (`packages/db/src/schema/app.ts`):** Exactly **5 app tables**—`pipeline`, `stage`, `deal`, `label_override`, and `audit_row`—plus Better Auth organization/member/role/API-key tables (ADR 0013).
- **Implemented routes (`apps/web/src/routes/`):** Passwordless sign-in, account page, workspace `/deals` board synced via Rocicorp Zero (`rocicorp/zero:1.11.4`) with lexicographic drag-and-drop ordering (ADR 0012), `/settings/api-keys`, public versioned OpenAPI REST API (`/api/v1`), and Zero query/mutate/token endpoints.
- **Not yet implemented:** Kyla chat/agent and Hatchet worker handoff (remaining POC items), MCP server (POC), People/Companies/Custom objects (MVP 1), Mailboxes & cold sending engine (MVP 2), Unibox & Google Calendar meeting matching (MVP 3), Managed enrichment / Find (MVP 5), Website-to-play onboarding (MVP 6), Self-host `docker-compose.yml` (MVP 7), Polar billing (Beta 2), Microsoft 365 mailboxes (Beta 3), HubSpot/Pipedrive importers (Beta 4), Agency Mode (Beta 5), Plugins (Beta 6), and Kyla suggestions / ICP reach page (Beta 7) ([plan.md](../plan.md)).

### Planned product, architecture, and business model

Authoritative sources: [plan.md](../plan.md) (agreed Nov 3–4, 2026, superseding frozen Oct 28–Nov 1 drafts in `vision/`), [GLOSSARY.md](../../GLOSSARY.md), [AGENTS.md](../../AGENTS.md), and `docs/adr/0001`–`0013`.

| Dimension | Agreed design | Source |
|---|---|---|
| **Category** | Open-source (AGPL-3.0 + CLA) CRM with native cold outbound and built-in AI agent (**Kyla**) | [GLOSSARY.md](../../GLOSSARY.md), [ADR 0008](../adr/0008-outside-contributions-need-a-license-grant-cla.md) |
| **Target ICPs** | Founder-led B2B teams (1–20 people, US/EU, Google Workspace, email-first, ≥$5k deals) and outbound lead-gen agencies. Recruiting explicitly out of scope. Customer zero: `wepair` (winning clients, not sourcing candidates) | [plan.md](../plan.md), [vision blueprint §7.2a](../../vision/claude_openlangen-build-blueprint.md) |
| **UX contract (8 rules)** | (1) <100 ms view/record switches & loading states, ~1 s first load; (2) Instant local writes synced to other tabs <1 s; (3) Full keyboard + Cmd+K; (4) Undo on every destructive action; (5) Progressive modules—new workspaces show only **Plays, Unibox, Deals**; (6) Price shown with breakdown *before* any credit spend; (7) Runway bar showing credit exhaustion + daily spend; (8) Cost per positive reply and per meeting per play | [AGENTS.md](../../AGENTS.md) |
| **Core architecture** | Zero local-first sync over Postgres 18 (PlanetScale hosted); single write path in `packages/core` behind `can()` shared by UI, Kyla, MCP, REST API, Hatchet jobs, and plugins; customization stored as synced rows with DB-trigger undo history | [plan.md](../plan.md), [ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md), [ADR 0003](../adr/0003-customization-is-synced-rows-changed-by-typed-actions.md) |
| **Sending & compliance** | Connects customers' own Google/M365 mailboxes via openlangen's own OAuth apps (no Composio for mail). Default 30 emails/day/mailbox, automated weekly ramp-up (10 + 5/wk), no shared warmup pool, bounce/spam auto-pauses, RFC 8058 one-click unsubscribe, address provenance, Germany blocked by default, AI disclosure. LinkedIn stays manual ("assisted connect") in core | [plan.md](../plan.md), [ADR 0005](../adr/0005-linkedin-stays-manual-in-core.md), [ADR 0009](../adr/0009-mailboxes-connect-through-openlangens-own-apps.md), [sending-limits.md](sending-limits.md) |
| **Enrichment** | Managed per workspace on openlangen's provider accounts (`treg.to` named endpoints + Apify), never shared across workspaces (processor model under DPA); own keys used first at $0 credit cost | [ADR 0004](../adr/0004-managed-enrichment-runs-as-the-customers-processor.md), [ADR 0011](../adr/0011-own-keys-are-encrypted-in-postgres.md) |
| **Hosted pricing** | **$69/mo per workspace**, incl. $10 credits. 1 credit = $1, billed at exact provider price (0% markup). Unlimited seats & mailboxes (fair-use lines: 20,000 sends/mo, 100,000 records, non-blocking). Top-ups roll over; optional capped overage via Polar | [plan.md](../plan.md), [ADR 0010](../adr/0010-polar-bills-the-payer-openlangen-keeps-workspace-credits.md) |
| **Agency mode** | Single agency Polar payer ($69 + TBD/extra linked workspace + summed overage); per-workspace credit ledgers & spending caps; white-label name/logo; costs completely hidden from client workspace members | [ADR 0010](../adr/0010-polar-bills-the-payer-openlangen-keeps-workspace-credits.md), [polar-agency-billing.md](polar-agency-billing.md) |
| **Self-hosted** | Free and complete (no withheld enterprise code) via one `docker-compose.yml` (Postgres 18, `zero-cache`, web app, worker, `hatchet-lite`); BYOK for AI/data; no Polar | [plan.md](../plan.md), [ADR 0007](../adr/0007-self-hosting-is-one-docker-compose-file.md), [self-host-stack.md](self-host-stack.md) |
| **Plugins** | Modeled on Twenty's installable packages (manifest + scopes + Composio tools + custom fields + triggers), running on Hatchet worker (1st party) or future sandbox (3rd party) | [ADR 0006](../adr/0006-plugins-are-installable-packages-modeled-on-twenty.md), [plugin-models-linear-attio.md](plugin-models-linear-attio.md) |

---

## 2. Anatomy of "Linear vs Jira"

### Primary-source facts on Jira and Linear

- **Atlassian / Jira scale:** Atlassian serves **300,000+ customers** globally ([Atlassian Company](https://www.atlassian.com/company)). In Q1 FY2027 (ended 2026-09-30), Atlassian reported **$1.77B quarterly revenue** (+24% YoY) and **$1.3B Cloud revenue** ([Atlassian Investor Relations / SEC filings](https://investors.atlassian.com)). Jira Cloud offers Free, Standard, Premium, and Enterprise tiers scaling up to **100,000 users per site** and **150 interconnected sites** on Enterprise, with sandboxes, release tracks, IP allowlisting, and thousands of Marketplace apps ([Jira Pricing](https://www.atlassian.com/software/jira/pricing)).
- **Linear scale and thesis:** Founded in 2019 by Karri Saarinen, Jori Lallo, and Tuomas Artman, Linear now powers **50,000+ organizations** (including OpenAI, Ramp, Vercel, Mercury, Figma, Coinbase) and announced its Series C in mid-2025 at a **$1.25B valuation** ([Linear](https://linear.app), [Linear Pricing](https://linear.app/pricing): Free $0; Basic $10/user/mo annual; Business $16/user/mo annual; Enterprise custom).
- **Why Linear broke through (primary writings):**
  1. **Real-time sync engine & sub-50 ms interactions:** Linear architected a local-first client sync engine specifically to eliminate spinners and lag—targeting ~50 ms UI response times across large workspaces ([Linear](https://linear.app)).
  2. **Opinionated defaults over infinite configuration:** In Karri Saarinen's essays and the *Linear Method*, flexible enterprise software (Jira) pushes process design onto users, creating bureaucracy ("work about work"). Linear deliberately makes thousands of workflow micro-decisions upfront—cycles, concise issues, keyboard-first navigation—so teams spend time building rather than configuring ([Linear Method](https://linear.app/method), [karrisaarinen.com](https://karrisaarinen.com)).
  3. **Bottom-up PLG + pragmatic coexistence:** Individual builders and startups adopted Linear directly without IT procurement; as it moved upmarket, Linear shipped **Jira Sync** and quick importers so teams could live in Linear while remaining synchronized with corporate Jira instances ([Linear](https://linear.app)).

### Where the "Linear vs Jira" analogy holds—and where it breaks

| Mechanism | Linear vs Jira (Issue Tracking) | openlangen vs Incumbents (Outbound + CRM) | Transfers? |
|---|---|---|---|
| **Local-first sync & <100 ms speed** | Core value proposition: engineers interact with tickets 50–100×/day; removing 1–2 s page loads changes team morale | High value for daily Unibox triage, Deals Kanban, and live Kyla updates via Zero—**but insufficient by itself** if replies aren't arriving | **Partially** `[INFERENCE]` |
| **Opinionated defaults & progressive disclosure** | Cycles + Projects + Triage beat Jira's 100-field workflows | Starting new workspaces with only **Plays, Unibox, Deals** beats HubSpot/Salesforce/Clay complexity bloat | **Strongly** `[INFERENCE]` |
| **Stack consolidation vs single-category swap** | Replaced *one* tool (Jira); integrated via webhooks with GitHub/Slack | Must replace **3–4 tools at once** (e.g., Apollo/Clay + Instantly/Smartlead + Attio/HubSpot/Pipedrive). Higher ROI, but **much higher migration risk & surface area** | **Harder than Linear** `[INFERENCE]` |
| **External gatekeeper dependency** | **None.** Issue tracking is a closed internal database | **Severe.** Gmail API policy, Google CASA, Microsoft Entra/Exchange Online limits, DNS/SPF/DKIM/DMARC, spam filters, LinkedIn ToS, GDPR/Italian Lusha €2M precedent ([ADR 0004](../adr/0004-managed-enrichment-runs-as-the-customers-processor.md)) | **Breaks** `[INFERENCE]` |
| **Primary buyer success metric** | Developer velocity & workflow satisfaction (subjective + immediate) | **Meetings booked per dollar** and **inbox placement** (objective + delayed 2–6 weeks after warmup/ramping) | **Breaks** `[INFERENCE]` |
| **Coexistence wedge** | Linear's **Jira Sync** let one squad adopt without ripping out corporate Jira | `openlangen` currently plans one-way HubSpot/Pipedrive importers in Beta 4, not bidirectional CRM sync—forcing a full CRM switch early unless scoped carefully | **Gap to address** `[INFERENCE]` |

> **Key takeaway `[INFERENCE]`:** Linear beat Jira by narrowing scope to an internal workflow and winning on craft + speed. `openlangen` is actually attempting something closer to **Linear's craft + PostHog's multi-product consolidation + Twenty's open-source wedge**, in a category where **external supply (data + deliverability)** determines retention more than UI latency.

---

## 3. Competitive landscape & incumbent reality check (Dec 2026)

### Tier 1: Legacy / Enterprise "Jiras"

- **Apollo.io:** Per-seat SaaS combining a B2B contact database, sequences, and basic CRM/deal workflows. Sends through connected customer mailboxes (Gmail/M365) with documented guidance of 50–100 sends/day and 2+ weeks warmup ([Apollo Knowledge Base](https://knowledge.apollo.io/hc/en-us/articles/4409233349005-Configure-Email-Sending-Limits), [sending-limits.md](sending-limits.md)). Exact current tier dollar prices (Free/Basic/Professional/Organization) were **Unverified directly on `apollo.io/pricing`** during this check (search results returned only secondary blogs).
- **HubSpot Sales Hub:** Per-seat CRM suite. Official pricing lists Starter promo/list tiers ($20/mo list), Professional at **$90–$100/seat/mo** (plus required onboarding fee), and Enterprise at **$150/seat/mo**; **Sequences are gated behind paid Sales Hub Professional/Enterprise seats** (excluded from Free/Starter and Core seats) ([HubSpot Sales Pricing](https://www.hubspot.com/pricing/sales)). Not built for multi-domain cold email rotation or warmup.
- **Outreach (`outreach.ai` / `outreach.io`) & Salesloft (`salesloft.com`):** Quote-only, annual enterprise sales engagement platforms. Neither publishes self-serve pricing on its official site (**Unverified:** exact dollar figures are not listed on first-party pages). Salesloft packages Cadence, Conversations, Rhythm, and Deals (Deals tied to Salesforce) into Advanced/Elite enterprise tiers ([Salesloft](https://www.salesloft.com)). Heavy admin overhead, long contracts, and no native replacement for Salesforce/HubSpot.

### Tier 2: Cold email & outbound specialists

- **Instantly.ai:** Modular pricing separating **Outreach** (Growth **$47/mo** for 5k emails / 1k contacts; Hypergrowth **$107/mo** for 125k emails / 25k contacts + CRM included; Light Speed **$358/mo**), **Credits** (Lead Finder / formerly SuperSearch, Growth Credits **$47/mo**, Supersonic **$197/mo**), and **Bundles** (Starter **~$94/mo**, Scale **~$194/mo**, Agency **~$555/mo**) ([Instantly Pricing](https://instantly.ai/pricing)). Includes **unlimited email accounts and unlimited shared warmup**. Connects Google Workspace via its own OAuth app marked Trusted by the customer's Workspace admin ([mailbox-oauth-paths.md](mailbox-oauth-paths.md)).
- **Smartlead.ai:** High-volume cold email sequencer with **unlimited mailboxes**, automatic rotation, warmup, and **white-label client workspaces** starting on Pro+ ([Smartlead](https://www.smartlead.ai/), [Smartlead Help Center](https://helpcenter.smartlead.ai/en/articles/446-how-to-connect-your-mailbox-to-smartlead)). Supports both shared pre-verified Google OAuth and bring-your-own Google/Azure OAuth on upper plans ([mailbox-oauth-paths.md](mailbox-oauth-paths.md)). Exact current dollar prices per tier were **Unverified directly on `smartlead.ai/pricing`** (indexed results were secondary). No full CRM.
- **lemlist:** Official pricing splits **Email** starting at **$69/mo** ($55/mo annual) with **unlimited users and unlimited senders** (billed by volume) and **Multichannel** at **$109/user/mo** ($87/user/mo annual) including LinkedIn automation & dialer; Enterprise is custom (5-seat min). Data add-ons cost extra: Lead Data Enrichment starts at **$20/mo** ($16/mo annual) for 2,000 credits, and Buying Intent Signals at **$29/mo** ($21/mo annual) ([lemlist Pricing](https://www.lemlist.com/pricing)). Requires Gmail API OAuth for Google-managed domains ([mailbox-oauth-paths.md](mailbox-oauth-paths.md)). No full CRM.
- **EmailBison (`emailbison.com`):** Invite/demo-gated agency sequencer offering isolated infrastructure, multi-client workspaces, and native Clay integration ([EmailBison](https://emailbison.com), [Clay integrations](https://www.clay.com)). Exact pricing is **Unverified on official site** (not publicly published). No CRM.
- **HeyReach (`heyreach.io`):** LinkedIn-first outbound automation with Growth, Agency, and Unlimited plans, client workspaces, white-label, Master View inbox, and MCP server ([HeyReach](https://www.heyreach.io/pricing)). Exact dollar prices were **Unverified directly on `heyreach.io/pricing`** (search summary pulled secondary sources for specific numbers). Exposed to LinkedIn vendor-level enforcement ([ADR 0005](../adr/0005-linkedin-stays-manual-in-core.md)).

### Tier 3: Modern GTM / "Linear of CRM" & workflow

- **Attio (`attio.com`):** The closest existing "Linear of CRM" in craft and modern data modeling. Official pricing ([Attio Pricing](https://attio.com/pricing)):
  - **Free:** $0 (up to 3 seats, 50k records, 3 objects)
  - **Plus:** $40/mo annual ($50 monthly) incl. 1 seat + $35/mo ($44 monthly) per extra seat
  - **Pro:** $100/mo annual ($125 monthly) incl. 1 seat + $79/mo ($99 monthly) per extra seat — **unlocks Sequences**
  - **Ultra:** $1,000/mo annual incl. 5 seats + $189/mo per extra seat (SSO, SCIM, SQL API/MCP)
  - **Critical structural boundary:** Attio's official Help Center explicitly states: *"Here are some examples of use cases where Attio sequences should not be used: Cold or high volume sales outreach."* Sending is capped at **12 emails/hour** and **200/day** per synced mailbox with 5-minute spacing and a 1,000-email workspace queue ([Attio Help Center](https://attio.com/help)). For a 5-person team on Pro annual, Attio alone costs **$416/mo** ($100 + 4×$79) *before* any cold email or lead-finding stack.
- **Clay (`clay.com`):** The GTM data orchestration powerhouse. In March 2026, Clay replaced Starter/Explorer/Pro with a **Launch / Growth / Enterprise** model (unlimited seats) billed on two separate meters: **Actions** (platform work—including **1 Action per lead enrolled in Clay Sequencer**, even on BYOK API calls; Actions do not roll over) and **Data Credits** (marketplace enrichments and AI personalization snippets) ([Clay](https://www.clay.com)). Notably, Clay now ships a native **Clay Sequencer** (via Audiences) *and* a **built-in pre-launch cost estimate** in its sequence editor ([Clay Docs](https://www.clay.com)). Exact Launch/Growth monthly dollar figures ($185 / $495 cited in secondary trackers) were **Unverified directly on `clay.com/pricing`**. Not a CRM (syncs to HubSpot/Salesforce/Attio on higher tiers).
- **Folk (`folk.app`):** Lightweight collaborative CRM with pipelines, `folkX` Chrome extension, email/calendar/WhatsApp sync, and multi-step sequences on Premium; Enterprise starts at **$80/user/mo** annual ([Folk Pricing](https://www.folk.app/pricing); Standard/Premium exact figures were **Unverified directly on `folk.app/pricing`**). Per-seat pricing, limited custom sending domains, no cold-email multi-mailbox rotation or agency white-label.
- **Twenty CRM (`twentyhq/twenty`):** The breakout open-source CRM leader—**~60,000 GitHub stars**, **AGPL-3.0** core (+ MIT SDK/apps + commercial enterprise modules), one-file `docker-compose.yml` self-hosting, TypeScript/React/NestJS/Postgres, extensible app platform (Remote DOM front components + isolated Node logic functions), workflows, AI agent/layouts, and basic Email Campaigns ([GitHub](https://github.com/twentyhq/twenty), [Twenty Docs](https://docs.twenty.com), [plugin-models-linear-attio.md](plugin-models-linear-attio.md), [self-host-stack.md](self-host-stack.md)). Hosted Cloud uses per-user pricing (**Pro / Organization / Enterprise**; exact monthly per-seat prices were **Unverified directly on `twenty.com/pricing`**, though Enterprise starts at $50k/yr per [twenty.com](https://twenty.com)). Does **not** have a local-first sync engine, native cold outbound guardrails (ramp-up, bounce/spam circuit breakers, multi-mailbox rotation), or agency single-payer white-labeling.

### Tier 4: AI SDR / Agentic & open-source outbound (the fastest-moving threat)

- **Origami (`origami.chat`, YC F24):** Currently `openlangen`'s closest closed-source competitor ([origami-composio-sending.md](origami-composio-sending.md), [vision blueprint §5.5](../../vision/claude_openlangen-build-blueprint.md)).
  - **Pricing:** Unlimited seats on all paid plans: Starter **$99/mo** ($165 usage, 5 email + 3 LinkedIn senders), Pro **$199/mo** ($330 usage, 20 email + 3 LinkedIn), Max **$399/mo** ($660 usage, 50 email + 10 LinkedIn); extra email senders $2/mo, DFY lookalike inboxes $3.20–$4/mo ([Origami Pricing](https://origami.chat/pricing)).
  - **Capabilities:** Website-to-plays onboarding (~10 min), live web-crawling agents, waterfall verification at cost (~$0.066/email), built-in 10-step sequencer + unified inbox, multi-account rotation (up to 200 senders), warmup (via Mailivery), Composio + native SMTP/IMAP sending, Google Calendar meeting matching, reply drafting/auto-replies, BYOK OpenAI/Anthropic keys, and an MCP server ([Origami](https://origami.chat/), [origami-composio-sending.md](origami-composio-sending.md)).
  - **Gaps vs openlangen:** Closed source (repriced entry tier from $29 → $49 → $99 in 2026); **not a CRM** (syncs to Salesforce/HubSpot/Attio); relies heavily on Unipile LinkedIn automation (user carries ban risk) and Composio (ToS §4 bans solicitation).
- **Unify (`unifygtm.com`):** Signals + AI research agents + multichannel sequences. Official docs confirm credit-based consumption (~1 credit email, ~4 credits phone, ~1+ credits signals), 12-month top-up rollover, and hard-cap overspend protection ([Unify](https://www.unifygtm.com)). Exact self-serve tier prices were **Unverified directly on `unifygtm.com`**. Feeds an external CRM; closed source.
- **Amplemarket (`amplemarket.com`):** All-in-one outbound suite with Duo AI (Copilot, Copywriter, Accounts & Signals) and multichannel sequencing, syncing to Salesforce/HubSpot ([Amplemarket](https://www.amplemarket.com)). Annual seat-bundled contracts; exact dollar prices **Unverified directly on `amplemarket.com`**. Closed source; not a CRM.
- **Makelead (`makelead.io`):** French sole-trader LinkedIn/X prospecting + AI setter (€49/€99/€169/mo; email only on €169 Business, capped at 40/day, no CRM deals/pipelines, Unipile/GetXAPI ToS risk) ([makelead.md](makelead.md)).
- **Open-source outbound newcomers on GitHub:**
  - `eracle/OpenOutreach` (**Apache-2.0**): Open-source AI agent for B2B lead generation and email outreach directly from user mailboxes ([GitHub](https://github.com/eracle/OpenOutreach)). Exact star count **Unverified directly on `github.com`**.
  - `Kandid-ai/AgentSDR` (**MIT**): Open-source self-hosted (Docker + Postgres) multichannel AI SDR (email, LinkedIn, WhatsApp) with an embedded AI CRM ([GitHub](https://github.com/Kandid-ai/AgentSDR), [agentsdr.ai](https://agentsdr.ai)). Exact star count **Unverified directly on `github.com`**.
  - `Dkramaro/Sales-Outreach-Sequencer-Public`: Lightweight Google Apps Script Gmail/Sheets 10-step sequencer ([GitHub](https://github.com/Dkramaro/Sales-Outreach-Sequencer-Public)).

### Primary-source comparison matrix

| Product | Core stack coverage (Find + Send + Unibox + Native CRM) | Architecture / Speed | Pricing & credit transparency | Multi-client / Agency model | Open-source & self-host |
|---|---|---|---|---|---|
| **openlangen (planned)** | **All 4** (Plays/Find + Cold Send + Unibox + Deals/Custom CRM) | **Local-first sync (Zero)**, <100 ms UX contract, <1 s multi-tab | **$69/mo/workspace** (unlimited seats & mailboxes), $10 incl. credits at **0% markup**, pre-run price & cost/meeting | **Native (Beta 5):** 1 payer bill, white-label, hidden client costs, per-workspace caps | **AGPL-3.0**, complete 1-file `docker-compose.yml`, BYOK |
| **Attio** | CRM + warm sequences only (**explicitly bans cold outbound**) | Modern web SPA (fast, not open local-first sync) | Workspace base + per-seat ($100 + $79/extra seat on Pro annual for Sequences) | Separate workspaces; no agency white-label billing | Closed source |
| **Twenty CRM** | Full CRM + workflows + basic Email Campaigns (**no cold sending engine/guardrails**) | Standard web app (React/NestJS/Postgres, no local sync engine) | Per-seat cloud (Pro/Org/Ent); free self-host | No native agency single-payer white-label | **AGPL-3.0** + MIT SDK, 1-file Docker Compose (~60k stars) |
| **Clay** | Find/Enrich + Clay Sequencer (**no CRM/Deals**) | Cloud spreadsheet/workflow engine | Unlimited seats; **dual meters** (Actions + Data Credits; Actions don't roll over; BYOK still burns Actions); pre-launch sequence cost estimate | Agency partner workflows; no native CRM white-label | Closed source |
| **Origami** | Find + Cold Send + Unibox + DFY inboxes (**no CRM/Deals**) | Cloud web app + live agents | Unlimited seats; **$99/$199/$399/mo** incl. usage; at-cost data pass-through; repriced 3× in 2026 | "Projects" per client (3/10/unlimited); no white-label CRM | Closed source |
| **Instantly** | Cold Send + Warmup + Unibox + Add-on Credits/CRM (Hypergrowth+) | Cloud web app | Split Outreach (**$47/$107/$358**) + Credits (**$47/$197**); unlimited mailboxes | Agency bundle (~$555/mo); workspaces | Closed source |
| **Smartlead** | Cold Send + Warmup + Unibox (**no Find, no CRM**) | Cloud web app | Tiered by volume/contacts; unlimited mailboxes | **Strong:** white-label client workspaces (Pro+) | Closed source |
| **lemlist** | Cold Send + Multichannel + Add-on Enrichment (**no CRM**) | Cloud web app | Email **$69/mo** (unlimited users); Multichannel **$109/seat/mo**; separate credit add-ons ($20+/$29+) | Agency/team plans | Closed source |
| **Apollo.io** | Database + Cold Send + basic Deals | Cloud web app | Per-seat + expiring shared credits (exact 2026 tier $ unverified on `apollo.io`) | Not agency white-label native | Closed source |
| **HubSpot Sales** | Full CRM + warm Sequences (**no cold multi-mailbox/warmup**) | Legacy cloud monolith | Per-seat (**$90–$150/seat/mo** + onboarding fee for Sequences) | Solutions partner portals (not single-bill hidden-cost) | Closed source |
| **Outreach / Salesloft** | Enterprise sequencing + conversation intel (**requires Salesforce/HubSpot**) | Enterprise cloud | Quote-only annual per-seat + AI credits | None (enterprise sales teams) | Closed source |

---

## 4. Candid evaluation: Differentiator test & reachability test

### A. Differentiator test — Is it enough to be "Linear vs Jira"?

**Verdict `[INFERENCE]`:** `openlangen` does **not** have a Linear-like moat if sold as "a faster, prettier AI outbound tool." It **does** have a credible, structurally defensible wedge if sold as **"the open-source, local-first outbound CRM that replaces a $500–$700/mo 3-tool stack with one $69/mo workspace and transparent cost-per-meeting math"**—*on condition* that it clears three non-negotiable table-stakes hurdles (enrichment supply, Gmail/M365 OAuth onboarding, and deliverability credibility).

#### 1. Structural moats (hard for incumbents to copy)

1. **Single local-first record graph (`Plays + Unibox + Deals`) without webhook glue.**
   - *Why incumbents won't copy it:* Attio explicitly bans cold outbound to protect its enterprise brand and Google/Microsoft API standing ([Attio Help Center](https://attio.com/help)). HubSpot and Salesforce monetize per-seat CRM sprawl and partner ecosystems. Origami, Instantly, Smartlead, and Clay are upstream outbound tools that intentionally integrate into Salesforce/HubSpot/Attio rather than maintaining custom objects, deal pipelines, and RBAC. Rebuilding on a local-first sync engine (Zero) requires a ground-up architectural rewrite.
2. **Business-model inversion: flat $69/mo workspace + 0% markup $1 credits + cost-per-meeting.**
   - *Why incumbents won't copy it:* Apollo, HubSpot, Attio, Folk, and lemlist Multichannel derive their expansion revenue from per-seat pricing; Clay derives margin from dual Action + Data Credit metering (charging Actions even on BYOK calls). Offering unlimited seats, unlimited mailboxes, BYOK-first $0 usage, and 1 credit = $1 exact pass-through cost directly undercuts incumbent margin structures.
   - *Honest caveat:* Origami already ships unlimited seats and at-cost data pass-through, and Clay now previews sequence costs before launch. So **unlimited seats + at-cost data alone is no longer a solo differentiator**—it only wins when combined with **CRM replacement** (eliminating a $200–$400/mo Attio/HubSpot bill) and **open-source repricing immunity**.
3. **AGPL-3.0 open-source + complete self-hosting + BYOK sovereignty.**
   - *Why incumbents won't copy it:* Venture-backed closed SaaS competitors (Attio, Clay, Origami, Instantly, Apollo) cannot open-source their cores or give away complete self-hosting without destroying valuation multiples. In a category plagued by vendor churn and repricing (Origami changed entry tiers from $29 → $49 → $99 in 2026), "you can fork it, self-host it, and take your Postgres data with you" is a durable trust moat—especially in the EU.
4. **Agency-native single-payer billing with hidden client costs (ADR 0010).**
   - *Why incumbents struggle:* Smartlead and EmailBison offer agency workspaces, but only for sending—agencies still stitch together Clay + Airtable/HubSpot/Attio + Slack/portals to report deals and meetings to clients. Combining white-labeled CRM + Unibox + Plays under one Polar invoice with per-workspace spending caps and hidden costs is uniquely tailored to lead-gen agencies.

#### 2. Copyable polish (necessary for Linear-grade feel, NOT a moat)

- Sub-100 ms UI switches, Cmd+K, Undo, dark/light polish, Kyla chat/reply drafting, MCP server, BYOK LLM keys, Google Calendar meeting matching.
- *Reality check:* Origami already has MCP, BYOK OpenAI/Anthropic keys, reply drafting, and Google Calendar meeting matching; Twenty already has AI-driven CRM customization and an app SDK; Clay has pre-launch cost estimates. Craft helps *conversion and word-of-mouth once users are in the room*, but will not make a buyer switch away from a working outbound pipeline on its own.

#### 3. Table-stakes gaps & structural vulnerabilities (where the Linear analogy breaks)

1. **Enrichment supply & legal bottleneck (CRITICAL — blocks MVP 5).**
   - Repo research on 2026-12-02 ([treg-terms.md](treg-terms.md)) proved that **6 of 8** enrichment providers checked on `treg.to` disallow onward supply to `openlangen`'s workspaces under public terms (Hunter, ZeroBounce, People Data Labs, Prospeo, PredictLeads; TheirStack/Findymail require contract verification), leaving only **LeadMagic** allowed outright. Furthermore, `treg.to` offers no DPA and declares itself a data controller in the US, conflicting with [ADR 0004](../adr/0004-managed-enrichment-runs-as-the-customers-processor.md).
   - *Commercial consequence `[INFERENCE]`*: If managed enrichment launches with 1 provider (LeadMagic) and excludes LinkedIn/Crunchbase/Indeed scrapers (ADR 0004), email find rates and signal breadth will trail Clay's 150-provider waterfall and Origami's multi-provider waterfall—directly hurting cost-per-meeting.
2. **Google Workspace OAuth & CASA policy cliff (CRITICAL — blocks PLG self-serve).**
   - Google's Workspace API policy prohibits Gmail scopes for "unsolicited commercial mail" ([mailbox-oauth-paths.md](mailbox-oauth-paths.md)). Without verification, an OAuth app hits a 100-user cap unless every customer's Google Workspace admin manually adds the client ID as a **Trusted** app (the Instantly/Smartlead pattern).
   - *Commercial consequence `[INFERENCE]`*: Linear's magic is 60-second self-serve onboarding. Asking a founder or agency to navigate Google Admin Console → API Controls → Trusted Apps (and repeating for Microsoft Entra admin consent in Beta 3, especially as Exchange Online disables SMTP AUTH Basic by default in December 2026) adds steep drop-off before the first "aha" moment.
3. **No shared warmup pool & no DFY lookalike inboxes.**
   - Instantly, Smartlead, lemlist, Apollo, and Origami all include automated warmup, and Origami/Instantly sell $3–$5/mo DFY lookalike inboxes ([sending-limits.md](sending-limits.md), [origami-composio-sending.md](origami-composio-sending.md)). `openlangen` intentionally omits a shared warmup pool ([plan.md](../plan.md)) and relies on gradual ramp-up (10/day + 5/week).
   - *Commercial consequence `[INFERENCE]`*: For low-volume founder-led outbound (30/day on aged domains), ramp-up may suffice—*if proven empirically on `wepair`*. For outbound agencies running 20–100 fresh lookalike mailboxes per client, no warmup and no DFY provisioning is a dealbreaker unless they plug in external warmup tools (re-introducing stack sprawl).
4. **Manual-only LinkedIn in core (ADR 0005).**
   - Principled and legally defensible, given LinkedIn's enforcement against Proxycurl and HeyReach ([ADR 0005](../adr/0005-linkedin-stays-manual-in-core.md)). However, it permanently narrows the addressable ICP to **email-first** teams and agencies—excluding multichannel buyers who expect automated LinkedIn touches (lemlist, Origami, Amplemarket, HeyReach).
5. **Zero margin on credits + flat $69/mo caps unit-economics headroom.**
   - Selling credits at exact provider cost (0% markup) eliminates credit-anxiety objections, but means **100% of support, CASA audits ($675–$5,400/yr), PlanetScale HA, Fly Zero/workers, and enrichment dispute handling must be funded by the $69/mo base subscription (minus $10 included credits = $59/mo gross before infra/payment fees)** (`[INFERENCE]` from [plan.md](../plan.md) & [mailbox-oauth-paths.md](mailbox-oauth-paths.md)).

---

### B. Reachability & distribution test — Can openlangen actually reach users?

#### Evaluation of the four distribution wedges

| Distribution wedge | Reachability potential | Real-world primary benchmarks | Key friction for openlangen |
|---|---|---|---|
| **1. Anti-stack-sprawl / Clay-fatigued founder wedge** | **High near-term (Best #1 wedge)** `[INFERENCE]` | Attio Pro (5 seats = $416/mo) + Instantly Growth/Hypergrowth ($47–$107/mo) + Clay/enrichment ($185+/mo) = **$600+/mo across 3 tools** vs openlangen's **$69/mo** | High skepticism in the crowded 2026 AI-SDR market. Requires **public, verifiable cost-per-meeting proof** (`wepair` case study) and <15 min website-to-first-batch onboarding |
| **2. Open-source / GitHub / Self-hoster wedge** | **High top-of-funnel awareness; medium conversion** `[INFERENCE]` | `twentyhq/twenty` (~60k stars, AGPL-3.0), `calcom/cal.diy` (~50k), `PostHog/posthog` (~41.3k), `dubinc/dub` (~25.3k) prove open-source B2B SaaS reaches technical founders at near-$0 CAC | Self-hosters still face Google Workspace Internal OAuth setup + own AI/enrichment keys (cannot bundle `treg.to` registry in Compose per [treg-terms.md](treg-terms.md)). Also faces new GitHub noise (`OpenOutreach`, `AgentSDR`). Must ensure `docker-compose.yml` works cleanly on first try |
| **3. Outbound agency wedge** | **Highest revenue density (1 agency = 10–50 workspaces)** `[INFERENCE]` | Smartlead white-label Pro+ and EmailBison thrive almost entirely via agency communities | **Severe timing & feature mismatch in current plan:** Agency Mode is pushed to **Beta 5** (after 11 prior milestones), fair-use line sits at 20k sends/mo, and agencies expect DFY inboxes + warmup + client results portal (currently **Post-MVP**) |
| **4. Craft / speed virality (Linear/Attio playbook)** | **Low alone; strong multiplier once paired with #1/#2** `[INFERENCE]` | Linear spread via shared links, public changelogs, and engineers switching companies | Outbound tools are mostly **private internal workspaces**—there is no natural external viral artifact *until* **agency client results portals** and **booking pages** ("Powered by openlangen") ship—both of which are currently **Post-MVP** ([plan.md](../plan.md)) |

#### Top 5 existential risks to reaching and retaining users

1. **Build-scope / time-to-first-user risk (Highest immediate risk).** The repo currently has 5 database tables and a POC Deals board. Executing 25 MVP specs + 23 Beta specs before public hosted launch risks 6–12+ months in stealth while Origami (10-person YC team shipping biweekly), Clay, and Twenty close the exact gaps `openlangen` targets ([plan.md](../plan.md), [origami-composio-sending.md](origami-composio-sending.md)).
2. **Cold-start deliverability blame.** Even with strict sending guardrails, new domains or weak copy land in spam. Without warmup or clear inbox-placement telemetry (Google Postmaster Tools is often blank on low-volume B2B domains per [sending-limits.md](sending-limits.md)), users blame the tool and churn inside 30 days.
3. **Google/Microsoft OAuth onboarding friction & revocation.** Requiring Workspace admin trust configuration slows self-serve activation; any Google policy action against openlangen's shared OAuth app forces fallback to app-password SMTP/IMAP (unavailable on many org accounts) ([mailbox-oauth-paths.md](mailbox-oauth-paths.md)).
4. **Managed enrichment deadlock.** Without a signed DPA and explicit provider onward-supply rights (or direct contracts with LeadMagic, Findymail reseller plan, etc.), MVP 5 either violates upstream terms or degrades to BYOK-only—breaking the "one bill, zero setup" promise for non-technical founders ([treg-terms.md](treg-terms.md)).
5. **Dual-product migration friction ("rip and replace").** Asking a 10-person team to simultaneously migrate their live CRM (deals/history) *and* their cold email engine is far harder than adopting Linear for one new engineering sprint. Without a "land with Plays + Unibox + outbound Deals first, sync or import later" onboarding path, trial-to-paid conversion will stall.

---

## 5. Concrete, falsifiable validation plan (stage-gated)

Because `openlangen` is still at **POC** (5 tables built), every critical assumption can be tested **before** writing the 48 MVP + Beta specs. Do not advance past a gate without clearing its pass threshold; hit a fail threshold and pivot scope immediately.

### Gate 0 (Weeks 1–2): Differentiation, pricing & stack-pain validation (No new product code)

- **Hypothesis H0:** Founder-led B2B teams (1–20 people, Google Workspace, email-first) and outbound agencies experience acute pain from multi-tool sprawl + opaque credits, and view "unified local-first outbound CRM + $69/mo flat + $1 pass-through credits + AGPL-3.0" as compelling enough to switch—even *without* automated LinkedIn or a shared warmup pool.
- **Method:**
  1. Record a 90-second demo using the **existing POC Zero Deals board** + clickable/Figma mockups of Plays (with pre-run $ cost breakdown), Unibox, and Cost-per-Meeting.
  2. Run **30 structured 20-minute buyer interviews** (20 founder-led B2B teams currently paying for ≥2 of Attio/HubSpot/Apollo/Clay/Instantly/Origami; 10 outbound agencies on Smartlead/Instantly/EmailBison). Show the demo, test the **$69/mo + $1 at-cost credits** pricing, and explicitly disclose **no automated LinkedIn**, **no shared warmup pool**, and **Google Workspace Admin Trusted-App step**.
  3. Launch a focused waitlist/comparison landing page (3 angles: `vs Attio+Clay+Instantly`, `Open-Source Outbound CRM`, `Agency Multi-Workspace`) promoted organically in r/gtmengineering, Hacker News/X, and cold-email agency communities.
- **Pass thresholds:**
  - ≥ **8 of 20** founder-led teams and ≥ **4 of 10** agencies commit in writing to a paid/discounted design-partner pilot (weekly 30-min call + live sending domain) *after* hearing the LinkedIn, warmup, and Google Admin-Trust caveats.
  - ≥ **15%** landing-page visitor-to-waitlist conversion on at least one positioning angle (minimum 300 targeted visitors), with ≥ **30%** of signups answering the 2-question intake naming their current outbound stack.
- **Fail / Pivot triggers:**
  - If >60% of agencies reject "no shared warmup / no DFY inboxes," **drop agencies from Beta** and focus 100% on founder-led low-volume outbound (or integrate a compliant warmup/DFY partner).
  - If >60% of founders refuse to replace their existing CRM (HubSpot/Attio) on day 1, add **lightweight two-way deal/contact sync** (Linear's Jira-Sync playbook) as a land-and-expand wedge instead of forcing full CRM replacement up front.

### Gate 1 (Weeks 3–6): Supply, OAuth & Customer-Zero (`wepair`) feasibility test (Before MVP 5 / Beta)

- **Hypothesis H1:** `wepair` can run real cold outbound end-to-end using **openlangen's own Google OAuth app (Admin Trusted)**, **ramp-up only (no shared warmup pool)**, and **compliant enrichment (LeadMagic + direct/cleared providers)** at reply rates and inbox placement competitive with Instantly/Smartlead/Origami.
- **Method:**
  1. Resolve the `treg.to` legal blocker immediately ([treg-terms.md §7](treg-terms.md)): send the 4 written questions to `treg.to` *and* in parallel contact **LeadMagic** + **Findymail** (reseller tier) directly to benchmark email coverage, bounce rates, and per-verified-email COGS on 500 real `wepair` target prospects.
  2. Ship a **thin vertical slice** (MVP 2 sending + minimal MVP 3 unibox + existing Deals board—*deferring custom objects, CSV dedupe wizard, plugins, and Kyla workspace-reshaping*) and put `wepair` live on 3 mailboxes.
  3. Test Google Workspace Admin Trusted-App setup with **3 external non-technical founders** over screen-share (zero verbal hints, docs only).
- **Pass thresholds:**
  - **Enrichment parity:** ≥ **55%** valid verified email match rate on `wepair`'s 500-prospect ICP sample with **< 3% hard bounce rate**, using only contractually permitted providers.
  - **Deliverability without shared warmup:** Over 21 days of live sending (≥ 1,000 cold emails from `wepair`), bounce rate **< 3%**, zero mailbox suspensions, and positive reply rate **≥ 1.5%** (or ≥ `wepair`'s historical baseline).
  - **OAuth onboarding:** At least **2 of 3** external founders complete Google Workspace Admin-Trust mailbox connection in **< 10 minutes** without engineering intervention.
- **Fail / Pivot triggers:**
  - If valid email match rate < 45% or bounce rate > 5% on compliant-only providers, **rethink managed enrichment** (shift to BYOK-first with pre-built templates for LeadMagic/Findymail/Apollo CSV import instead of owning processor liability).
  - If ≥ 2 of 3 founders fail Google Admin-Trust setup, prioritize **CASA AL1 verification ($675–$855, 2–4 weeks)** or guided IMAP/SMTP fallback before self-serve beta.

### Gate 2 (Weeks 6–10): Open-source & organic reachability test (Test distribution before Beta 1–8)

- **Hypothesis H2:** Publishing the open-source repo early (even at MVP 2–3 + working `docker-compose.yml` + public `wepair` cost-per-meeting benchmark) generates measurable organic developer/founder pull—proving `openlangen` can acquire users at low CAC without paid ads.
- **Method:**
  1. Pull **MVP 7 (`docker-compose.yml`)** forward right after MVP 3 so the repo is genuinely runnable in <15 minutes on a fresh machine.
  2. Open-source the repo (after secret scan & CLA setup) alongside a technical + outcome post ("How we built a <100 ms local-first outbound CRM on Zero + Postgres, and what 1,500 cold emails cost per meeting at `wepair`") on Hacker News, GitHub, X, and r/gtmengineering.
- **Pass thresholds (within 14 days of launch):**
  - **≥ 500 GitHub stars** and **≥ 25 distinct external self-host/local setups** (tracked via opt-in telemetry or GitHub issues/discussions).
  - **≥ 30 qualified hosted beta requests** matching the ICP rules (Google Workspace, email-first, B2B team or agency) with **≥ 10% requesting agency multi-workspace access**.
  - **≥ 1 external contributor PR** or plugin/integration inquiry.
- **Fail / Pivot triggers:**
  - If `< 150 stars` and `< 10 qualified beta requests`, the open-source + local-first narrative is not cutting through AI-SDR noise; test direct outbound (dogfooding `openlangen` itself to email 500 founder-led SaaS teams and 200 cold-email agencies) to verify whether direct B2B sales outperforms OSS PLG.

### Gate 3 (Weeks 10–16): Switching, willingness-to-pay & retention proof (Beta Cohort)

- **Hypothesis H3:** External design partners will actively use the **unified Plays → Unibox → Deals** loop daily, pay **$69/mo** (plus usage), and churn at least one incumbent tool (Instantly, Smartlead, Apollo, Clay, or Attio/Pipedrive).
- **Method:**
  1. Onboard **5 founder-led teams** and **3 outbound agencies** (per [plan.md](../plan.md)) onto hosted `openlangen` for 30 days on real credit cards (or committed post-trial billing).
  2. Instrument the exact behavioral metrics from [vision blueprint §20](../../vision/claude_openlangen-build-blueprint.md): time to first mailbox connected, time to first approved play, daily Unibox opens, Deals moved per week, credits spent vs. BYOK, and incumbent tools canceled.
- **Pass thresholds (at Day 30):**
  - **Activation:** ≥ **6 of 8** partners send ≥ 300 cold emails and log ≥ 5 replies in Unibox within 14 days.
  - **Unified-stack proof:** ≥ **5 of 8** partners actively track replies into **openlangen Deals** (not exporting everything back to HubSpot/Attio), and ≥ **4 of 8** cancel or downgrade at least one paid incumbent tool.
  - **Willingness to pay & retention:** ≥ **5 of 8** convert to paid $69/mo (or agency equivalent) at Day 30 with **≥ $15/mo** average credit/BYOK activity and an NPS / "very disappointed if gone" score ≥ **40%**.
- **Fail / Pivot triggers:**
  - If partners use Plays + Unibox but refuse to leave their existing CRM for Deals, **pivot the wedge** to "the fastest local-first open-source outbound engine + Unibox that syncs cleanly into Attio/HubSpot/Twenty" rather than fighting a full CRM migration battle.
  - If agencies convert and expand while founder-led teams churn after 1 month (common when solo founders stop doing outbound), **promote Agency Mode + Client Results Portal ahead of Post-MVP** and specialize around outbound agencies.

---

## Summary of primary sources cited

- **Repository primary sources:** [README.md](../../README.md), [GLOSSARY.md](../../GLOSSARY.md), [AGENTS.md](../../AGENTS.md), [plan.md](../plan.md), `packages/db/src/schema/app.ts`, `docs/adr/0001`–`0013`, [mailbox-oauth-paths.md](mailbox-oauth-paths.md), [sending-limits.md](sending-limits.md), [polar-agency-billing.md](polar-agency-billing.md), [self-host-stack.md](self-host-stack.md), [treg-terms.md](treg-terms.md), [makelead.md](makelead.md), [origami-composio-sending.md](origami-composio-sending.md), [plugin-models-linear-attio.md](plugin-models-linear-attio.md), [vision/claude_openlangen-build-blueprint.md](../../vision/claude_openlangen-build-blueprint.md).
- **Linear & Atlassian:** [linear.app](https://linear.app), [linear.app/method](https://linear.app/method), [linear.app/pricing](https://linear.app/pricing), [karrisaarinen.com](https://karrisaarinen.com), [atlassian.com/company](https://www.atlassian.com/company), [atlassian.com/software/jira/pricing](https://www.atlassian.com/software/jira/pricing), [investors.atlassian.com](https://investors.atlassian.com).
- **Competitors & OSS benchmarks:** [attio.com/pricing](https://attio.com/pricing), [attio.com/help](https://attio.com/help), [clay.com](https://www.clay.com), [github.com/twentyhq/twenty](https://github.com/twentyhq/twenty), [twenty.com](https://twenty.com), [docs.twenty.com](https://docs.twenty.com), [origami.chat](https://origami.chat/), [origami.chat/pricing](https://origami.chat/pricing), [instantly.ai/pricing](https://instantly.ai/pricing), [smartlead.ai](https://www.smartlead.ai/), [lemlist.com/pricing](https://www.lemlist.com/pricing), [hubspot.com/pricing/sales](https://www.hubspot.com/pricing/sales), [salesloft.com](https://www.salesloft.com), [folk.app/pricing](https://www.folk.app/pricing), [unifygtm.com](https://www.unifygtm.com), [amplemarket.com](https://www.amplemarket.com), [emailbison.com](https://emailbison.com), [heyreach.io/pricing](https://www.heyreach.io/pricing), [knowledge.apollo.io](https://knowledge.apollo.io/hc/en-us/articles/4409233349005-Configure-Email-Sending-Limits), [github.com/eracle/OpenOutreach](https://github.com/eracle/OpenOutreach), [github.com/Kandid-ai/AgentSDR](https://github.com/Kandid-ai/AgentSDR), [github.com/PostHog/posthog](https://github.com/PostHog/posthog), [github.com/calcom/cal.diy](https://github.com/calcom/cal.diy), [github.com/dubinc/dub](https://github.com/dubinc/dub).
