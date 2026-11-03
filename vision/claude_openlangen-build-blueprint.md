# openlangen: Build Blueprint

**Strategy, architecture, infrastructure, pricing and the full competitive map**

Consolidated October 28, 2026 · Revised October 29, October 31 and November 1, 2026 · @Alvaro · Working document

> **What this document is.** One file to build from. It merges these sources:
>
> 1. The **Strategy & Architecture Brief** (October 28, 2026), which is the project PDF. It is reproduced in full as Part I.
> 2. The **brief revisions to Sections 3, 10 and 11** (October 28, 2026). These are merged into Part I where they belong.
> 3. **New research and design work** done for this blueprint on October 28, 2026: infrastructure prices, unit economics, pricing options, compliance, buyer questions, engineering design and an inventory of about 230 competing or replaceable tools. This is Parts II and III.
> 4. **The October 29 corrections to deployment and pricing.** openlangen runs on Vercel and managed services in both editions; self-hosting means the same deployment on the customer's own accounts. The hosted plan is $50 a month plus flat per-1,000 meters, with every line priced for a gross margin above 75%. It replaces the October 28 container-based deployment; Appendix C lists what changed.
> 5. **The October 31 additions.** Plays as the main object of the product, message variants, a daily find loop, hiring and funding signals, deal documents, a results portal for agency clients, Origami as a direct competitor, and a plan to dogfood openlangen on wepair.works. Each change is marked **[Oct 31]**; "What changed on October 31" (end of Section 1) is the index.
> 6. **The November 1 review.** An outside review of this blueprint and the Kyla doc found gaps in eight areas: the first customers, lead finding, content, agency packaging, onboarding, the difference from Twenty, how the agent's suggestions are measured, and self-hosting. Later the same day: a plain-language answer to "why openlangen" (start of Section 1), an updated Origami comparison (5.5) and the ICP reach page (13.19). Each change is marked **[Nov 1]**; "What changed on November 1" (end of Section 1) is the index.
>
> **Companion document:** *Kyla: an openlangen that tailors itself* (the "Kyla doc"). It proposes how the agent customizes the app through a settings tree. It is not merged into this blueprint yet; where this blueprint relies on it, it says so.

## How to read this document

| Label | Meaning |
| --- | --- |
| **[Oct 29]** | Rewritten by the October 29 corrections to deployment and pricing. Supersedes any earlier label on the same text |
| **[Oct 31]** | Added on October 31, 2026: plays, message variants, the daily find loop, hiring and funding signals, deal documents, the client results portal, Origami, the module filter and customer zero (wepair.works). Supersedes any earlier label on the same text |
| **[Nov 1]** | Added on November 1, 2026 after an outside review: the first 100 customers, finding people by job title, the ICP interview, starter templates, LinkedIn drafts, agency workspaces, tracking Kyla's suggestions, and the setup CLI. Supersedes any earlier label on the same text |
| **[Revised]** | Replaced by the October 28 revisions to Sections 3, 10 and 11 |
| **[New]** | Added in this blueprint; not in the brief |
| **[Updated]** | Brief text kept, with a fact refreshed by October 2026 research |
| *(Judgment)* | A recommendation, not a sourced fact (same convention as the brief) |
| *(Proposal)* | A design proposal made for this blueprint; not yet decided. Track it in Section 11 |
| *(Verify)* | Figure is ambiguous, third-party only, or conflicting between sources |

- Prices and funding figures were checked in October 2026. Re-verify them before external use.
- Nothing here is legal advice. Section 16 summarizes regulators' and law firms' positions so you can brief counsel.
- Diagrams are Mermaid code blocks. They render on GitHub, GitLab, Obsidian and VS Code (with a Mermaid extension), and in most Markdown previewers that support Mermaid 10+.

## Contents

**Part I: The brief, consolidated**

1. Executive summary
2. Product scope
3. Technical architecture (3.1, 3.3 and 3.5 rewritten October 29; 3.6 new)
4. Competitive landscape
5. Head-to-head: Attio, Close, Wrangle.ai and Origami (5.5 added October 31)
6. Review of the separate AI session's findings
7. Differentiation strategy (seventh pillar and 7.2a first 100 customers added November 1)
8. Module decisions (module filter added October 31)
9. Business engine
10. Roadmap and build order (Phase 0 exit criteria revised; customer zero added October 31)
11. Open questions and next decisions (revised and extended)

**Part II: Build blueprint [New]**

12. Market opportunities and timing
13. Product and engineering design (13.12 plays, 13.13 deal documents and 13.14 client results portal added October 31; 13.15–13.18 added November 1)
14. Infrastructure and deployments (rewritten October 29; 14.9 setup CLI added November 1)
15. Pricing models and unit economics (price book and margins rewritten October 29; 15.9 compares the two mailbox-auth options)
16. Compliance, trust and legal
17. Questions businesses will ask, with answers
18. Build plan: epics and sequencing
19. Risk register
20. Metrics to instrument

**Part III: Competitive map [New]**

21. Every competitor and replaced tool

**Appendices:** A. Sources · B. Glossary · C. What changed from the brief

---

# Part I: The brief, consolidated

## 1. Executive summary

### Why openlangen, in plain words [Nov 1]

**In one line:** openlangen is the open-source sales tool that finds your customers, emails them, keeps every deal in one CRM, and shows you how much of your market you've reached and what to change next. It costs a fraction of a stack of separate tools, and it can never be taken away from you.

**What is not different.** CRMs, cold email, lead finding and AI-written emails all exist already. Origami does most of them in one tool and ships updates every two weeks (5.5). These are what buyers expect, so they win nobody over on their own:

- unlimited seats and usage-based pricing;
- contact data at cost;
- a sequencer included in the price;
- an AI that drafts emails and replies;
- a connection that lets the customer's own AI assistants use the product (MCP).

**What is different:**

| Reason | What it means for the customer | Why competitors can't easily copy it |
| --- | --- | --- |
| 1. One tool, CRM included | Find people, email them, handle replies and track deals in one place. No second bill for a CRM, and nothing to sync | Origami and Instantly feed a separate CRM. Attio and Twenty are CRMs that don't send cold email |
| 2. You own it | Open source: run it yourself, export everything, use your own keys. Nobody can reprice it, sell it or shut it down | Closed tools can't become open source. Origami's entry price has been listed at $29, $49 and $99 in 2026 alone (5.5); Persana, Koala, Trigify and Drift went away (12.2) |
| 3. Your LinkedIn account stays safe | openlangen never automates LinkedIn. You do LinkedIn by hand, and openlangen plans and tracks it | Tools built on LinkedIn automation (Origami, HeyReach, lemlist's LinkedIn steps) put the customer's account at risk (16.3) |
| 4. See how much of your market you've reached | The ICP reach page shows how many of your ideal customers you've reached across email and LinkedIn, how they're responding, and how many are left (13.19) | Origami reports per campaign; LinkedIn analytics tools report LinkedIn only. No tool combining both with the CRM was found *(not proven that none exists)* |
| 5. Changes are tested, not guessed | Kyla proposes a change, tests it against the current version, and shows the real result (13.17) | Origami stops weak campaigns automatically; tested before-and-after results weren't found in its product *(Verify)* |

**Price.** Against a stack of separate tools, openlangen is far cheaper: a 5-person team pays about $70 a month instead of about $600 for Attio, Clay and Instantly (15.3). Against Origami alone, the price is about even once the customer's own data-provider bills are counted. The saving is the CRM bill openlangen replaces.

**The weak spot.** Buyers of outbound tools mostly judge one number: meetings booked per dollar. Until wepair and the design partners publish theirs (7.2a), the pitch rests on ownership, safety and the reach page. Publishing those numbers is the first marketing task after Phase 1.

### Summary

openlangen is an open-source revenue platform that unifies CRM, an AI agent (eve), cold outbound, prospecting, integrations and newsletters in one product. It has a free self-hosted edition and a hosted edition at $50 a month plus metered usage. The long-term ambition is Odoo-like breadth for go-to-market. The research says the route there matters more than the ambition.

> **Positioning.** openlangen is the open-source revenue platform where cold outbound is native, safe and yours: one record graph for every channel, an agent that works live on your data, and usage pricing on your own keys.

### Key conclusions

- **The wedge is an open-source cold outbound engine built natively on a CRM.** No open-source project owns it. The most direct attempt has 87 GitHub stars. Meanwhile CRM (Twenty), social scheduling (Postiz), marketing automation (Mautic) and newsletters (Ghost, listmonk, Keila) each already have an established open-source leader.
- **The giants leave exactly this gap open.** Attio's own help center says its sequences should not be used for cold or high-volume outreach. Close is a per-seat, phone-first CRM with no prospect data. Wrangle.ai is recruiting-only and charges credits for contact data.
- **"Open-source Odoo for GTM" has already been tried.** Erxes pursued the all-in-one pitch for years, and its sales pipeline module was still in development in early 2026. Breadth should arrive later, through modules and an app SDK.
- **Don't fight the AI-native CRM war.** Attio ($116M raised), Lightfield ($47M Series A), Day AI, Reevo and Clarify are all funded for it. Compete on what closed, VC-backed tools structurally can't offer:
  - open source and self-hosting;
  - bring-your-own-keys (BYOK) economics;
  - native cold outbound;
  - one bill replacing four or five tools.
- **Say no to:** project management, ERP and accounting, automated LinkedIn DMs and connection requests, data providers that scrape logged-in LinkedIn, and flat "unlimited everything" pricing. **[Oct 31]** "Project management" includes client portals that show project progress.
- **[Oct 31] Plays are the front door of the product.** openlangen keeps its breadth, but a new user meets one concept first: a play (who to reach, why now, how many new people per day, which message angles to test, and how much eve does alone). The home screen shows plays, the unibox and deals; every other module stays hidden until switched on (13.12).
- **[Oct 31] Origami is the closest closed competitor (5.5).** It already offers unlimited seats, usage pricing, at-cost contact data and an included sequencer, and for a solo founder it costs the same as openlangen plus the founder's own data-provider bills, or less *(Judgment)*. openlangen's lasting edge is ownership: the CRM as the customer's own system of record, MCP access for the customer's own agents, open source, and no LinkedIn automation. **[Nov 1]** Origami has since added MCP access, bring-your-own AI keys, post drafting, automatic replies and LinkedIn-based audiences, so MCP access no longer sets openlangen apart. 5.5 has the updated comparison and the plan to win.
- **[Nov 1] The first 100 customers are founder-led B2B teams and outbound agencies (7.2a).** "Founder-led" means the founder still does the selling. It covers B2B SaaS startups and small B2B services firms such as wepair.works. Recruiting (finding candidates) stays out.
- **[Nov 1] The agent's edge is outcomes, not customization.** Twenty's AI already reshapes its CRM on request. openlangen's agent, Kyla, also watches what the outbound produces and proposes the next change, and every proposal is tracked until its result is known (pillar 7, 13.17).
- **Business model [Oct 29]:**
  - One hosted plan at **$50 a month** with unlimited seats and included usage. After that, a flat fee per 1,000 units of each meter and a flat monthly fee per module. Every line is priced for a gross margin above 75%.
  - Self-hosting is free and complete. It means running the same deployment on the customer's own Vercel, Cloud Zero, PlanetScale, Trigger.dev, Resend, SES and Composio accounts. That costs more than $50 a month before usage, which is why hosted wins.
  - Hosted-only features are shared infrastructure, not withheld code: deliverability, SES tenants, a newsletter recommendation network and, after the switch in 15.9, openlangen's own verified Google and Microsoft apps.
  - **Mailbox auth [Oct 29]:** Gmail and Outlook connect through Composio's managed OAuth at launch, so there's no Google CASA assessment. Hosted moves mailboxes to its own OAuth app with CASA at about 20 paying accounts, where that becomes cheaper (15.9).
  - License: AGPL-3.0.
- **Build order:** first the shared `can()` permission helper and the Zero token handoff; then sending mailboxes and the unibox; then sequences with deliverability guardrails; then eve and BYOK enrichment. **[Oct 31]** Then plays (13.12), which bring these parts together on the home screen.

### Stack and deployment [Oct 29]

Zero stays the sync engine, and oRPC is the API layer for everything that isn't sync. The whole product runs on Vercel plus managed services.

- **One deployment shape, two account owners.** The services are the same in both editions:
  - the app and eve deploy to Vercel;
  - sync runs on Cloud Zero;
  - data lives on PlanetScale Postgres;
  - jobs run on Trigger.dev Cloud;
  - email goes through Resend and SES;
  - integrations go through Composio.

  On hosted, these are openlangen's accounts. Self-hosters deploy the same repo with their own.
- **Nothing to operate.** Neither edition has servers or containers to run:
  - Vercel serves the app and eve on one domain;
  - eve runs on Vercel World;
  - jobs run on Trigger.dev Cloud.

  Docker stays for local development only.
- **Self-hosting is real but costs more than hosted.** It runs about $55 a month on free tiers and $120–150 for a production setup, before usage. Hosted is $50. Section 14.3 has the bill of materials.
- **Electric + TanStack DB moves from fallback to watch.** Electric joined Databricks on August 11, 2026, and Electric Cloud is winding down. The open-source code stays, but its roadmap now follows Neon and Lakebase.
- **One write path.** Business logic lives in `packages/core`. Zero server mutators and oRPC procedures both call it.

### What this blueprint adds [New]

- **Market timing (Section 12).** In 2025–26, closed suites bought or shut down the point tools many small teams relied on:
  - HubSpot agreed to buy Warmly and bought Trigify.
  - Salesforce bought Qualified.
  - Salesloft merged with Clari.
  - Zoom bought Common Room.
  - Apollo bought Pocus.
  - Persana, Koala, Proxycurl and Drift went away, and so did Clearbit's free tools.
  
  Their displaced users are a ready audience for an open, portable alternative.
- **Hosted economics (Sections 14–15) [Oct 29].**
  - The hosted platform baseline on Vercel and managed services is about **$614 a month** with Cloud Zero Professional, or **$344** on Cloud Zero Hobby.
  - Every meter and module is priced for at least 75% gross margin on its own.
  - Take a $50 customer who uses the whole included allowance. Their margin stays above 75% once there are about 155 paying accounts, or about 85 on Cloud Zero Hobby *(Judgment)*.
  - These figures assume openlangen's own mailbox OAuth. While mailboxes run on Composio, a send costs about 7× more and the blended margin sits near 66–68%. Section 15.9 has the revenue and profit for both options.
- **Self-hosting costs more than hosted (Section 14.3) [Oct 29].**
  - A self-hoster needs seven vendor accounts. That costs about $55 a month on free tiers and $120–150 in production, before usage.
  - That gap is the reason to pay $50.
- **Compliance shapes the product (Section 16).** Each rule maps to product work:
  - Germany requires prior consent for B2B cold email.
  - Italy fined Lusha €2M in July 2026, and France's CNIL fined KASPR.
  - EU AI Act Article 50 has applied since August 2, 2026, and the Commission's guidelines cover agents that manage correspondence.
  - Microsoft now requires admin consent for `Mail.Read`.
  - LinkedIn's API terms forbid using member data to enrich a CRM.
- **Vendor price moves that touch the stack (Section 14):**
  - **Amazon SES** added bundled plans on July 21, 2026, and new accounts default to Essentials at $0.16 per 1,000. À la carte is still $0.10 per 1,000.
  - **Cloud Zero** is $30 / $300 / $1,000+ BYOC a month, with no regions listed.
  - **Vercel** Hobby is for non-commercial use only, so a business that self-hosts needs Pro at $20 per seat a month **[Oct 29]**.
- **Buyer readiness (Section 17).** Sixty questions businesses ask when evaluating a CRM or outbound tool, each with openlangen's answer and where it gets built.
- **The full competitive map (Section 21).** About 230 tools (226 rows; 229 after the October 31 additions) across 19 categories, each marked Replace, Partial, Orchestrate, Integrate or Coexist.

### What changed on October 31 [Oct 31]

Use this table as the index for the October 31 changes.

| Change | In one line | Where |
| --- | --- | --- |
| Plays become the main object | A play = who to reach + why now + daily quota + sequence with variants + autonomy. The home screen shows plays, unibox and deals; other modules stay hidden until switched on | 13.12, 18.2 |
| Message variants | Each play tests up to two message angles, judged on positive replies after a minimum sample | 13.12 |
| Daily find loop | Each running play finds new people once a day, within sending capacity, and never re-finds anyone suppressed, enrolled or recently contacted | 13.12 |
| Hiring and funding signals | Move into Phase 1 as play triggers, on the customer's own provider keys | 8, 13.12 |
| Deal documents | Contracts and invoices stored on deals; eve extracts the terms and proposes deal updates; openlangen still doesn't do invoicing | 8, 13.13 |
| Client results portal | Read-only campaign results for an agency's clients. Portals that show project progress are rejected | 8, 13.14 |
| Origami | Closest closed competitor; four openlangen selling points become table stakes | 4.3, 5.5, 7.1, 15.1, 21.6 |
| Module filter | Three questions every new module must pass | 8 |
| Customer zero | wepair.works runs its outbound on openlangen from Phase 1 exit | 10 |

### What changed on November 1 [Nov 1]

An outside review found eight gaps. This table is the index for the fixes. The last three rows were added later the same day.

**Decisions made on November 1** (@Alvaro):

- The first 100 customers are founder-led B2B teams and outbound agencies.
- How far agency billing goes is decided after interviews with agencies.
- LinkedIn post and carousel drafts ship before Phase 2. Agency workspaces stay in Phase 2.

| Review point | What changed | Where |
| --- | --- | --- |
| The ICP and first 100 customers were vague | Two segments with qualifying rules, a target mix, design partners and where to find them. Recruiting stays out: a staffing agency winning clients is a founder-led services firm, not a recruiting customer | 7.2, 7.2a, 10 |
| The campaign generator was light | Already designed on October 31 (plays, 13.12). Added: finding the right person at a company by job title, an ICP interview, and a preview of each play before it runs | 13.7, 13.12, 13.15 |
| The content engine came too late | LinkedIn post and carousel drafts (no publishing) move to Phase 1, built last and outside the exit test | 8, 13.18 |
| Agency packaging wasn't designed | Agency workspaces designed: multi-workspace access settled in Phase 0; agency home, per-client caps, cloning a client setup, client roles and white-label levels in Phase 2. Rebilling is decided after agency interviews | 13.16, 11 |
| Onboarding was vague | One first-run path with a time target per step, and three starter templates at launch | 13.15 |
| The difference from Twenty was unclear | A seventh pillar: the CRM that watches its own outbound and proposes the next change | 1, 7.1 |
| Kyla's suggestions had no success measure | Every suggestion is tracked to a measured result; suggestions that change outbound run as A/B tests, never as straight switches | 13.17, 20 |
| Self-hosting had friction | `openlangen setup` provisions through vendor APIs, `openlangen doctor` explains failures, a staged install, and a reconnect flow for mailboxes | 14.9 |
| Why openlangen wasn't clear | A plain-language answer at the start of Section 1: one line, what isn't different, five reasons, price and the weak spot | 1 |
| Origami moved ahead | Updated with Origami's changes up to October 28, 2026, its price history, and a plan to win | 4.3, 5.5, 7.1, 19 |
| A new difference: ICP reach | A page showing how much of the customer's ideal market they've reached across email and LinkedIn, how it's responding, and what to change | 13.19 |

## 2. Product scope

The product is positioned as an open-source alternative to:

- **CRM:** Attio and Twenty;
- **Prospecting and outbound:** Explee, Unify and Instantly.

It adds beehiiv-style newsletters and Composio-powered connections to the tools users already have (Gmail, LinkedIn, Slack, Notion and more). Social posting (a Postiz-style module) and project management were raised as possible additions; Section 8 records the decision on each.

| Capability | Replaces | Status |
| --- | --- | --- |
| CRM (objects, records, lists, pipelines) | Attio, Twenty, Close, HubSpot CRM | Core, phase 1 |
| AI assistant / agent (eve) | Ask Attio, Close's Chloe, Explee's agent | Core, phase 1 |
| Cold email sequences + unibox | Instantly, Smartlead, Lemlist | The wedge, phase 1 |
| Plays: campaigns with message variants and a daily find loop **[Oct 31]** | Origami plays, Instantly campaigns | Core, phase 1: the main object of the product (13.12) |
| Hiring and funding signals **[Oct 31]** | Origami's hiring and funding signals, Unify | Phase 1, as play triggers on the customer's provider keys (13.12) |
| Prospect finding and enrichment | Explee, Apollo, Clay, Wrangle.ai | BYOK orchestration, phase 1–2 |
| Integrations | Zapier-style glue | Composio for the long tail |
| Newsletters / broadcasts | beehiiv, Mailchimp | Phase 2 on SES tenants |
| Content engine **[New, from the Section 11 revisions]** | Taplio, Supergrow, Typefully, AuthoredUp (LinkedIn content tools) | Phase 2: cross-channel angle learning on own email data, then LinkedIn posts via the official API. **[Nov 1]** Drafting moves to Phase 1 (next row) |
| LinkedIn post and carousel drafts **[Nov 1]** | The drafting part of Taplio, Supergrow and AuthoredUp | Phase 1, built last and outside the exit test. Kyla drafts posts and PDF carousels from the workspace's own outbound results; the user posts them by hand (13.18) |
| Starter templates and ICP interview **[Nov 1]** | Setup consultants; blank CRMs configured by hand | Phase 1: three ready-made setups and a five-question interview (13.15) |
| Agency workspaces **[Nov 1]** | GoHighLevel sub-accounts; Smartlead and Instantly agency plans | Phase 2; the multi-workspace access model is settled in Phase 0 (13.16) |
| ICP reach page **[Nov 1]** | Nothing directly. LinkedIn analytics tools (Taplio, AuthoredUp, ConnectSafely) cover LinkedIn only | Phase 1 for email and logged LinkedIn work; Phase 2 for official LinkedIn numbers and the connection list (13.19) |
| Social publishing | Buffer, Postiz | Phase 3, integrate Postiz |
| Instagram and reels trends **[New, from the Section 11 revisions]** | Trend and creator research tools | Phase 3 at earliest, through Postiz and the customer's own Apify account |
| Deal documents **[Oct 31]** | Contracts filed in Drive and copied into the CRM by hand | Phase 2: files on deals, terms extracted by eve; no invoicing (13.13) |
| Client results portal for agencies **[Oct 31]** | Weekly client reports that agencies build by hand in spreadsheets or dashboards | Phase 2, with agency workspaces (13.14) |
| Project management | Linear, Jira, Asana | Out of scope. **[Oct 31]** This includes client portals that show project progress |

### Module map by phase [New]

```mermaid
mindmap
  root((openlangen))
    Phase 0 Foundations
      Drizzle schema + Better Auth
      can permission helper
      Zero JWT handoff
      oRPC + packages/core write path
      Vercel deploy + setup CLI
    Phase 1 The wedge
      CRM objects, lists, pipelines
      Sending mailboxes, own OAuth
      Unibox
      Sequences + deliverability guardrails
      eve agent + MCP server
      BYOK enrichment waterfall
      pgvector natural-language search
      Plays with message variants
      Daily find loop
      Hiring and funding signals
      Starter templates + ICP interview
      Kyla suggestion tracking
      LinkedIn post drafts
      ICP reach page
    Phase 2 Owned audience
      Newsletters on SES tenants
      Journeys on the sequence engine
      Forms and landing pages
      Post-sale pipelines
      Content engine, email angles first
      Hosted billing meters
      Deal documents
      Agency client results portal
      Agency workspaces
    Phase 3 Reach and ecosystem
      Postiz social publishing
      Official LinkedIn posting
      BYO telephony
      App SDK + templates
      Instagram trends via Apify, at earliest
    Never
      Project management
      ERP and accounting
      LinkedIn DM automation
      Own contact database
      Project-progress client portals
```

## 3. Technical architecture

The chosen stack fits together without hacks. It is close to Rocicorp's own reference app, ztunes (Zero, TanStack, Drizzle, PlanetScale Postgres and Better Auth). The difference is that openlangen runs on Vercel with Cloud Zero instead of Fly.io **[Oct 29]**. Expect glue code at six seams and one real compromise: no server-side rendering for the app itself.

### 3.1 Final stack [Revised; Oct 29]

On October 29, Vercel and managed services became the deployment for both editions. The Sync, Jobs, Agent and Hosting rows reflect that. In every row, hosted uses openlangen's accounts and self-hosted uses the customer's (3.5).

| Layer | Choice | Change | Fit and notes |
| --- | --- | --- | --- |
| App | TanStack Start on Vercel | Clarified | SPA mode for the app (Zero doesn't support SSR); SSR for marketing and public pages. |
| API | oRPC on TanStack Start route handlers | **New** | Public API, MCP tools, eve's tools and webhooks. Every procedure calls `can()` and writes through `packages/core`. |
| Auth | Better Auth (organizations, access control) | Unchanged | JWT handoff to Zero; one shared `can()` helper for permissions. |
| Data | Drizzle on PlanetScale Postgres | Clarified | One Drizzle schema is the source of truth. PlanetScale is the documented path for both editions. Zero needs only Postgres 15+ with logical replication, so an always-on Neon or RDS database would also work. |
| Sync | Zero 1.8 on Cloud Zero | **Oct 29** | zero-cache needs a long-running process with disk, so it can't run on Vercel. Hosted uses openlangen's Cloud Zero; self-hosters use their own (Hobby, $30/mo). Schema generated by drizzle-zero; Drizzle adapter inside mutators. Server mutators call the same `packages/core` functions as oRPC. |
| Jobs | Trigger.dev Cloud | **Oct 29** | Hosted uses openlangen's account; self-hosters use their own (free tier, or Hobby at $10/mo). Never self-hosted. Pooled DB connection; explicit actor `{userId, orgId}` in every payload. |
| Agent | eve on Vercel (Vercel World) | **Oct 29** | Deployed with the app on the same domain, so the Better Auth session reaches it. Direct provider SDKs for BYOK; skip Vercel Connect and AI Gateway. Agent writes appear live in the UI via Zero. |
| Integrations | Composio: the long tail, plus sending mailboxes at launch | **Oct 29** | Mailboxes connect through Composio's managed Google and Microsoft OAuth at launch, so there is no CASA. Hosted moves mailboxes to its own verified OAuth app once that is cheaper (15.9). Self-hosters bring their own Composio account. |
| Email | Resend / SES tenants / customers' mailboxes | Unchanged | Transactional / newsletters / cold outreach. Self-hosters bring their own Resend (or SMTP) and SES. |
| Search | pgvector on PlanetScale Postgres | Unchanged | Natural-language search over prospects and records. |
| Hosting | Vercel + managed services, both editions | **Oct 29** | Hosted and self-hosted run the same repo on the same services; only the account owner differs. No servers or containers to operate. Docker is for local development only. |

#### System architecture [Oct 29]

Every box is a managed service. On hosted they are openlangen's accounts; on self-hosted, the customer's.

```mermaid
flowchart LR
  subgraph Clients
    B["Browser SPA<br/>TanStack Start + Zero client"]
    EXT["External agents<br/>Claude, ChatGPT, scripts"]
  end

  subgraph Vercel["Vercel project, one domain"]
    WEB["web: TanStack Start<br/>SSR marketing + SPA shell<br/>oRPC API, MCP server<br/>Zero query/mutate endpoints"]
    EVE["eve: agent runtime<br/>Vercel World"]
  end

  CORE[["packages/core<br/>business logic + can()"]]

  ZC["Cloud Zero<br/>zero-cache"]

  subgraph Data
    PG[("PlanetScale Postgres<br/>logical replication, pgvector")]
  end

  subgraph Jobs
    TD["Trigger.dev Cloud<br/>sequences, journeys,<br/>scheduled searches"]
  end

  subgraph Outbound["Sending rails"]
    MB["Customers' Gmail / Outlook<br/>own OAuth app"]
    SES["Amazon SES tenants<br/>newsletters"]
    RS["Resend<br/>transactional"]
  end

  subgraph Providers["BYOK and integrations"]
    LLM["LLM providers<br/>Anthropic, OpenAI, Google"]
    DATA["Data providers<br/>enrichment waterfall"]
    CMP["Composio<br/>long-tail apps"]
  end

  B -->|"/ and /api/*"| WEB
  B -->|"/eve/*"| EVE
  B <-->|"WebSocket + JWT"| ZC
  EXT -->|MCP| WEB
  ZC -->|"query/mutate endpoints"| WEB
  ZC <-->|"replication slot<br/>direct connection"| PG
  WEB --> CORE
  EVE -->|tool calls via MCP / oRPC| WEB
  TD --> CORE
  CORE -->|pooled connection| PG
  TD --> MB
  TD --> SES
  WEB --> RS
  EVE --> LLM
  TD --> DATA
  WEB --> CMP
```

### 3.2 Postgres hosting: PlanetScale

- **Zero requires Postgres 15+ with logical replication.** That rules out Turso-style databases.
- **Neon works but can't scale to zero under Zero.** zero-cache holds a replication connection open, so the database never sleeps. An always-on 1 CU on the Launch plan ($0.106 per CU-hour) is about $77 a month.
- **Supabase is risky.** Zero doesn't support its HA automatic failover, because the replication-slot failover configuration isn't exposed. A promotion would orphan the slot and force a full resync.
- **PlanetScale Postgres is the pick.** PS-5 single node $5, PS-10 single node $10, PS-10 three-node HA $30, Metal (local NVMe) from $50 a month. Zero 1.6 fixed the replication-slot loss that earlier versions hit after a PlanetScale failover.
  - **[Updated]** Those prices are us-east-1 (arm64). In eu-central-1 (Frankfurt), PS-5 is $5 single / $15 HA, PS-10 is $14 single / $41 HA on arm ($16 / $47 on x86), and Metal M-10 starts at $60 (arm).
- **Ramp:** $10 single node for staging, $30 HA for production, Metal once load justifies it. For EU, budget $14 and $41 instead. Local development: Postgres in Docker, as in Rocicorp's zero-music sample.
- **pgvector:** PlanetScale Postgres supports pgvector (and pgvectorscale), so embeddings can sit next to relational data for natural-language search.

**Connection rules for day one**

- zero-cache connects with PlanetScale's default role, because user-defined roles can't create replication slots.
- PlanetScale defaults `max_connections` to 25, which Zero's pools can exhaust.
  - Use a direct connection only for `ZERO_UPSTREAM_DB`.
  - Use pooled URLs for the other Zero databases, the API, Trigger.dev tasks and eve's tools.
  - **[Oct 29]** Vercel functions scale out, so each instance uses the pooled URL with a pool of 1–2 connections. Only Cloud Zero gets a direct connection. Section 14.4 has the connection budget.

### 3.3 The six integration seams

| Seam | Fit | What to build |
| --- | --- | --- |
| 1. Drizzle ↔ Zero ↔ Better Auth schema | Clean | <ul><li>Better Auth's CLI generates auth tables into the Drizzle schema.</li><li>drizzle-kit migrates.</li><li>drizzle-zero generates the Zero schema from a subset of tables and columns. Exclude OAuth tokens, secrets and billing data from Zero.</li><li>Schema-change deploy order: add the column, wait for replication, deploy the API, then the client; removals in reverse. Enforce in CI.</li></ul> |
| 2. TanStack Start ↔ Zero | Clean, one compromise | <ul><li>The mutate endpoint is a TanStack Start route handler; zero-cache replicates writes to other clients instantly.</li><li>Run the app as an SPA, because SSR, even of just the shell, slows startup.</li><li>Keep marketing pages server-rendered.</li></ul> |
| 3. Better Auth ↔ Zero | ~50 lines of glue | <ul><li>**Option A, cookie forwarding:** zero-cache on your own subdomain, with Better Auth `crossSubDomainCookies`.</li><li>**Option B, JWT (simpler with Cloud Zero):**<ul><li>Use the Better Auth JWT plugin.</li><li>Pass the token to Zero's `auth` parameter; it is forwarded as a Bearer header.</li><li>Return 401/403 when it has expired, so the client enters needs-auth, then refresh and reconnect.</li><li>Trade-off: the token is visible to client JavaScript, so keep it short-lived and enforce a strict CSP.</li></ul></li><li>**[Oct 29]** Both editions use Cloud Zero on its own domain, so Option B (JWT) is the design for hosted and self-hosted alike.</li></ul> |
| 4. Access control everywhere | The real design work | <ul><li>Better Auth checks assume a browser request. Trigger.dev tasks, eve's tool calls and Zero's optimistic mutators have none.</li><li>Write one `can(actor, permission)` in `packages/core`. It reads membership and role from Postgres and evaluates the same Better Auth access-control statements.</li><li>Server mutators, **oRPC procedures [Revised]**, MCP tools and tasks all call it. Tasks receive `{userId, orgId}` and re-check.</li><li>Sync each member's permission set to the client via Zero for instant UI gating; the server stays the authority.</li></ul> |
| 5. eve ↔ everything | Clean | <ul><li>A custom authenticator calls Better Auth `getSession` with the request headers.</li><li>The session works because eve is deployed on Vercel under the app's domain **[Oct 29]**.</li><li>**[Revised]** Tools call your MCP server and oRPC procedures. These run capabilities that write through `packages/core` (the brief said "write through Drizzle").</li><li>Zero pushes the agent's rows to the user's screen with no extra code.</li><li>Skip Vercel Connect.</li></ul> |
| 6. Composio and mailbox OAuth | **Decided Oct 29** | <ul><li>Better Auth handles sign-in only (basic scopes).</li><li>Sending mailboxes are workspace assets behind one `mailAuth` interface with two implementations: Composio connected accounts (managed OAuth) and native Gmail / Microsoft Graph OAuth. Section 15.9 compares them as business options.</li><li>**Launch: Composio.** Users consent to Composio's verified app, so Google verification and CASA are Composio's job. The costs:<ul><li>$0.0003 per send (one tool call);</li><li>$0.003 per inbound trigger event;</li><li>full-mailbox scope (`mail.google.com/`), with no send-only option;</li><li>a consent screen that says Composio;</li><li>Google API quota shared across all Composio customers;</li><li>new-mail triggers in about 40–75 seconds.</li></ul></li><li>**From about 20 paying accounts: native OAuth on hosted.** openlangen's own app, in a separate Google Cloud project so verification and the annual CASA assessment never block sign-in. It cuts the cost of 1,000 sends from about $1.05 to $0.15. Every mailbox re-authorizes once, so build a guided reconnect flow.</li><li>Self-hosters keep Composio by default, or register their own app (Google's Internal type is exempt from verification).</li><li>Use Composio for the long tail (Slack alerts, CRM imports, Notion, Sheets) in every case. Map its user ID to the Better Auth organization ID, and give eve per-user access as an MCP connection.</li><li>**[Updated]** With native OAuth: `gmail.send` alone is a *sensitive* scope (verification, no security assessment). Reading replies needs a *restricted* scope (`gmail.readonly` or `gmail.modify`), so the unibox triggers CASA.</li><li>**[Updated]** On Microsoft 365, the default consent policy now leaves `Mail.Read` and `Mail.ReadWrite` out of end-user consent, so a tenant admin must approve reply reading. That applies to Composio's app as well as ours (Section 16.3).</li></ul> |

> **Keep one job system.** The separate AI session proposed BullMQ/Redis workers for background agents and sequence steps. Trigger.dev already covers scheduled and long-running work in this stack, and adding BullMQ would mean operating two queues. Run sequences, scheduled agent searches and journeys on Trigger.dev.
>
> **[Oct 29]** Self-hosters run jobs on their own Trigger.dev Cloud account. There is no self-hosted Trigger.dev and no second jobs implementation.

### 3.4 Email architecture: three channels, three providers

| Channel | Provider | Why |
| --- | --- | --- |
| Transactional (invites, magic links, notifications) | Resend | Strong developer experience; Better Auth's email hooks plug straight in. |
| Cold outreach | Customers' own Gmail and Outlook mailboxes | Resend and mainstream providers prohibit unsolicited mail, including cold outreach, purchased lists and scraped contacts. |
| Customers' newsletters | Amazon SES with tenants | <ul><li>Reputation and suppression are tracked per tenant, so one bad customer can't take down the platform.</li><li>Tenants cost $0.005 per tenant per month plus $0.005 per 1,000 tenant-tagged emails.</li><li>By contrast, on a shared Resend account, complaint rates above 0.08% or bounces above 4% can suspend the whole account.</li></ul> |

```mermaid
flowchart TB
  subgraph Triggers
    U["User or eve action"]
    SEQ["Sequence / journey step<br/>(Trigger.dev)"]
    SYS["System event<br/>(invite, magic link, alert)"]
  end

  SUP{"Suppression + consent check<br/>shared across all channels"}

  U --> SUP
  SEQ --> SUP
  SYS --> RS

  SUP -->|"1:1 cold or warm email"| MB["Customer's own mailbox<br/>Gmail API / Microsoft Graph"]
  SUP -->|"opt-in broadcast"| SES["Amazon SES<br/>per-workspace tenant"]
  RS["Resend<br/>platform transactional"]

  MB --> R1["Replies → unibox → deal record"]
  SES --> R2["Bounces / complaints → SNS → suppression"]
  MB --> R3["Bounces / complaints → mailbox health breaker"]
```

**Deliverability rules now enforced**

- **Gmail** moved its bulk-sender requirements from warnings to enforcement in November 2025, and non-compliant mail now gets permanent SMTP rejections. The bulk threshold is about 5,000 messages a day to personal Gmail accounts.
- **Microsoft** has enforced similar requirements since May 5, 2025 for domains sending 5,000+ messages a day to Outlook.com, Hotmail, Live and MSN addresses.
- **Baseline for every sending mailbox:** SPF, DKIM and DMARC passing and aligned; spam complaints under 0.3%; one-click unsubscribe. Treat these as mandatory product checks at any volume, not as advice.

**[Updated] New details that change product defaults**

- **Gmail's bulk status is counted per primary domain, across all of a customer's mailboxes, and is permanent once reached.** Once a customer's domain crosses about 5,000 a day to personal Gmail, every message from that domain must meet the bulk rules: SPF *and* DKIM, DMARC, alignment, and one-click unsubscribe for marketing mail.
- **Gmail's targets:** keep the spam rate **below 0.10%** and never reach 0.30%. Honour unsubscribes **within 48 hours**. Yahoo also asks for 2 days.
- **Per-mailbox sending limits:**
  - **Google Workspace:** 2,000 messages a day per user (rolling 24 hours), 1,500 for mail merge, 500 for trial accounts.
  - **Exchange Online:** 10,000 recipients a day and 30 messages a minute. Microsoft says Exchange Online "isn't suited" to bulk mail.
  
  Cold-sending defaults should sit far below these (Section 13.5).
- **Microsoft's planned per-mailbox limit of 2,000 external recipients a day was cancelled on January 6, 2026** *(Verify: seen on a third-party mirror of Microsoft's message center)*.
- **SES pricing changed on July 21, 2026.** New accounts default to the Essentials plan at $0.16 per 1,000; à la carte stays at $0.10 per 1,000. Section 15.4 lists both, and the margin model in 15.5 uses à la carte.

### 3.5 Deployment model: one shape, two account owners [Oct 29]

This replaces the October 28 "deployment portability" section. That section made a Docker Compose stack the canonical deployment and required it to run with no vendor accounts. The premise produced a reverse proxy, eve's Postgres World and a self-hosted Trigger.dev. openlangen needs none of them.

**The rule.** openlangen runs on Vercel and managed services. The hosted edition and a self-hosted install use the same repo, the same services and the same code paths. The only difference is whose accounts they are. If something works only with openlangen's accounts, it is a bug.

| Service | Role | Hosted | Self-hosted |
| --- | --- | --- | --- |
| Vercel | App (TanStack Start), oRPC, MCP, Zero endpoints, webhooks; eve on Vercel World | openlangen's team | Customer's Pro team (Hobby is for non-commercial use only) |
| Cloud Zero | zero-cache (sync) | openlangen's | Customer's (Hobby, $30/mo) |
| PlanetScale Postgres | System of record, pgvector | openlangen's | Customer's |
| Trigger.dev Cloud | Sequences, journeys, syncs, scheduled searches | openlangen's | Customer's (free tier, or Hobby at $10/mo) |
| Resend | Transactional email | openlangen's | Customer's (or any SMTP) |
| Amazon SES | Newsletters (phase 2) | openlangen's, one tenant per workspace | Customer's account |
| Composio | Long-tail integrations | openlangen's | Customer's |
| Mailbox OAuth (Gmail, Outlook) | Sending mailboxes, unibox | Composio managed auth at launch; openlangen's own verified apps from about 20 paying accounts (15.9) | Composio managed auth on the customer's Composio account, or the customer's own app (Google's Internal type is exempt from verification) |
| LLM and data providers | eve, enrichment | BYOK, or managed AI on the meter | BYOK |

**What this removes:**

- **The reverse proxy.** Vercel serves the app and eve on one domain, so the Better Auth cookie reaches eve. Cloud Zero gets a JWT (seam 3, Option B).
- **eve's Postgres World.** eve runs on Vercel World. None of these apply any more:
  - the pinned Workflow 5 betas;
  - the long-lived Workflow worker;
  - the per-session Docker sandboxes from Vercel's off-Vercel reference.
- **Self-hosted Trigger.dev.** The 7 vCPU / 14 GB footprint goes with it, and so does the proposed Postgres jobs adapter.
- **Server and container hosting.** No Fly.io, Railway, Render, Hetzner, Coolify or Kamal paths.

**What a self-hoster does** *(Proposal; built in Phase 0)*:

1. Click **Deploy to Vercel** on the README.
2. Run `npx openlangen setup`. The CLI:
   - lists the accounts to create;
   - checks each key (PlanetScale connection, Cloud Zero, Trigger.dev, Resend);
   - writes the Vercel environment variables;
   - runs the migrations and deploys the Trigger.dev tasks.
3. Connect mailboxes through Composio (the default). Or register your own Google or Microsoft OAuth app with the redirect URIs the CLI prints.

Upgrades follow the schema deploy order in 3.3: migrate, wait for replication, deploy the API, then the client. `openlangen upgrade` runs those steps in order.

**Local development** keeps Docker. Postgres and zero-cache run in Docker Compose, as in Rocicorp's zero-music sample, and `trigger dev` runs the jobs. That compose file is a development tool, not a deployment.

**Accepted trade-off.** "Self-hosted" means your code in your own vendor accounts, not your own servers.

- Buyers who need on-premises or air-gapped installs are out of scope (7.2).
- EU data residency depends on every vendor offering an EU region. Section 11 tracks this.

```mermaid
flowchart LR
  REPO["openlangen repo<br/>AGPL-3.0"] --> H["Hosted: $50/mo<br/>openlangen's accounts"]
  REPO --> S["Self-hosted: free<br/>customer's accounts,<br/>~$55-150/mo in vendor bills"]
  H --> SVC["Same services:<br/>Vercel, Cloud Zero, PlanetScale,<br/>Trigger.dev, Resend, SES, Composio"]
  S --> SVC
```

### 3.6 Sync engine decision record [Revised; numbered 3.8 in the revisions doc]

**Decision: keep Zero.** Electric + TanStack DB is cleaner on writes and auth. But it is weaker on relational data, schema changes and failover, and its company changed hands in August 2026.

| Dimension | Zero | Electric + TanStack DB |
| --- | --- | --- |
| Maturity | Stable since 1.0 (June 2026); 1.8.0 current | Electric core stable since 1.0 (March 2025); TanStack DB still beta (0.6) |
| Hosted option | Cloud Zero, run by Rocicorp. **[Updated]** Hobby $30/mo, Professional $300/mo, BYOC $1,000/mo + AWS; regions not listed; "now onboarding" | Electric Cloud is [winding down](https://electric.ax/blog/2026/08/11/electric-joining-databricks.md); self-host or another provider |
| Relational data | Relationships synced through one ZQL query | [Single-table shapes](https://electric.ax/docs/sync/guides/shapes); related rows need more shapes or denormalized parent IDs |
| Write path | Custom mutators: optimistic on client, authoritative on server | Your own API (oRPC) plus a txid handshake; the txid must be read inside the write's transaction |
| Auth | JWT to zero-cache; server query and mutate endpoints | Plain HTTP proxy that calls `can()` and pins the shape filter server-side |
| Schema changes | Ordered deploy (add column, replicate, API, client) | Any column change invalidates every shape on that table, so clients fully re-sync |
| Filter limits | ZQL | No JSONB, full-text or geometric operators; enums only when cast to text |
| Write throughput | Not benchmarked here | About 5,000 row changes per second with optimized filters; falls with shape count otherwise |
| PlanetScale failover | Handled since Zero 1.6 | A recreated replication slot purges every shape; no PlanetScale-specific handling found |
| Client portability | ZQL works only with Zero | TanStack DB has adapters for Electric, PowerSync, TanStack Query and others |
| Ops footprint | zero-cache with SQLite replica; replication manager plus sync workers at scale | One container with persistent disk |

**Revisit if:**

- Zero's relationship sync or failover handling disappoints in Phase 0 testing; or
- Electric's open-source roadmap stays active outside Neon through mid-2027.

Either way, keeping writes in `packages/core` limits a switch to rewriting the client layer.

## 4. Competitive landscape

Section 21 has the full inventory of about 230 tools. This section keeps the brief's analysis of the ones that shape strategy.

### 4.1 Open-source all-in-ones: the cautionary tales

| Project | Scope | License and traction | Lesson for openlangen |
| --- | --- | --- | --- |
| Erxes | "Experience OS": shared inbox, CRM, sales pipelines and project management on a plugin core | AGPL community edition; ~3.7K stars; directories label it source-available, not fully open source | Closest to our pitch. Years in, its sales pipeline module was still in development in early 2026. Breadth without a wedge. |
| Huly | Issues, docs, chat, video, planner (a Linear/Jira/Slack/Notion alternative); the platform also hosts CRM, HRM and ATS apps | EPL-2.0; ~24.5K stars; flat $19.99 and $99.99 a month, unlimited users. **[Updated]** The pricing page now lists $0 / $19.99 / $99.99 / $399.99 tiers that differ by storage. The repo README reportedly mentions a hosted-service shutdown *(Verify)* | Flat unlimited-user pricing is a strong hook. Its open-core line: Gmail and Telegram integrations ship as images built from private repos. |
| Odoo | Full ERP suite including CRM, marketing and project | Community LGPLv3; Enterprise ~$24.90 promo / ~$31.10 renewal per user per month (US Standard), all apps at one price | Breadth came over ~20 years through modules, partners and an app store, not at launch. |

### 4.2 Focused open-source leaders: integrate or coexist

| Category | Leader | Status in 2026 |
| --- | --- | --- |
| CRM | Twenty | AGPL-3.0; ~52–55K stars (**[Updated]** about 58.5K in October 2026). Twenty 2.0 (around April 2026) adds an app SDK to extend without forking. MCP is built into every Cloud workspace. **[Updated]** Cloud is $9 / $39 per user *(Verify billing basis)*. |
| Social scheduling | Postiz | AGPL-3.0; ~32.6K stars, ~6M downloads. Sells a multi-tenant, headless API for SaaS companies. |
| Marketing automation | Mautic | GPL-3.0; Mautic 7 reached general availability January 20, 2026; PHP; ~10K stars. |
| Newsletters | Ghost (MIT), listmonk (AGPL), Keila (AGPL) | Mature. beehiiv's moat is monetization (ad network, recommendation network), not the editor. |
| Project management | Huly, Plane | Serves a different buyer than GTM. |
| Usage billing | Lago | Open source, event-based metering; free when self-hosted. |
| Cold email / sequencer | Nobody | GitHub's instantly-alternative topic lists one repo; OutreachStudio has 87 stars. **This is the gap.** **[Updated]** The closest open-source peers found in October 2026 are QRev (an AGPL AI-agent sales platform) and GTM Skills (an MIT prompt library plus MCP server). Neither is a multi-mailbox sequencer. |

### 4.3 Commercial competitors

| Company | What it is | Pricing / funding (2026) | Weak spot for us |
| --- | --- | --- | --- |
| Attio | AI-native CRM with a flexible data model; Ask Attio, MCP server, agent Workflows | Plus $35 / Pro $79 per seat, annual (July 2026 repricing); $116M raised; 30K+ customers | Sequences officially not for cold or high volume; per-seat |
| Close | Phone-first sales CRM; Chloe AI agent | Solo $9, Essentials $35, Growth $99, Scale $139 per seat, annual ($19/$49/$109/$149 monthly); calling and SMS metered | Per-seat; no prospect data; its moat is calling |
| Wrangle.ai | AI recruiting: natural-language sourcing, outreach, scheduling | Capterra lists from $199 per user; contact info, API and MCP usage consume credits | Recruiting-only silo; credit-gated data |
| Lightfield | AI-native CRM (pivoted from Tome) | $47M Series A led by a16z, September 2026. **[Updated]** Free; Startup $36; Pro $99 per user | Closed, VC-funded AI CRM fight |
| Day AI | AI-native CRM from ex-HubSpot executives | $20M Series A led by Sequoia, February 2026 | Same |
| Reevo, Clarify | AI-native CRMs | Reevo $80M (Nov 2025); Clarify ~$22M total. **[Updated]** Clarify acquired Seam AI (July 2026, third-party report) | Same |
| Monaco **[New]** | CRM plus prospect database, AI outreach agents and human sales experts | Came out of stealth February 2026 with $35M (Founders Fund); flat fee, undisclosed | Closed; bundles proprietary data |
| Rox **[New]** | Revenue-agent platform on top of the CRM or warehouse | $1.2B valuation (March 2026); absorbed Persana (March 2026) | Closed; enterprise-leaning |
| Unify | Signal-based "warm outbound" | $40M Series B (Battery). One review lists Growth at $700/mo annual; others report more. **[Updated]** It launched self-serve in June 2026: Free, Base $20/seat, Pro $60/seat | Expensive; mid-market only. **[Updated]** Self-serve lowers the entry price, but it is still seat-based and signal-first, not a CRM |
| Explee | AI prospecting plus an autonomous outreach agent | ~$0.03 per email; semantic search over ~100M websites | Proprietary data; limited control once the agent runs |
| Clay | Enrichment and workflow orchestration | Launch $185, Growth $495 a month. Since March 2026 it has been split into Data Credits and Actions; BYO keys on all plans; unlimited seats. **[Updated]** The pricing page also shows $167 / $446 headline figures (likely annual billing) *(Verify)* | Complex; not a CRM or a sender |
| Origami **[Oct 31]** | Website-to-campaign prospecting and outreach: proposes "plays", finds and verifies contacts, writes and sends | Starter $99, Pro $199, Max $399 a month, with $165 / $330 / $660 of usage included; unlimited team members; contact data at cost; Y Combinator; claims 2,000+ businesses | Closed. Not a CRM: it syncs into Salesforce, HubSpot or Attio. Includes automated LinkedIn senders, which openlangen refuses (7.3). Full comparison in 5.5. **[Nov 1]** Now also offers MCP access, bring-your-own AI keys, post drafting, automatic replies, meeting tracking and LinkedIn-based audiences |

> **Takeaway.** The AI-native CRM category is crowded with VC money. Don't compete on "AI CRM." Compete on what closed tools structurally can't offer: open source, self-hosting, BYOK economics, native cold outbound, and one bill for the whole stack.
>
> **[Oct 31]** Origami (5.5) already offers unlimited seats, usage pricing, at-cost contact data and an included sequencer. Treat those four as table stakes, not differentiators. What stays structural: open source and self-hosting, the CRM as the customer's own system of record, MCP access for the customer's own agents, and no LinkedIn automation.
>
> **[Nov 1]** MCP access is now table stakes too: Origami added it in October 2026. See 5.5 and "Why openlangen" at the start of Section 1.

### 4.4 Positioning map [New]

*(Judgment: placement is qualitative, based on Sections 4 and 21.)*

```mermaid
quadrantChart
  title Where the gap is
  x-axis Closed SaaS --> Open source and self-hostable
  y-axis CRM-first --> Outbound-first
  quadrant-1 The gap - open and outbound
  quadrant-2 Closed outbound tools
  quadrant-3 Closed CRMs
  quadrant-4 Open CRMs and suites
  Attio: [0.10, 0.25]
  HubSpot: [0.06, 0.38]
  Close: [0.20, 0.40]
  Pipedrive: [0.18, 0.20]
  Instantly: [0.16, 0.92]
  Smartlead: [0.22, 0.86]
  lemlist: [0.28, 0.80]
  Apollo: [0.09, 0.70]
  Clay: [0.30, 0.62]
  Twenty: [0.86, 0.14]
  Odoo: [0.68, 0.22]
  Erxes: [0.74, 0.32]
  Frappe CRM: [0.90, 0.10]
  Mautic: [0.92, 0.45]
  QRev: [0.90, 0.68]
  Origami: [0.07, 0.95]
  openlangen: [0.84, 0.84]
```

## 5. Head-to-head: Attio, Close, Wrangle.ai and Origami

### 5.1 Attio

**What they do well.**

- Flexible objects and records, AI attributes and a research agent.
- AI and agent features shipped through 2026:
  - Ask Attio (February 2026);
  - an MCP server (February 19, 2026);
  - Workflows rebuilt around agents (June 9, 2026);
  - the Inconvo acquisition, for natural-language analytics.
- A strong brand with startups.

**Where they stop.**

- Attio's help center lists cold or high-volume sales outreach as a use case its sequences should not be used for.
- Sequences are on Pro and Enterprise and send through connected mailboxes. There are no dedicated cold-sending domains, no ramping and no deliverability monitoring.
- Cold teams bolt on Outreach, Lemlist or Instantly through apps and webhooks.

**How we win.**

- Make cold outbound a first-class, safe workflow inside the CRM:
  - dedicated sending mailboxes and domains as workspace assets;
  - ramp schedules and health circuit breakers;
  - replies that land on the same record as the deal.
- The pitch writes itself: Attio tells you not to run cold outreach in Attio; openlangen is built for it.
- Match Attio's data model at "good enough" rather than racing its polish.

### 5.2 Close

**What they do well.** Built-in calling and SMS, power and predictive dialers, a fast and simple UI, and the Chloe AI agent with pooled AI credits per seat.

**Where they stop.**

- Per-seat pricing, with the power dialer and automation arriving at Growth ($99 per seat, annual).
- Telephony billed by usage on top.
- No prospect data, so teams also pay for Apollo, Clay or similar.

**How we win.** *(Judgment)*

- **Phase 1:** don't fight the dialer; it is Close's moat. Win email-first, price-sensitive teams with unlimited seats and native prospecting.
- **Phase 3:** add calling and SMS through the customer's own Twilio, Telnyx or Plivo account (BYO telephony), with:
  - call tasks inside sequences;
  - transcription through the customer's own LLM key.

### 5.3 Wrangle.ai

**What they do well.** Natural-language role briefs instead of boolean filters, sourcing through outreach to scheduling in one flow, and a Slack-centric team workflow.

**Where they stop.** Recruiting only. Capterra lists a starting price of $199 per user, and contact information, API sourcing and MCP usage consume credits. **[Updated]** A third-party review lists Starter at $159 per seat billed annually, or $199 monthly.

**How we win.** *(Judgment)*

- Match brief-style search for any entity type (customers, investors, partners, candidates) using pgvector plus LLM evaluation of each match.
- Ship a "Talent" template to prove schema flexibility, but don't make recruiting a launch market. Candidate data is mostly LinkedIn data, the most legally exposed source (see Proxycurl in Section 6).

### 5.4 Price illustration: a 5-person team (list prices, annual billing)

| Stack | Monthly cost | Notes |
| --- | --- | --- |
| Attio Pro (5 × $79) | $395 | Warm sequences only; cold needs another tool |
| Close Growth (5 × $99) | $495 | Plus telephony usage; no prospect data |
| Wrangle.ai (5 × $199, starting price) | $995 | Plus credits; recruiting only |
| Clay Launch | $185 | Unlimited seats; enrichment only |
| Attio Pro + Clay Launch | $580 | Still needs a cold-email sequencer and inboxes |
| **[New]** Attio Pro + Clay Launch + Instantly Growth ($47, monthly) | $627 | The realistic "full" closed stack for founder-led cold outbound |
| openlangen hosted **[Oct 29]** | $70 | $50 plan + newsletters module; unlimited seats and mailboxes; BYOK AI (Section 15.3, *Judgment*) |

### 5.5 Origami [Oct 31]

Origami (origami.chat, a Y Combinator company) is the closest closed competitor found so far. It wasn't in the October 28 inventory. The facts below come from its homepage and pricing page, opened October 31, 2026 (Appendix A.6).

**What it does.**

- The user enters a website. Origami infers the ideal customer and proposes **plays**. A play is a group of people with a reason to hear from you now, plus the outreach that goes with it.
- It finds people, verifies their emails and phone numbers, writes one message per person and sends it. Approval before sending is optional.
- Advertised signal sources: website visitors, people asking for what you sell, your network, plain-language market searches, and buying signals such as hiring, funding, office moves and job changes.
- It sends from the customer's mailbox or from inboxes Origami sets up.
- It syncs to Salesforce, HubSpot or Attio. It isn't a CRM itself.
- It advertises about 10 minutes from entering a website to live campaigns, and claims 2,000+ businesses as users.

**Pricing.**

| Plan | Price | Usage included | Senders included | Other |
| --- | --- | --- | --- | --- |
| Starter | $99/month | $165 | 5 email + 3 LinkedIn | 3 projects; Lite model |
| Pro | $199/month | $330 | 20 email + 3 LinkedIn | 10 projects; Max model; content mode |
| Max | $399/month | $660 | 50 email + 10 LinkedIn | Unlimited projects; Max model; dedicated Slack channel |
| Enterprise | Custom | — | — | SSO and SCIM, custom SLA |

- Every paid plan includes unlimited team members, an unlimited sequencer (email and social cadences of up to 10 steps) and free CSV export.
- Usage pays for results: new leads, verified contacts and enrichments. Talking to the agent is free.
- Contact data is passed through at cost, with no markup and no charge when nothing is found: about $0.066 per verified email and $0.33 per verified phone.
- Extra senders cost $2 a month (email) or $10 a month (LinkedIn). Done-for-you inboxes cost $3.20–4 each a month, depending on the plan.
- "Projects" keep lists and campaigns separate by client or by motion.

**[Nov 1] What Origami added by October 28, 2026** (its changelog; Appendix A.7):

| Area | What Origami now does |
| --- | --- |
| Finding people | "Autopilot" keeps finding new people for running campaigns and stops campaigns that underperform. Warm sources: the customer's LinkedIn connections, website visitors, former customers from Stripe, people engaging with relevant LinkedIn posts, people who recently posted on a topic, and profile viewers (needs LinkedIn Premium) |
| LinkedIn | Automated invitations, messages, comments and reactions; voice notes in an AI copy of the sender's voice; AI-generated personal videos |
| Replies | Drafted replies and optional automatic replies, using saved pricing, decks and answers |
| Results | Meetings matched from Google Calendar to campaigns |
| Agents and AI | An Autopilot API and MCP endpoint for outside agents; the customer's own OpenAI or Anthropic key |
| Content | "Content mode" drafts posts for X, LinkedIn and Instagram (Pro plan and above) |

**[Nov 1] Price history.** Origami's Starter plan was listed at $29 a month earlier in 2026, at $49 in early October, and at $99 now, with $165 of usage included. The plans changed shape each time, so this isn't a simple price rise, but it shows how often a closed tool can change what customers pay.

**What this means for openlangen [Nov 1; replaces the October 31 version].** *(Judgment)*

- **Table stakes, not reasons to switch:** unlimited seats, usage pricing, at-cost data, an included sequencer, MCP access, bring-your-own AI keys, post drafting, reply drafting and meeting tracking. openlangen needs all of them; none of them wins a customer.
- **Don't race Origami feature by feature.** It ships every two weeks and has more lead sources and more automation. openlangen wins on what a closed tool built around LinkedIn automation can't easily become:

| Where openlangen wins | Why Origami can't easily match it | How we show it |
| --- | --- | --- |
| One tool, CRM included | Origami is built to feed a CRM (Salesforce, HubSpot, Attio). No deals or pipelines were found in its product *(Verify)* | A comparison page: "Origami plus your CRM, in one tool" |
| Ownership | Closed and venture-funded; its entry price has been listed at $29, $49 and $99 in 2026 alone | The self-host page with the full bill of materials (14.3); one-click export |
| LinkedIn safety | Its product depends on LinkedIn automation: invitations, messages, voice notes, comments. Its verified-email waterfall also lists Wiza, marked [LI-login] in 21.7 | "We never touch your LinkedIn account." LinkedIn steps are manual tasks that openlangen plans and tracks (7.3) |
| The ICP reach page | Origami reports results per campaign; no view of reach across the whole market was found *(Verify)* | A demo with wepair's numbers (13.19) |
| Tested changes | Origami stops weak campaigns; tested before-and-after results weren't found *(Verify)* | Kyla's track record (13.17) |

- **Where Origami stays ahead, and our answer:**
  - **More warm sources.** openlangen adds website visitors (Phase 2, Section 8) and counts the customer's own connections (13.19), never through LinkedIn automation.
  - **Automatic replies.** Kyla drafts replies for approval by default; sending without approval is an autonomy setting (13.8).
  - **Shipping speed.** Keep plays, onboarding and the reach page excellent rather than matching every feature.
- **Price.** For a solo founder, Origami costs about the same as openlangen plus the founder's own data bills (for example Findymail Starter at $99 a month, 21.7). For a team that also pays for a CRM, openlangen replaces both bills.
- **Who to win first:** founders who use or tried Origami and either pay for a CRM on top, worry about their LinkedIn account, or want to own their data. Ask design partners who tried Origami why they stayed or left (Section 11).
- **What to copy** *(Proposal)*: plays as the main object, website-to-plays onboarding in about 10 minutes, and an approval switch per play. Section 13.12 has the design.

## 6. Review of the separate AI session's findings

The other session's analysis of Attio, Close and Wrangle.ai was mostly directionally right. These claims were checked against current sources, and several need correcting before they shape the roadmap.

| Claim | Verdict | What the sources show |
| --- | --- | --- |
| Attio sequences are for warm follow-up, not cold outbound | Confirmed | Attio's help center lists cold or high-volume outreach as a non-use case. |
| Attio has no inbox rotation or warmup | Largely right | Sequences send from connected mailboxes; no cold-sending infrastructure is included. |
| Attio automations are capped by credits | Partly | Plans include AI credits per seat; the limit bites mainly on AI-heavy workflows. |
| Close costs $49–$139 per user | Roughly right | Mixes billing terms: $9/$35/$99/$139 annual, $19/$49/$109/$149 monthly. |
| Close paywalls automation and the power dialer | Confirmed | Power dialer and workflows start at Growth. |
| AI query builder and pre-call briefs as open gaps against Close | Narrower than stated | Close now bundles AI credits and its Chloe sales agent, so AI features alone won't differentiate. |
| Wrangle costs $199–$499 per seat with 5,000 credits | Partly verified | The $199 per user starting price and credit consumption are confirmed; the $499 and 5,000-credit figures weren't. |
| Use Proxycurl for BYO enrichment | Wrong | Proxycurl shut down on July 4, 2025 after LinkedIn sued it over fake accounts and scraping. |
| Native automated LinkedIn steps in sequences | Reject | LinkedIn acted against HeyReach at the vendor level in late March 2026; ~40% of accounts on flagged tools were restricted in Q1 2026. |
| Inbox rotation across 10–50 domains plus warmup | Use with care | Rotation and gradual ramping are standard. A shared warmup pool is shared infrastructure that could draw provider-level enforcement. *(Judgment)* |
| Flat $50/month, unlimited seats, unlimited executions | Change | Keep unlimited seats. Usage can't be unlimited: LLM, enrichment and sending costs are variable, and unlimited plans attract abusive senders. **[Oct 29]** Adopted as $50 with included allowances, then flat per-1,000 overage (15.3). |
| BullMQ/Redis workers | Change | The stack already uses Trigger.dev; keep one job system. |
| pgvector for natural-language search | Confirmed | Supported on PlanetScale Postgres. |
| Extend pipelines into post-sale onboarding | Agree | Cheap on the same workflow engine; phase 2. |

## 7. Differentiation strategy

### 7.1 Seven pillars

1. **Native, safe cold outbound inside the CRM.**
   - Sending mailboxes and domains are workspace assets, with gradual ramp schedules.
   - SPF, DKIM and DMARC are checked when a mailbox connects.
   - Per-mailbox bounce and complaint circuit breakers pause sending automatically.
   - One-click unsubscribe, and a suppression list shared across every channel.
   - Inbox-placement and reply-rate monitoring.
2. **One record graph, every channel.** A reply lands in the unibox, updates the deal, and eve drafts the follow-up. Newsletters and social posts respect the same suppression and consent. Competitors stitch this across three to five tools with webhooks.
3. **An agent that works live, on your keys.** eve writes through the same `can()` permission layer as humans, Zero shows its work in real time, and customers bring their own LLM and data keys. Show cost per lead and per meeting openly, the way Explee does.
4. **Unlimited seats, metered usage.** Seats are free, so founders, hiring managers and customer success can all use the CRM. Revenue tracks usage instead of headcount.
5. **Ownership and openness.** AGPL, self-hosting on your own vendor accounts, full export, and a public MCP server so customers' own agents (Claude, ChatGPT, internal tools) can operate openlangen. **[Oct 29]** EU data residency only where every vendor in the data path has an EU region (Section 11).
6. **Compliance as a feature.** *(Judgment)* Consent and lawful-basis notes on records, unsubscribe across channels, and an audit log of everything agents sent. Volume-first outbound tools rarely lead with this; EU and regulated buyers care.
   - **[New]** Section 16 makes it concrete:
     - jurisdiction-aware sending rules (e.g. a consent gate for German recipients);
     - data-source provenance on every contact (GDPR Art. 14);
     - an automatic first-contact notice;
     - AI-disclosure settings for the EU AI Act.
7. **[Nov 1] A CRM that watches its own outbound and proposes the next change.** *(Judgment)* Customizing a CRM by chat is now expected: Twenty's AI already builds and reconfigures dashboards and views (Kyla doc). openlangen also sends the email, so every send, bounce, reply type, mailbox health signal and booked meeting lands on records Kyla can read. Kyla turns those numbers into changes the user approves:
   - **Angles:** "Variant B gets twice the positive replies after 300 sends each. Make it the winner?"
   - **Mailboxes:** "Mailbox 3's reply rate fell after the switch to the long template. Test the old step again on this mailbox?"
   - **CRM shape:** "Referral is your most common positive reply, but you have no referral stage. Add one?"

   Every proposal is tracked until its result is known, and the workspace sees Kyla's track record (13.17). Twenty's AI is reactive: it changes what you ask for. This loop needs a sending engine, which Twenty doesn't have *(Verify against Twenty's latest releases)*. **[Nov 1]** The ICP reach page (13.19) is where customers see this loop.

**[Oct 31] Against Origami (5.5).** Origami already matches pillar 4 (unlimited seats, metered usage) and the at-cost data part of pillar 3. Against Origami, these pillars carry the weight:

- pillar 2, one record graph;
- pillar 3, an agent that works on the customer's own data and keys, plus MCP access for the customer's own agents;
- pillar 5, ownership;
- pillar 1, safety: no LinkedIn automation.

**[Nov 1]** Origami has since added MCP access and bring-your-own AI keys, so pillar 3 no longer separates us from it. Against Origami, these carry the weight: pillar 2 (one record graph, CRM included), pillar 5 (ownership), pillar 1 (no LinkedIn automation) and pillar 7 (tested changes and the ICP reach page, 13.17 and 13.19).

### 7.2 Who to target first *(Judgment)*

| Target at launch | Avoid at launch |
| --- | --- |
| Technical founders and 2–20 person B2B teams doing founder-led outbound | Enterprise Salesforce shops |
| Outbound agencies that need many client workspaces | Call-heavy SDR floors (Close's home turf) |
| Technical teams that want to own their code and data: AGPL, self-host on their own accounts, full export **[Oct 29]** | Recruiting teams (Wrangle.ai, Gem) |
| — | Buyers who need on-premises or air-gapped installs **[Oct 29]** |

**[Nov 1] What "founder-led" means.** It describes who sells, not what is sold: the founder, or a first sales hire, still runs outbound. It covers two kinds of company, and both are in scope:

- **B2B SaaS startups**, roughly pre-seed to Series A, selling to other businesses.
- **B2B services firms:** staffing and talent agencies winning clients among startups, dev and design shops, consultancies and fractional executives. wepair.works is one (Section 10).

**[Nov 1] Recruiting is still out.** A staffing agency does two different jobs, and only one is in scope:

| Job | Example | In scope? | Why |
| --- | --- | --- | --- |
| Winning clients | wepair emailing CTOs at startups that just raised a round | Yes: founder-led B2B outbound | Same plays, signals and data as any B2B team |
| Finding candidates | wepair sourcing engineers to place | No: recruiting | Candidate data mostly comes from LinkedIn, the most legally exposed source (5.3, 7.3) |

### 7.2a The first 100 customers [Nov 1] *(Judgment; validate with design partners)*

**Target mix.**

| Segment | Share of the first 100 (proposed by Claude, not decided) | Who exactly | Why they matter |
| --- | --- | --- | --- |
| Founder-led B2B teams | About 70 | 1–20 people. The founder or first sales hire runs outbound. B2B SaaS startups and B2B services firms | The volume segment. A meeting is worth thousands of dollars to them, so cost per meeting sells. wepair is one, so customer zero produces their case study |
| Outbound agencies | About 30 | Lead-generation shops running cold email for 5–50 client companies | The revenue lever. In the October 31 market-sizing analysis (a separate chat, not yet in this blueprint) they were about 5% of accounts but about 36% of revenue, and the only segment whose openlangen bill is close to what it pays today |

Technical teams that want to own their stack (third row of the table in 7.2) are a distribution channel, not a separate segment. They find openlangen on GitHub, and they count in the rows above when they convert to hosted.

**Qualifying rules.** A customer counts toward the first 100 only if all of these are true:

1. **Email-first.** Cold email is, or will be, their main outbound channel. LinkedIn is done by hand.
2. **On Google Workspace.** Microsoft 365 needs admin consent for mailbox access (R4), which slows trials. Microsoft 365 teams come once the guided consent flow works.
3. **Deals worth $5,000 or more** (a SaaS contract or a services engagement), so a few meetings a month pay for openlangen many times over.
4. **Already spending on outbound:** they pay for Instantly, Smartlead, Apollo, Clay, Origami or lemlist, or a founder does it by hand and counts the hours.
5. **Not on the avoid list** in 7.2.

**Where to find them.**

- **Founder-led teams:** founder communities and newsletters; Hacker News and Product Hunt (12.4); comparison pages against Origami, Instantly + Clay and Attio; users of tools that were bought or shut down (12.3).
- **Agencies:** the agency partner program (12.4); cold-email agency communities; Smartlead and Instantly agency users comparing costs.
- **Both:** wepair's results, published as a cost-per-meeting case study once Phase 1 exits.

**Design partners first.** Before hosted beta, recruit 5 founder-led teams (at least 2 SaaS startups and 2 services firms) and 3 outbound agencies. They get early access and a lower price in exchange for a weekly 30-minute call and permission to publish their numbers.

**The agency timing gap.** Agencies are one of the two first-customer groups, but agency workspaces ship in Phase 2 (13.16). Until then:

- Phase 0 settles how one login reaches several workspaces (13.16), so nothing is rebuilt later.
- During Phase 1, agency design partners run one ordinary workspace per client under one login, and are charged the $20-per-client price by hand until the module exists.
- Most agencies in the first 100 therefore join at the start of Phase 2. The illustrative plan (18.4) starts agency workspaces right after hosted beta.

**The launch demo.** wepair's "Round just closed" play, end to end: website to draft play, a daily batch of founders and CTOs at startups that just raised, two angles under test, replies landing on deals. It shows a services firm winning clients. It never shows candidate sourcing (Section 10).

### 7.3 Guardrails: what not to do

- Don't automate LinkedIn DMs or connection requests; make them manual task steps inside sequences.
- Don't integrate data providers that rely on logged-in LinkedIn scraping or fake accounts.
- Don't build your own contact database in phase 1; orchestrate the customer's providers instead.
- Don't run cold outbound through Resend or SES; cold stays on customers' own mailboxes.
- Don't build project management or accounting.
- Don't sell unlimited usage on a flat fee.
- **[New]** Don't store LinkedIn member data from official APIs in the CRM. LinkedIn's API terms forbid using it to find prospects, generate leads or enrich CRM data. They also cap storage at 24 hours for profile data and 48 hours for social activity.
- **[New]** Don't let one LinkedIn profile manage several customers' accounts; LinkedIn's terms forbid it. Each agency client authenticates separately.
- **[New]** Don't train shared models on customers' Gmail data. Google's Limited Use policy allows only per-user personalization. BYOK LLM calls must use providers configured not to retain or train on the data.

## 8. Module decisions

**How to decide on a new module [Oct 31].** A feature enters the roadmap only if all three answers are yes:

1. **Would the wedge customer ask for it?** The wedge customer is a founder-led outbound team or an outbound agency (7.2). **[Nov 1]** 7.2a defines both.
2. **Does it work on the records openlangen already has?** Those are people, companies, deals, threads and plays. A feature that needs a new core object used by only one kind of customer fails this test.
3. **Does it keep the same buyer?** A feature that brings in a different kind of buyer fails this test.

If any answer is no: integrate an existing tool, leave it to the app SDK, or say no. This filter applies to requests from customer zero too (Section 10).

| Module | Decision | Phase | Notes |
| --- | --- | --- | --- |
| CRM core (objects, records, lists, pipelines) | Build | 1 | Table stakes; keep our own core because Zero's live sync powers the agent experience |
| Mailboxes, sequences, unibox | Build | 1 | The wedge |
| eve agent + MCP server | Build | 1 | Uses `can()`; agent writes appear live |
| Prospecting and enrichment | Orchestrate BYOK providers | 1–2 | Waterfall across the customer's keys; pgvector natural-language search |
| Plays, message variants and the daily find loop **[Oct 31]** | Build | 1 | The main object of the product (13.12) |
| Hiring and funding signals **[Oct 31]** | Orchestrate BYOK providers | 1 | Play triggers; every source passes the 13.7 vetting checklist (13.12) |
| Newsletters / broadcasts | Build on SES tenants | 2 | Hosted cross-tenant recommendation network as a moat |
| Journeys (nurture) | Build on the sequence engine | 2 | Channels are step types: mailbox send, SES send, social post, task, webhook |
| Forms and landing pages | Build | 2 | Feed journeys and the CRM |
| Post-sale pipelines, onboarding checklists | Build | 2 | Same workflow engine |
| Deal documents **[Oct 31]** | Build storage and eve extraction; integrate e-signature (Documenso, DocuSign) and payments (Stripe) | 2 | Replaces the generic "attachments" epic (13.13) |
| Client results portal for agencies **[Oct 31]** | Build | 2 | Read-only campaign results for an agency's client; part of the client-workspace module (13.14) |
| Starter templates and the ICP interview **[Nov 1]** | Build | 1 | Three ready-made setups at launch: founder-led SaaS, services firm, outbound agency (13.15) |
| LinkedIn post and carousel drafts **[Nov 1]** | Build | 1 (built last; outside the exit test) | Drafts only. The user posts by hand, so no LinkedIn API approval is needed (13.18) |
| ICP reach page **[Nov 1]** | Build | 1 (email and logged LinkedIn work), 2 (LinkedIn layers) | The clearest difference from Origami and from LinkedIn-only tools (13.19) |
| Agency workspaces **[Nov 1]** | Build | 0 (access model), 2 (product) | One login across client workspaces, agency home, per-client caps, cloning a setup, client roles, white-label levels (13.16) |
| Content engine **[New, from the Section 11 revisions]** | Build | 2 | Cross-channel angle learning on own email data, then LinkedIn posts via the official API. Gated on paying wedge customers asking for it and on LinkedIn Community Management API approval. **[Nov 1]** Drafting moves to Phase 1 as its own row; this row now covers angle learning across channels and publishing once the API is approved |
| Social publishing | Integrate Postiz | 3 | Reuse its AGPL code or call its headless multi-tenant API; app approvals are the hard part |
| LinkedIn | Official API only | 3 | Posting and sign-in; DMs and connections as manual tasks |
| Instagram and reels trends **[New, from the Section 11 revisions]** | Integrate (Postiz + customer's own Apify account) | 3 at earliest | Gated on agency demand, a GDPR review of storing creator data, and Instagram's originality rules |
| Calling and SMS | BYO telephony | 3 | Twilio, Telnyx or Plivo on the customer's account |
| App SDK and templates | Build | 3 | Recruiting, fundraising and agency templates; this is how breadth arrives (like Odoo apps, Twenty 2.0). **[Nov 1]** The agency template moves to launch as a starter template (13.15); recruiting and fundraising stay here |
| Project management | No | — | Different buyer; Huly and Plane exist; it diluted Erxes |
| ERP, accounting, invoicing | No | — | Integrate Odoo and Stripe instead. **[Oct 31]** Invoices can be stored and read as deal documents (13.13); creating, sending or collecting them stays out |
| Client portal showing project progress, e.g. from Linear **[Oct 31]** | No | — | Project management by another route, and a different buyer (dev and design agencies). Fails questions 2 and 3 of the module filter |

**Proposed additions** *(Proposal; decide in Section 11)*

| Module | Proposed decision | Phase | Why |
| --- | --- | --- | --- |
| Meeting booking | Integrate Cal.com (AGPL) and Calendly | 1–2 | Booked meetings are the outbound KPI; Cal.com is the natural open-source pairing. Don't build a scheduler |
| Email verification | Orchestrate BYOK (ZeroBounce, NeverBounce, Bouncer); embed Reacher for self-hosters | 1 | Bounce rate is a circuit-breaker input; verifying before the first send protects mailboxes |
| Website visitor and intent signals | Ingest via webhooks (RB2B, Dealfront/Leadfeeder, Snitcher) | 2 | Feeds "warm outbound" without building identity resolution. Trigify retired and Koala shut down, so their users need a home |
| Conversation intelligence and notetakers | Integrate (Fathom, Fireflies, Granola, tl;dv) | 3 | Attach call notes to deal records; don't build a recorder |
| Shared support inbox / live chat | No; coexist (Chatwoot, Front, Intercom) | — | Different job (support), different buyer |
| Paid subscriptions for newsletters | No; coexist (Ghost, Substack) | — | Not a GTM job; stay out of creator monetization |

## 9. Business engine

Section 15 expands this into pricing options, a proposed price book and unit economics.

### 9.1 Pricing model [Oct 29]

- **One hosted plan: $50 a month.** Unlimited seats and mailboxes. Its usage allowances are sized so that a customer who uses all of them still leaves a gross margin above 75% (Section 15.3).
- **Overage: a flat fee per 1,000 units of each meter.** The meters are:
  - records stored;
  - emails sent from connected mailboxes;
  - agent actions (BYOK or managed AI);
  - enrichment lookups;
  - integration tool calls.
- **Modules: a flat monthly fee, each with its own allowance.** At launch: newsletters and extra client workspaces for agencies. Later: the content engine, social publishing and telephony.
- **Every meter and module clears 75% gross margin on its own**, so no usage mix can pull an account below target.
- **BYOK stays the default for AI and data.**
  - Managed AI is a meter at a 75%+ margin.
  - Enrichment is BYOK only, so data costs never sit on openlangen's books.
- **Self-hosted:** free and complete, with BYOK for everything, on the customer's own vendor accounts.

### 9.2 Open-core boundary: sell shared infrastructure, not withheld features

Everything a single tenant needs lives in the open-source code. The hosted edition sells what only a shared platform can provide:

- A Google OAuth app that has passed verification and the annual CASA assessment for restricted Gmail scopes. Self-hosters must run their own.
  - **[Oct 29]** This applies only after the switch in 15.9. At launch, both editions connect mailboxes through Composio's verified app, so it is not a hosted advantage until then.
  - **[New]** A self-hoster whose users all sit in one Google Workspace organization can register an *Internal* app, which Google exempts from verification and CASA. That makes the self-hosted edition practical for single-organization teams.
- SES tenant management, deliverability monitoring and reputation tooling.
- Pre-approved social platform apps. Postiz sells skipping app approvals as a paid benefit.
- The cross-tenant newsletter recommendation network.
- Managed data credits, managed backups, SSO and SLAs. *(Judgment)*

This line is easier to defend to a community than Huly's approach of building key integrations from private repositories.

**[Oct 29] The price gap does the selling.** Self-hosting costs about $55 a month on free tiers and $120–150 in production, before usage (14.3). The $50 hosted plan is cheaper than a self-hoster's vendor bills. Publish that bill on the self-host page; it is honest, and it sells hosted. Keep self-hosting easy (a Deploy to Vercel button and a setup CLI): the friction should be the account count and the bills, never broken code.

### 9.3 Abuse controls on the hosted edition

One bad tenant can damage shared reputation. Before launch, the hosted edition needs:

- verification before a workspace can send;
- per-tenant complaint and bounce thresholds, with automatic pauses;
- rate limits for new workspaces;
- a published acceptable-use policy.

Cold mail stays on customers' own mailboxes; SES tenants carry only opt-in newsletters. Section 13.5 specifies the thresholds.

### 9.4 Billing infrastructure and license

- **Billing:** Lago (open source, event-based metering, free when self-hosted) or Stripe's meters. Don't build billing in-house.
  - **[Updated]** Stripe Billing costs 0.7% of billing volume on pay-as-you-go, on top of card processing at 2.9% + 30¢. Meters are included, up to 100M events a month.
  - **[Updated]** Lago Cloud doesn't publish prices.
- **License:** AGPL-3.0.
  - It matches Twenty, Postiz, listmonk and Keila, so their code can be reused, and it stops closed hosted clones of openlangen.
  - Erxes' source-available license cost it the "open source" label in directories.
  - Have a lawyer review the combination before vendoring third-party code.
  - **[New]** Section 15.7 covers contributor terms (CLA vs DCO), a trademark policy and a commercial-license option for AGPL-averse buyers.

## 10. Roadmap and build order

| Phase | Scope | Exit criteria |
| --- | --- | --- |
| 0. Foundations | <ul><li>Drizzle schema with Better Auth tables and drizzle-zero.</li><li>CI-enforced schema deploy order.</li><li>`can()` helper.</li><li>Zero JWT handoff.</li><li>PlanetScale staging ($10) and HA production ($30).</li><li>Pooled connections everywhere except `ZERO_UPSTREAM_DB`.</li><li>**[Revised]** oRPC on TanStack Start; `packages/core` as the single write path.</li><li>**[Oct 29]** Vercel deployment for both editions: a Deploy to Vercel button, a documented environment contract and the `openlangen setup` CLI.</li><li>**[Nov 1]** `openlangen doctor` and `upgrade` (14.9).</li><li>**[Nov 1]** Multi-workspace access for agencies, decided and tested (13.16).</li></ul> | **[Revised]** See the list below |
| 1. The wedge | <ul><li>**[Oct 29]** Mailboxes through Composio managed auth, behind the `mailAuth` interface. Native OAuth and CASA start when hosted nears about 20 paying accounts (15.9).</li><li>Unibox.</li><li>Sequence engine on Trigger.dev with deliverability guardrails.</li><li>CRM objects and pipelines.</li><li>eve plus MCP server.</li><li>BYOK enrichment waterfall.</li><li>pgvector natural-language search.</li><li>**[Oct 31]** Plays with message variants and the daily find loop (13.12).</li><li>**[Oct 31]** Hiring and funding signals (13.12).</li><li>**[Nov 1]** ICP interview, role resolution, play preview and starter templates (13.7, 13.12, 13.15).</li><li>**[Nov 1]** Kyla suggestion tracking (13.17).</li><li>**[Nov 1]** Mailbox reconnect flow (14.9).</li><li>**[Nov 1]** LinkedIn post and carousel drafts, built last and not part of the exit test (13.18).</li><li>**[Nov 1]** ICP reach page, first layer: email and logged LinkedIn work (13.19).</li><li>**[Nov 1]** Apply for LinkedIn's Community Management API early; approval takes time (16.3).</li></ul> | A founder can find prospects, run a multi-mailbox cold sequence, and work replies on deal records. **[Oct 31]** The prospects come from a play that finds new people every day and tests two message angles. |
| 2. Owned audience | <ul><li>SES tenant broadcasts.</li><li>Journeys on the shared engine.</li><li>Forms and landing pages.</li><li>Post-sale pipelines and onboarding checklists.</li><li>Hosted billing meters.</li><li>**[Revised]** Content engine, starting with angle learning on email data.</li><li>**[Oct 31]** Deal documents (13.13).</li><li>**[Oct 31]** Client results portal for agencies (13.14).</li><li>**[Nov 1]** Agency workspaces (13.16).</li><li>**[Nov 1]** ICP reach page: official LinkedIn numbers and the connection list (13.19).</li></ul> | Newsletter and nurture flows share suppression and consent with outbound. |
| 3. Reach and ecosystem | <ul><li>Postiz integration.</li><li>Official LinkedIn posting.</li><li>BYO telephony.</li><li>Public app SDK.</li><li>Recruiting and fundraising templates. **[Nov 1]** The agency template moves to launch (13.15).</li><li>**[Revised]** Instagram trends via Postiz + the customer's Apify account, at the earliest.</li></ul> | Third parties ship modules without forking. |

### Phase 0 exit criteria [Revised]

Phase 0 ends when one permission-checked write behaves identically from every entry point and a fresh self-hosted install comes up on the documented accounts **[Oct 29]**.

- [ ] The same `packages/core` write, checked by `can()`, works from all four entry points: a Zero mutator, an oRPC procedure, a Trigger.dev task and an eve tool call.
- [ ] An eve write appears live in another user's open tab through Zero, with no extra client code.
- [ ] **[Oct 29]** Start from a fresh Vercel project and new Cloud Zero, PlanetScale, Trigger.dev and Resend accounts. `openlangen setup` reaches a working workspace in under 30 minutes, with no openlangen-operated service in the path.
- [ ] A forced PlanetScale HA failover leaves zero-cache running without a full resync.
- [ ] CI enforces the schema deploy order: add column, wait for replication, deploy the API, then the client; removals in reverse.
- [ ] A connection budget is documented against PlanetScale's 25-connection default, including Cloud Zero and per-instance pools on Vercel functions.
- [ ] **[Oct 29]** The self-host bill of materials is published: every account, its plan and its monthly minimum (Section 14.3).
- [ ] **[Nov 1]** A login that belongs to two workspaces receives only the active workspace's rows through Zero. An agency-level summary shows counts from both without exposing either workspace's records to the other (13.16).
- [ ] **[Nov 1]** On the fresh install, `openlangen doctor` reports every service as healthy. With one service broken on purpose, it names that service and the fix (14.9).

### Phase dependencies [New]

```mermaid
flowchart LR
  subgraph P0["Phase 0: Foundations"]
    A1["Drizzle schema<br/>+ Better Auth tables"] --> A2["drizzle-zero<br/>schema subset"]
    A1 --> A3["can() in packages/core"]
    A3 --> A4["Zero mutators"]
    A3 --> A5["oRPC procedures"]
    A3 --> A6["Trigger.dev tasks"]
    A3 --> A7["eve tools via MCP"]
    A2 --> A4
    A8["Vercel deploy<br/>+ setup CLI"] --> A9{"Exit test:<br/>one write, 4 entry points,<br/>fresh self-host install"}
    A4 --> A9
    A5 --> A9
    A6 --> A9
    A7 --> A9
    A10["Multi-workspace<br/>access model"] --> A9
  end

  subgraph P1["Phase 1: The wedge"]
    B1["Mailboxes via<br/>Composio auth"] --> B2["Unibox"]
    B1 --> B3["Sequence engine<br/>+ guardrails"]
    B4["CRM objects<br/>+ pipelines"] --> B2
    B4 --> B5["eve + MCP server"]
    B6["BYOK enrichment<br/>waterfall"] --> B3
    B7["pgvector search"] --> B5
    B3 --> B8["Plays: variants +<br/>daily find loop"]
    B5 --> B8
    B6 --> B8
    B9["Hiring + funding<br/>signals"] --> B8
    B10["ICP interview, role resolution<br/>+ starter templates"] --> B8
    B8 --> B11["LinkedIn drafts<br/>(outside exit test)"]
    B5 --> B12["Kyla suggestion<br/>tracking"]
    B8 --> B12
    B8 --> B13["ICP reach page"]
  end

  subgraph P2["Phase 2: Owned audience"]
    C1["SES tenant broadcasts"]
    C2["Journeys"]
    C3["Forms + landing pages"]
    C4["Post-sale pipelines"]
    C5["Content engine"]
    C6["Billing meters"]
    C7["Deal documents"]
    C8["Client results portal"]
    C9["Agency workspaces"]
    C10["ICP reach:<br/>LinkedIn layers"]
  end

  subgraph P3["Phase 3: Reach and ecosystem"]
    D1["Postiz + LinkedIn posting"]
    D2["BYO telephony"]
    D3["App SDK + templates"]
  end

  A9 --> B1
  A9 --> B4
  B3 --> C2
  B3 --> C1
  B2 --> C5
  C2 --> D1
  B3 --> D2
  B4 --> D3
  B2 --> C7
  B8 --> C8
  A10 --> C9
  C9 --> C8
  B13 --> C10
```

### Customer zero: wepair.works [Oct 31]

**What it is.** wepair.works is a founder-led staffing agency that places founder-vetted Latin American engineers with US startups. openlangen's founder runs it, and it is openlangen's first user ("customer zero").

- **openlangen and wepair are separate products and separate businesses.** wepair uses openlangen the way any customer would.
- **Purpose:** prove that the parts work together end to end (plays, signals, sequences, unibox, deals, eve) on real outbound, before other customers depend on them.

**Scope.** Only wepair's outbound to client companies: founders, CTOs, heads of talent and recruiters. wepair's candidate sourcing (finding engineers) is out of scope, because recruiting isn't a launch market (7.2). **[Nov 1]** That makes wepair a founder-led B2B services firm in the ICP (7.2), not a recruiting customer.

**Timing.**

- wepair moves its outbound onto openlangen when the Phase 1 exit test passes.
- Until then *(Judgment)*, wepair can run outbound on an existing tool, for example Origami Starter at $99 a month (5.5). Every friction found there gets logged as an openlangen requirement.
- LinkedIn stays manual for wepair either way.

**wepair's plays.** They come from wepair.works' own qualification criteria: the company is actively hiring, the CTO or VP of Engineering makes the hire, and the engineering team has about 5–50 people. Use these plays as seeded test data for the Phase 1 acceptance tests (18.2) and as the demo in the docs. **[Nov 1]** "Round just closed" is also the launch demo (7.2a), and these plays, made generic, seed the services-firm starter template (13.15).

| Play | Audience | Signal (why now) | First angle to test |
| --- | --- | --- | --- |
| Round just closed | Founders and CTOs at US seed to Series A startups with 5–50 engineers | A funding round announced in the last 60 days | 1–3 founder-vetted engineers per role, not a pile of resumes |
| Live engineering role | CTOs and VPs of Engineering | An open full-stack, AI, cloud or design engineer posting | The matching wepair role page, plus a sample vetting write-up |
| Heads of talent | People-ops and talent leads at startups | Several open engineering roles at once | Fewer wasted interviews: each candidate already passed a two-hour working session |
| Recruiters | Agency recruiters | None; a small list picked by hand | Partnership: a source for roles they can't fill |

- **Angles to rotate as variants:** founder-led two-hour vetting; 4–6 hours of overlap with US time zones; "burned by an offshore vendor before"; 30-day cancellation with a 5-day replacement.
- **Signal left out:** "a senior engineer just left." Detecting it needs job-change data, which usually comes from LinkedIn. It comes back only if a provider passes the 13.7 checklist.

**What to measure**, on top of Section 20:

- positive reply rate per play and per variant;
- meetings booked per play per week;
- cost per positive reply and per meeting, including provider bills paid directly;
- how many found people were excluded, and why;
- minutes per day spent approving batches.

Every manual step done outside openlangen becomes an issue labelled `dogfood`.

**How to handle wepair's feature requests.** wepair will also ask for things that only a staffing agency needs. Every request goes through the module filter in Section 8, like any customer's request:

- **About finding and winning clients** (plays, signals, sequences, replies, deals): it qualifies, because any outbound team needs it.
- **About delivering wepair's service** (contracts with engineers, timesheets, weekly reports to clients about an engineer's work): it stays in wepair's own tools, because openlangen's customers aren't staffing agencies.

## 11. Open questions and next decisions [Revised and extended]

The brief's rows are kept as written. The revisions added or replaced seven rows. This blueprint adds new rows, marked **[New]**. Rows added on October 31 are marked **[Oct 31]**.

| Decision | Current lean | What would settle it |
| --- | --- | --- |
| License | AGPL-3.0 | Lawyer review, especially before reusing Postiz or other third-party code |
| Own CRM core vs. building on Twenty 2.0's SDK | Own core | Whether Zero live sync and the unibox can be done well on Twenty's NestJS/GraphQL stack |
| Warmup approach | Ramp scheduling only | Risk review of shared warmup pools against Google and Microsoft policies |
| First BYOK enrichment providers | To research | Vet each provider's data sourcing; exclude logged-in LinkedIn scraping. **[Updated]** Candidate list and vetting criteria in Section 13.7 |
| Hosted price points **[Oct 29]** | $50/month plan with included allowances; a flat fee per 1,000 units of each meter; flat-fee modules; every line at 75%+ gross margin | Phase 1 measurements of the estimated unit costs (eve on Vercel, record storage). ICP interviews on the $50 allowances and overage levels (Section 15.3) |
| First ICP **[Nov 1]** | Decided by @Alvaro: founder-led B2B teams (B2B SaaS startups and services firms) and outbound agencies. Not decided: the split between them. 7.2a proposes about 70/30 | Design-partner interviews confirm the qualifying rules; revisit the mix after 30 paying accounts |
| Google CASA assessment **[Oct 29]** | Not at launch: Composio's managed auth covers it. Start about two months before hosted expects about 20 paying accounts; in practice, at hosted beta (15.9) | Timeline and budget quote from an assessor. **[Updated]** TAC Security lists Tier 2 packages from $675 and Tier 3 at $4,500, with 1–4 weeks of lab time; budget about two months end to end; revalidate every 12 months |
| Mailbox auth **[Oct 29]** | Composio managed auth at launch; openlangen's own OAuth with CASA on hosted from about 20 paying accounts (15.9) | A Composio Enterprise quote (lower per-call and per-trigger prices move the crossover); trigger latency and shared-quota behaviour in Phase 1 |
| Agency multi-workspace model | Support it | Billing design for one agency managing many client workspaces. **[Updated]** Proposed in Section 15.3. **[Nov 1]** Designed in 13.16; the access model is a Phase 0 item; billing depth is a separate row below |
| Sync engine **[Revised]** | Zero; Electric + TanStack DB on watch | Phase 0 tests of relationship sync and PlanetScale failover; whether Electric's open-source repo stays active outside Neon |
| Write path **[Revised]** | `packages/core` functions shared by Zero mutators and oRPC | The Phase 0 exit test passing from all four entry points |
| Sync hosting **[Oct 29]** | Cloud Zero for both editions. Hobby ($30/mo, 3 shared vCPU, 10 GB) at launch; Professional ($300/mo, 7 dedicated vCPU, SLA) from about 150 paying accounts, or when the replica nears 10 GB | Cloud Zero's regions (none are listed) and per-tenant capacity. If there is no EU region, EU residency needs BYOC ($1,000/mo + AWS) |
| Deployment target **[Oct 29]** | Vercel for both editions; no other hosts supported | Settled. Revisit only if Vercel's pricing or eve's dependency on Vercel changes |
| eve runtime **[Oct 29]** | eve on Vercel World | eve leaving public preview; Vercel Workflow and Sandbox costs measured in Phase 0 |
| Content engine **[Revised]** | Phase 2: cross-channel angle learning on own email data, then LinkedIn posts via the official API. **[Nov 1]** Drafts, with no publishing, move to Phase 1 (13.18) | Paying wedge customers asking for it; LinkedIn Community Management API approval |
| Instagram and reels trends **[Revised]** | Phase 3 at earliest, through Postiz and the customer's own Apify account | Agency demand, a GDPR review of storing creator data, Instagram's originality rules |
| Self-host jobs **[Oct 29]** | Settled: self-hosters use their own Trigger.dev Cloud account. No self-hosted Trigger.dev and no jobs adapter | — |
| SES pricing plan **[New]** | À la carte ($0.10 per 1,000) at launch | Monthly broadcast volume. Pro ($105 per account per region per month, $0.22 per 1,000) includes managed dedicated IPs and is worth it only at scale. New accounts default to Essentials ($0.16 per 1,000), so opt out deliberately |
| Consent-required jurisdictions **[New]** | Gate cold sequences to German recipients behind recorded consent by default; admin override with a warning. Ship the same gate as a one-click country policy for Italy, Spain, the Netherlands, Australia and Canada *(Judgment)* | Counsel review of UWG §7 and of the Netherlands, Spain and Italy rules (Section 16.1) |
| AI disclosure default **[New]** | Disclose AI when eve sends or replies autonomously; human-approved drafts go out as the user *(Judgment)* | Counsel review of AI Act Art. 50 and the Commission's July 2026 guidelines |
| Commercial license for AGPL-averse buyers **[New]** | Not at launch; keep the option open | Enterprise demand (some companies, e.g. Google, ban AGPL internally). Requires a CLA or other rights grant from contributors |
| Contributor terms **[New]** | CLA if dual licensing stays on the table; otherwise DCO | Decide alongside the commercial-license question before accepting outside contributions |
| SSO and SCIM placement **[New; Oct 29]** | SAML SSO included in the $50 plan; SCIM in Enterprise *(Judgment)* | Buyer interviews; security checklists flag "SSO tax" as a negative |
| Microsoft 365 admin consent **[New]** | Ship a guided admin-consent flow, plus a send-only mode | Onboarding tests with M365 customers; how often admin consent blocks trials |
| Billing system **[New]** | Stripe Billing meters at launch | Stripe's 0.7% vs operating Lago; multi-entity and invoicing needs as volume grows |
| Proposed module additions **[New]** | Integrate Cal.com, orchestrate verification, ingest visitor signals | Section 8 "Proposed additions" |
| Trust certification timing **[New]** | SOC 2 Type I once deals start stalling in security review; Type II after | Lost or delayed deals; budget of $25–50K in year one (Section 16.6) |
| EU data residency **[Oct 29]** | Promise it only when every service in the data path has an EU region. Confirmed: Vercel functions (fra1), PlanetScale (eu-central-1), SES (eu-central-1). To confirm: Cloud Zero, Trigger.dev, Composio | Vendor confirmations; Cloud Zero BYOC as the Enterprise fallback |
| Self-host → hosted migration **[Oct 29]** | One-command export and import into a hosted workspace | Phase 1 build cost; how many self-hosters convert |
| Managed AI price **[Oct 29]** | $40 per 1,000 actions (75%+ margin); actions on larger models count as several | Whether customers accept 4¢ an action or stay on BYOK |
| Plays as the main object **[Oct 31]** | The home screen shows plays, unibox and deals; other modules stay hidden until switched on (13.12) | Usability tests with wepair and 3–5 design partners: can a new user launch a play without help? |
| Variant winner rule **[Oct 31]** | At least 300 delivered first emails per variant, then a two-proportion test at 90% confidence; eve proposes the winner and a user confirms | wepair's first two months of data; how often a winner is found at all |
| Re-contact window **[Oct 31]** | Exclude anyone emailed in the last 180 days by default; configurable per play | Reply and complaint rates on re-contacted people; customer feedback |
| Hiring and funding signal sources **[Oct 31]** | BYOK. Funding: Crunchbase plus web search (Exa, Tavily). Hiring: careers pages and job boards through Firecrawl or Exa, plus one job-postings API still to be chosen | The 13.7 vetting checklist; cost per signal; accuracy on wepair's plays |
| Document storage pricing **[Oct 31]** | A storage meter with an included allowance; overage priced by the 75% rule (15.3) | The storage vendor's price, measured in Phase 2 (Vercel Blob is the first candidate) |
| E-signature integration **[Oct 31]** | Documenso and DocuSign status webhooks update deals (13.13) | Demand from wedge customers; Documenso's API and license *(Verify)* |
| Response to Origami **[Oct 31]** | Position on ownership (own CRM, MCP for the customer's agents, open source, no LinkedIn automation); don't compete on price at the solo tier (5.5). **[Nov 1]** MCP no longer counts: Origami added it. Lead with the CRM included, ownership, LinkedIn safety, the ICP reach page and tested changes | Win and loss notes from design partners who tried Origami |
| Customer zero **[Oct 31]** | wepair.works moves its outbound onto openlangen at Phase 1 exit (Section 10) | The Phase 1 exit test |
| Agency billing depth **[Nov 1]** | Undecided. (a) A usage statement per client, and the agency invoices its clients itself. (b) openlangen charges the agency's clients directly, with the agency's markup, as GoHighLevel does. Option (b) puts openlangen inside the agency's payments: onboarding each agency to Stripe Connect, disputes and refunds | Interviews with the agency design partners (7.2a). Ask: how do you bill clients today; do you mark up tools or bundle them into a retainer; would your clients accept an invoice from a third party; what must a usage statement show? |
| Agency design partners before Phase 2 **[Nov 1]** | One ordinary workspace per client under one login, billed $20 per client by hand until the module ships (7.2a) | Whether agencies accept switching workspaces without an agency home for a few months |
| People-at-company search **[Nov 1]** | A new provider type: given a company and job titles, return the matching people (13.7). Candidates: People Data Labs, Apollo on the customer's key, Hunter's domain search | The 13.7 checklist, with extra care on whether the provider's job titles come from LinkedIn |
| Job-postings source **[Nov 1]** | Check the public job-board APIs of applicant-tracking vendors (Greenhouse, Lever, Ashby) first, because they publish postings without LinkedIn *(Verify terms and coverage)* | The 13.7 checklist; the share of wepair's target companies whose postings these APIs cover |
| Starter templates at launch **[Nov 1]** | Three: founder-led SaaS, services firm (from wepair's plays), outbound agency (13.15) | Which templates design partners pick; whether a fourth (fundraising) is asked for |
| How suggestion results are measured **[Nov 1]** | Suggestions that change outbound run as A/B tests against the current version; CRM-shape suggestions are measured by use, not by meetings (13.17) | Whether tests reach the minimum sample at small-team volumes; how often users pick a test over a straight switch |
| Self-host provisioning **[Nov 1]** | `openlangen setup` creates resources through vendor APIs where they allow it, and prints the manual step where they don't (14.9) | Each vendor's API: Vercel, PlanetScale, Trigger.dev, Composio and Cloud Zero *(Verify, especially Cloud Zero)* |
| LinkedIn Community Management API **[Nov 1]** | Apply as soon as openlangen is a legal entity with a privacy policy. Needed for personal follower and post numbers (13.19) and for publishing later | LinkedIn's review; a rejection means a new app (16.3) |
| Use of the customer's connection list **[Nov 1]** | Counts only by default. If the customer keeps the matched list, it is used only for manual LinkedIn work: never enriched for email and never enrolled in an email play (13.19) | Counsel review: the GDPR basis for processing connections' data, and LinkedIn's terms for the data download and for the DMA portability API programs |
| Market-size estimate **[Nov 1]** | From the people-search providers' result counts on the customer's keys. LinkedIn's ad audience-size tool only if openlangen gets ad API access *(Verify)* | Accuracy against wepair's known market |
| LinkedIn drafts pricing **[Nov 1]** | Included in the $50 plan; model use runs on the agent-action meter. The $15 content engine module covers later work (angle learning across channels, publishing) | Whether drafts raise activation or retention in Phase 1 data |

---

# Part II: Build blueprint [New]

## 12. Market opportunities and timing

### 12.1 Opportunity map

| # | Opportunity | Evidence (2025–26) | What openlangen does about it | Phase |
| --- | --- | --- | --- | --- |
| 1 | **No open-source cold outbound engine** | Most direct OSS attempt has 87 stars. QRev and GTM Skills aren't multi-mailbox sequencers. Every other GTM category already has an OSS leader | Ship the sequencer + unibox as the wedge, natively on the CRM | 1 |
| 2 | **Displaced users** | <ul><li>Persana: joined Rox, platform sunset in May 2026 (third-party).</li><li>Koala: shut down after Cursor hired the team.</li><li>Trigify: retiring October 22, 2026 after HubSpot bought it.</li><li>Drift: taken offline September 2025 after OAuth-token theft.</li><li>Clearbit: free tools ended April 2025.</li><li>Proxycurl: shut down July 2025.</li><li>Pocus: waitlist-only after Apollo bought it.</li></ul> | Migration guides and importers. Pitch: "AGPL and self-hostable, so it can't be acquired away from you" | 1–2 |
| 3 | **Consolidation into closed suites** | <ul><li>HubSpot agreed to buy Warmly and bought Trigify.</li><li>Salesforce bought Qualified (and Momentum, per a third-party report).</li><li>Clari merged with Salesloft.</li><li>Zoom bought Common Room.</li><li>Apollo bought Pocus.</li><li>Canva bought Ortto (announced).</li><li>Workday bought Pipedream.</li><li>Superhuman bought Fathom.</li></ul> | Ownership pitch: open source, full export, self-hosting, public MCP. Integrate the survivors rather than compete with every suite | 1+ |
| 4 | **Per-seat fatigue** | <ul><li>Attio $79, Close $99, Apollo $49–119, lemlist $55–87, all per user.</li><li>Clay, Instantly, Smartlead, Huly and GoHighLevel sell unlimited seats, which suggests demand for it *(Judgment)*.</li></ul> | Unlimited seats on every plan; revenue follows usage | 1 |
| 5 | **LinkedIn enforcement** | <ul><li>Proxycurl was sued and shut down.</li><li>LinkedIn sued ProAPIs (October 2025).</li><li>Artisan was restricted (December 2025).</li><li>HeyReach's executives were restricted (March 2026).</li></ul> | "Safe outbound": manual LinkedIn task steps and official APIs only. Never touch logged-in scraping | 1 |
| 6 | **Mailbox-provider enforcement** | Gmail enforcement since November 2025; Microsoft since May 2025; Gmail bulk status counts per domain and is permanent | Deliverability guardrails as a product feature: DNS checks, ramp, breakers, RFC 8058 unsubscribe | 1 |
| 7 | **EU privacy enforcement on B2B data** | <ul><li>Italy fined Lusha €2M (July 2026).</li><li>CNIL fined KASPR €240K (December 2024) and SOLOCAL €900K (May 2025).</li><li>CNIL issued guidance on guessed professional emails (October 16, 2026).</li></ul> | Compliance as a feature: provenance per field, first-contact notice, jurisdiction gating, EU residency, self-hosting | 1–2 |
| 8 | **EU AI Act Art. 50 (since August 2, 2026)** | Commission guidelines (July 2026) treat agents that manage correspondence as covered: disclose AI nature and on whose behalf it acts | Disclosure settings, autonomy levels, and an audit log of every agent action. Closed AI SDRs have to retrofit this | 1 |
| 9 | **Collapsing model prices** | <ul><li>Claude Haiku 5.5 is $0.10 / $0.50 per million tokens (prompts ≤100K).</li><li>OpenAI's cheapest listed model is $0.10 / $0.50.</li><li>Gemini 3.8 Flash is $0.75 / $3.75 until December 31, 2026.</li></ul> | BYOK makes agent actions nearly free; show cost per lead and per meeting openly | 1 |
| 10 | **Agencies pay for multi-client all-in-ones** | <ul><li>GoHighLevel: $97 / $297 / $497 a month.</li><li>Smartlead and Instantly sell agency plans.</li><li>HeyReach Agency: $999 a month.</li></ul> | Agency plan with client workspaces, per-client billing, separate OAuth per client | 2 |
| 11 | **AI SDR backlash** | <ul><li>11x: customer-claims controversy, then the CEO stepped down (2025).</li><li>11x Alice starts at $3,750 a month.</li></ul> | "Copilot first": human approval by default, transparent costs, autonomy you can dial up | 1 |
| 12 | **Customers want their own agents to run the CRM** | Attio and Twenty ship MCP servers; buyers already work in Claude and ChatGPT *(Judgment)* | Public MCP server over the same oRPC procedures; BYOK | 1 |

### 12.2 Market moves, 2025–2026

```mermaid
timeline
  title GTM tooling, 2025-2026
  section 2025
    Mar 2025 : LinkedIn removes Apollo and Seamless.ai brand pages
    Apr 2025 : Clearbit free tools end inside HubSpot
    May 2025 : Microsoft enforces bulk-sender rules for Outlook.com
    Jul 2025 : Proxycurl shuts down after LinkedIn lawsuit : Cursor hires Koala team, product later shut down
    Sep 2025 : Drift taken offline after OAuth token theft
    Nov 2025 : Gmail ramps enforcement on non-compliant mail : Reevo launches with 80M USD : Workday agrees to buy Pipedream
    Dec 2025 : Clari and Salesloft merger closes : LinkedIn restricts Artisan, reinstated two weeks later
  section 2026
    Feb 2026 : Monaco launches with 35M USD : UK Data Use and Access Act commences
    Mar 2026 : Apollo buys Pocus : LinkedIn acts against HeyReach : Persana joins Rox
    Apr 2026 : Salesforce closes Qualified acquisition
    Jun 2026 : HubSpot announces Warmly deal : Unify launches self-serve : Hetzner raises cloud prices
    Jul 2026 : Zoom closes Common Room deal : Amazon SES bundled plans : Italy fines Lusha 2M EUR
    Aug 2026 : Electric joins Databricks : EU AI Act Art. 50 applies
    Sep 2026 : HubSpot buys Trigify : Superhuman buys Fathom : Lightfield raises 47M USD
    Oct 2026 : Trigify platform retires : CNIL guidance on guessed professional emails
```

### 12.3 Displacement targets *(Judgment)*

| Displaced product | What its users still need | openlangen answer | Phase |
| --- | --- | --- | --- |
| Persana AI | Signals + enrichment + AI outreach | BYOK waterfall + eve research + sequences | 1 |
| Koala, Pocus (standalone) | Website and product intent to prioritize accounts | Visitor-signal webhooks (RB2B, Dealfront, Snitcher) + product events via API into the CRM | 2 |
| Trigify | Social engagement signals | Official LinkedIn analytics only for the customer's *own* posts. Don't rebuild scraping-based signal mining | 2–3 |
| Drift | Conversational capture on the website | Forms + landing pages feeding journeys; integrate Crisp or Chatwoot for chat | 2 |
| Clearbit free tools | Free company enrichment and logos | Domain-based company enrichment via BYOK providers and open web search (Exa, Tavily, Firecrawl) | 1 |
| Proxycurl | LinkedIn profile API | Nothing equivalent, by design. Explain why, and offer compliant providers | — |
| Huly hosted (if confirmed) | Flat-price hosted CRM | Hosted openlangen with unlimited seats; Huly's self-host stays an option for its PM features | 1 *(Verify)* |

### 12.4 Go-to-market motion *(Judgment)*

```mermaid
flowchart LR
  OSS["GitHub repo<br/>AGPL, Deploy to Vercel"] --> SH["Self-hosters<br/>technical founders and teams"]
  SH --> COM["Community<br/>templates, issues, PRs"]
  COM --> OSS
  SH -->|"vendor bills over $50,<br/>upgrades, ops"| HOSTED["Hosted workspace, $50/mo"]
  CMP["Comparison pages<br/>'Attio says don't cold email in Attio'"] --> HOSTED
  MIG["Migration guides<br/>Persana, Koala, Trigify,<br/>HubSpot, Pipedrive"] --> HOSTED
  HOSTED --> AG["Agencies<br/>client workspaces"]
  AG -->|"each client is a<br/>new workspace"| HOSTED
  HOSTED --> CASE["Public cost-per-meeting<br/>case studies"]
  CASE --> CMP
```

**Launch channels:**

- the GitHub README with a Deploy to Vercel button;
- Hacker News and Product Hunt;
- comparison pages (Attio, Instantly + CRM, Clay + sequencer, GoHighLevel). **[Nov 1]** Add "Origami plus your CRM, in one tool" and "Never risk your LinkedIn account" (5.5);
- migration guides for displaced tools;
- an agency partner program;
- a template gallery: agency, fundraising, recruiting. **[Nov 1]** At launch it holds the three starter templates (founder-led SaaS, services firm, outbound agency, 13.15). A recruiting template comes later, limited to winning clients (7.2);
- **[Nov 1]** a "Powered by openlangen" line on agency client portals and weekly client emails, which every agency client sees; agencies can remove it with white label (13.16);
- self-hosting and open-source communities.

## 13. Product and engineering design

Everything in this section is *(Proposal)* unless it restates a decision from Part I. It turns the decisions into shapes you can code against.

### 13.1 Repository layout

One TypeScript monorepo (pnpm workspaces + Turborepo). **The rule:** `packages/core` holds all business logic and never imports a framework. Every entry point is a thin adapter around it.

```text
openlangen/
├─ apps/
│  ├─ web/            TanStack Start: SPA app, SSR marketing, oRPC handlers,
│  │                  Zero query/mutate endpoints, MCP server, webhooks in
│  ├─ eve/            eve agent runtime + tools (Vercel World)
│  ├─ jobs/           Trigger.dev tasks: sequences, journeys, syncs, enrichment
│  └─ cli/            openlangen setup / upgrade: account checks, env vars, ordered deploys
├─ packages/
│  ├─ core/           domain functions (tx, actor, input) → result; can(); audit; usage
│  ├─ db/             Drizzle schema (incl. Better Auth tables), migrations, seed
│  ├─ zero/           drizzle-zero schema subset, ZQL queries, client mutators
│  ├─ api/            oRPC router + contracts; OpenAPI generation; API-key auth
│  ├─ mail/           Gmail API + Microsoft Graph adapters, MIME, DNS checks, RFC 8058
│  ├─ enrich/         provider adapters, waterfall engine, verifiers, provenance
│  ├─ ai/             model router, BYOK key resolution, cost ledger, prompt library
│  ├─ billing/        usage events, Stripe meters adapter (Lago adapter later)
│  └─ ui/             shared components
├─ templates/         agency, fundraising, recruiting object + pipeline templates
└─ infra/
   ├─ dev/            docker-compose.yml for local Postgres + zero-cache (development only)
   └─ vercel/         vercel.json, .env.example (the environment contract), Deploy to Vercel config
```

### 13.2 One write path

Every mutation is a `packages/core` function with the signature `(tx, actor, input)`.

```mermaid
flowchart LR
  subgraph Entry["Entry points (thin adapters)"]
    Z["Zero server mutator<br/>(UI, optimistic)"]
    O["oRPC procedure<br/>(public API, webhooks)"]
    T["Trigger.dev task<br/>(sequences, journeys)"]
    E["eve tool call<br/>(MCP → oRPC)"]
  end
  Z --> CAN
  O --> CAN
  T --> CAN
  E --> CAN
  CAN{"can(actor, permission, resource)<br/>membership + role from Postgres<br/>same Better Auth statements"}
  CAN -->|allowed| FN["core function<br/>validate → write → audit → usage event"]
  CAN -->|denied| X["403 / mutator error"]
  FN --> TX[("Postgres transaction<br/>via Drizzle")]
  TX --> REP["logical replication"]
  REP --> ZC["zero-cache"]
  ZC --> UI["every open tab<br/>updates live"]
```

**Actor model.** `Actor = { kind: 'user' | 'agent' | 'system', userId, orgId, onBehalfOf?, agentSessionId? }`.

- An agent actor always carries `onBehalfOf`.
- `can()` checks the agent's own scope **and** the human's permissions, so eve can never exceed the person it works for.
- Tasks carry the actor in their payload and re-check `can()` when they run, because permissions may have changed since the task was queued.

**Inside every core write:**

1. Validate the input (shared zod/valibot schema; oRPC reuses it).
2. Call `can()`.
3. Write.
4. Append to `audit_log`.
5. Emit a `usage_event` if the write is metered.

All five steps run in one transaction.

```ts
// packages/core/deals/moveStage.ts (illustrative)
export async function moveDealStage(tx: Tx, actor: Actor, input: MoveStageInput) {
  const deal = await tx.query.deals.findFirst({ where: eq(deals.id, input.dealId) });
  await can(tx, actor, 'deal:update', { orgId: deal.orgId, ownerId: deal.ownerId });
  await tx.update(deals).set({ stageId: input.stageId, updatedAt: now() }).where(eq(deals.id, deal.id));
  await audit(tx, actor, 'deal.stage_changed', { dealId: deal.id, from: deal.stageId, to: input.stageId });
  return { ok: true };
}
// Zero mutator, oRPC procedure, Trigger.dev task and eve tool all call moveDealStage().
```

### 13.3 Auth handoff (Better Auth → Zero)

```mermaid
sequenceDiagram
  autonumber
  participant B as Browser (SPA)
  participant W as web (Better Auth)
  participant Z as Cloud Zero (zero-cache)
  participant API as web: Zero query/mutate endpoints
  B->>W: sign in (email link / Google basic scopes)
  W-->>B: session cookie (same domain)
  B->>W: GET /api/auth/token
  W-->>B: short-lived JWT {sub, orgId, role}
  B->>Z: connect(auth = JWT)
  Z->>API: forward query/mutate with Bearer JWT
  API->>API: verify JWT, can(actor, ...)
  API-->>Z: allowed rows / mutation result
  Z-->>B: live sync
  Note over B,Z: JWT expires (e.g. 10 min)
  Z-->>B: 401 → client enters needs-auth
  B->>W: refresh token
  B->>Z: reconnect with new JWT
```

**[Oct 29]** Both editions use Cloud Zero, so this JWT flow is the design. Keep the token short-lived and the CSP strict (13.11).

### 13.4 Core data model (sketch)

**Design choices** *(Proposal)*:

- **Core objects get real tables.** People, companies and deals have typed columns plus a `custom` JSONB column validated against `attribute` definitions.
- **User-defined objects live in a generic `record` table.**
- **Secrets live in tables excluded from the Zero schema.** That covers OAuth tokens, BYOK keys and billing data.
- **Test ZQL filtering on JSONB attributes in Phase 0.** If it is too limited, promote hot custom attributes to generated columns.
- **[Oct 31] New tables.** Plays add `play`, `play_variant`, `play_candidate` and `signal_event` (13.12). Deal documents add `deal_document` (13.13). `enrollment` gains `play_id` and `variant_id`.
- **[Nov 1] New tables and fields.** `icp_profile` (13.15), `kyla_suggestion` (13.17) and `linkedin_draft` (13.18). `organization` gains `parent_org_id` and `billing_org_id` for agencies (13.16). `mailbox.state` gains `needs_reconnect` (14.9). `play` gains `icp_profile_id` and `target_titles` (13.12). `icp_reach_snapshot` holds the ICP reach numbers (13.19).

```mermaid
erDiagram
  ORGANIZATION ||--o{ MEMBER : has
  USER ||--o{ MEMBER : joins
  ORGANIZATION ||--o{ OBJECT_TYPE : defines
  OBJECT_TYPE ||--o{ ATTRIBUTE : has
  OBJECT_TYPE ||--o{ RECORD : "custom objects"
  ORGANIZATION ||--o{ COMPANY : owns
  ORGANIZATION ||--o{ PERSON : owns
  COMPANY ||--o{ PERSON : employs
  ORGANIZATION ||--o{ PIPELINE : has
  PIPELINE ||--o{ STAGE : has
  STAGE ||--o{ DEAL : holds
  DEAL }o--o{ PERSON : involves
  ORGANIZATION ||--o{ LIST : has
  LIST ||--o{ LIST_ENTRY : contains
  ORGANIZATION ||--o{ SENDING_DOMAIN : owns
  SENDING_DOMAIN ||--o{ MAILBOX : hosts
  MAILBOX ||--|| MAILBOX_SECRET : "tokens (not in Zero)"
  ORGANIZATION ||--o{ SEQUENCE : has
  SEQUENCE ||--o{ SEQUENCE_STEP : has
  SEQUENCE ||--o{ ENROLLMENT : runs
  PERSON ||--o{ ENROLLMENT : "enrolled in"
  MAILBOX ||--o{ THREAD : carries
  THREAD ||--o{ MESSAGE : contains
  PERSON ||--o{ MESSAGE : "from/to"
  ORGANIZATION ||--o{ SUPPRESSION : enforces
  PERSON ||--o{ CONSENT : has
  PERSON ||--o{ PROVENANCE : "field sources"
  ORGANIZATION ||--o{ PROVIDER_KEY : "BYOK (not in Zero)"
  ORGANIZATION ||--o{ AGENT_SESSION : runs
  AGENT_SESSION ||--o{ AGENT_ACTION : logs
  ORGANIZATION ||--o{ USAGE_EVENT : meters
  ORGANIZATION ||--o{ SPEND_CAP : "per-meter caps (not in Zero)"
  ORGANIZATION ||--o{ AUDIT_LOG : records
  PERSON ||--o{ EMBEDDING : "pgvector"
  COMPANY ||--o{ EMBEDDING : "pgvector"

  MAILBOX {
    uuid id PK
    uuid org_id FK
    text provider "google | microsoft"
    text address
    text state "ramping | healthy | throttled | paused | needs_reconnect"
    int daily_cap
  }
  SUPPRESSION {
    uuid id PK
    uuid org_id FK
    text value "email or domain"
    text reason "unsubscribe | bounce | complaint | objection | manual"
    text channel "all | email | social"
  }
  CONSENT {
    uuid id PK
    uuid person_id FK
    text basis "consent | legitimate_interest | contract"
    text jurisdiction
    text evidence_url
    timestamptz recorded_at
  }
  PROVENANCE {
    uuid id PK
    uuid person_id FK
    text field
    text provider
    timestamptz retrieved_at
    timestamptz expires_at
  }
  AGENT_ACTION {
    uuid id PK
    uuid session_id FK
    text tool
    text status "proposed | approved | executed | rejected"
    uuid approved_by
    numeric cost_usd
  }
```

### 13.5 Deliverability engine

**On connect.** These checks are mandatory before a mailbox can send:

- **DNS:** SPF includes the provider; DKIM is published and passing; a DMARC record exists, `p=none` at least, and aligns with the From domain.
- **MX** exists, for reply handling.
- **Domain age and history:** warn on domains younger than about 30 days *(Judgment)*.
- **Separate sending domain:** recommend one for cold outbound, so the primary domain's reputation is protected. Gmail's bulk status is counted per primary domain.

**Ramp and caps.** All defaults below are *(Judgment)*: they are conservative industry practice, not provider rules. Provider hard limits are 2,000 a day per Google Workspace user and 10,000 recipients a day on Exchange Online.

| Parameter | Default | Notes |
| --- | --- | --- |
| New-mailbox ramp | 10/day in week 1 → 20 → 30 → 40 | Raise only if bounce and complaint signals stay clean |
| Cold cap per mailbox | 40/day; hard ceiling 50/day | Spread volume across mailboxes, not up a single one |
| Send window | Recipient's business hours, Mon–Fri | Randomized gaps of 2–8 minutes between sends |
| Per recipient-domain throttle | ≤ 5 an hour per sending domain | Avoids bursts into one corporate MX |
| Open tracking | Off by default | Apple Mail Privacy Protection makes opens unreliable, and pixels hurt placement |
| Link tracking | Off by default; custom tracking domain if on | Shared tracking domains get flagged |
| Unsubscribe | `List-Unsubscribe` + `List-Unsubscribe-Post` (RFC 8058) on every sequence email, plus a plain-text opt-out line | Honour it within minutes; Gmail and Yahoo require 48 hours / 2 days |

**Health signals → circuit breakers.**

| Signal | Source | Warn / slow | Pause |
| --- | --- | --- | --- |
| Hard bounces | NDRs parsed from the mailbox | > 2% of the last 100 sends | > 5%, or 3 in a row |
| Spam rate (domain) | Google Postmaster Tools API (customer verifies the domain) | ≥ 0.10% | ≥ 0.30% (Gmail's ceiling) |
| Negative replies | Reply classifier ("stop", "spam", legal threats) | > 3% of replies | > 8% |
| Provider throttling | 4xx/5xx from the Gmail API or Graph, `550 5.7.515` | Any | Repeated within 24 hours |
| Inbox placement | Optional seed tests (GlockApps API) | < 70% inbox | < 50% inbox |
| Token revoked | OAuth refresh failure | — | Immediately (state: disconnected) |

```mermaid
stateDiagram-v2
  [*] --> Connected: OAuth granted
  Connected --> Verifying: DNS + MX checks
  Verifying --> Blocked: SPF/DKIM/DMARC fail
  Blocked --> Verifying: user fixes DNS
  Verifying --> Ramping: checks pass
  Ramping --> Healthy: ramp complete, signals clean
  Ramping --> Throttled: warn threshold
  Healthy --> Throttled: warn threshold
  Throttled --> Healthy: 7 clean days
  Throttled --> Paused: pause threshold
  Healthy --> Paused: pause threshold
  Paused --> Ramping: manual review + cooldown
  Connected --> Disconnected: token revoked
  Healthy --> Disconnected: token revoked
  Disconnected --> Connected: re-auth
```

**Hosted-platform abuse controls** (Section 9.3):

- **Verification before first send:** business email, domain verification, a payment method, and an acceptable-use acknowledgement.
- **New-workspace limits:** total cold sends a day capped at 100 for 14 days.
- **Tenant-level breaker:** pause all sending if more than 30% of a tenant's mailboxes are paused.
- **SES newsletter tenants:** pause a tenant before it can push the shared account toward SES's review levels. Start at 4% bounces or 0.08% complaints *(Judgment; SES reviews accounts at roughly 5% bounce and 0.1% complaint rates, Verify)*.

### 13.6 Sequence engine on Trigger.dev

**Step types:**

- email, as a new thread or a reply in the thread;
- wait;
- condition (replied, clicked, stage, field);
- manual LinkedIn task, manual call task, generic task;
- webhook;
- agent research step (eve gathers context before a send);
- later: SES send, social post, BYO-telephony call.

**Mechanics:**

- One enrollment state machine per person per sequence.
- Each step is a delayed run with idempotency key `enrollmentId:stepIndex`.
- A per-mailbox token bucket lives in Postgres, using row locks on `mailbox.sent_today`, so concurrent workers can't oversend.
- Sends go through the `mailAuth` adapter **[Oct 29]**. At launch it calls Composio's Gmail and Outlook send tools. After the switch (15.9) it calls the Gmail API `users.messages.send` (with `threadId` for follow-ups) or Microsoft Graph `sendMail` directly. Either way, store the `Message-ID` and `In-Reply-To` headers so replies thread correctly.
- **Reply detection.** At launch, Composio's new-message triggers deliver replies in about 40–75 seconds at $0.003 per event. After the switch, detection is push, not polling:
  - **Gmail:** `users.watch`, which publishes to a Pub/Sub topic and needs renewing roughly every 7 days *(Verify)*.
  - **Microsoft Graph:** change-notification subscriptions, which also expire and need renewing *(Verify the maximum lifetime)*.
  
  A scheduled task renews both. Fall back to a history sync every 15 minutes.

```mermaid
sequenceDiagram
  autonumber
  participant TD as Trigger.dev
  participant C as packages/core
  participant RL as Mailbox rate limiter (Postgres)
  participant G as Gmail API / Graph
  participant WH as Push webhook (web)
  participant AI as eve classifier
  TD->>C: runStep(enrollment, step)
  C->>C: can(system on behalf of owner) + suppression + jurisdiction + mailbox state
  C->>RL: reserve slot (window, cap, jitter)
  RL-->>C: slot at T
  C->>G: send (threadId, List-Unsubscribe headers)
  G-->>C: messageId
  C->>C: write message, usage_event, schedule next step
  G-->>WH: push: new message in thread
  WH->>C: ingest reply → thread → person → deal
  C->>AI: classify (interested, not now, unsubscribe, OOO, bounce)
  AI-->>C: label + suggested next action
  C->>C: stop enrollment / suppress / create task / draft follow-up
  Note over C: Zero pushes thread, deal and task changes to every open tab
```

### 13.7 Prospecting and enrichment waterfall

```mermaid
flowchart TD
  IN["Input: company domain, or person + company,<br/>or a natural-language brief"] --> CACHE{"Fresh value in<br/>provenance cache?"}
  CACHE -->|yes| OUT
  CACHE -->|no| P1["Provider 1<br/>(customer key)"]
  P1 -->|miss| P2["Provider 2"]
  P2 -->|miss| P3["Provider N"]
  P1 -->|hit| VER
  P2 -->|hit| VER
  P3 -->|hit| VER
  P3 -->|miss| NF["Not found → task or manual research"]
  VER{"Verifier<br/>(ZeroBounce, NeverBounce,<br/>Bouncer, Reacher)"} -->|valid| OUT["Write fields + provenance<br/>(provider, retrieved_at, expires_at)"]
  VER -->|risky / invalid| NF
  OUT --> EMB["Embed for pgvector search"]
  OUT --> USE["usage_event:<br/>data credit, or BYOK = $0"]
```

**Provider vetting checklist.** A provider must pass all of these before an adapter ships:

1. **Sourcing.** No logged-in LinkedIn scraping, browser-extension harvesting or fake accounts.
2. **Legal posture.**
   - It has an EU representative or establishment if it processes EU data.
   - It publishes how it meets GDPR Art. 14 notice duties.
   - Note its enforcement history. Italy fined Lusha €2M in July 2026, and CNIL fined KASPR €240K.
3. **Terms.** The customer may store the results in their CRM; check any re-sale or caching limits.
4. **API.** Rate limits, pricing per match, batch endpoints and webhook callbacks.
5. **Accuracy.** Run a sample test against a known list (bounce rate after verification).

**Candidates to evaluate first** *(from Section 21; not yet vetted)*:

| Use | Candidates |
| --- | --- |
| Email and phone finders | Hunter, Findymail, Prospeo (API only, not its Sales Navigator export), LeadMagic, Dropcontact (EU, algorithmic, no database), People Data Labs |
| Enterprise customer keys | Apollo API, ZoomInfo, Cognism |
| People at a company, by job title **[Nov 1]** | People Data Labs (person search), Apollo people search on the customer's key, Hunter domain search. For each, check where its job titles come from |
| Verifiers | ZeroBounce, NeverBounce, Bouncer; Reacher (self-hostable) |
| Company and web research | Exa, Tavily, Firecrawl, BuiltWith, Store Leads, Crunchbase |

**Brief-style search** (from 5.3):

1. Parse the brief into structured filters plus an embedding query.
2. Retrieve candidates with pgvector, combined with the filters, over existing records.
3. Optionally search the web for net-new entities (Exa or Tavily on the customer's key).
4. An LLM scores each match and records a rationale.
5. Save the result as a list, with the score and rationale stored per entry.

**Data minimization** (CNIL, October 2026): if a guessed or enriched address never gets a first contact within N days, expire it. The default is 90 days *(Judgment)*.

**[Nov 1] Role resolution: from a company to the right person.** Signals (13.12) return companies, but plays email people. Role resolution turns "Acme just raised a Series A" into "Acme's CTO":

1. Take the company's domain and the play's target job titles (for example CTO, VP of Engineering, founder).
2. Ask the people-at-company providers on the customer's keys, in waterfall order.
3. Keep only people whose title matches, and store where each title came from in `provenance`.
4. If no vetted provider returns a match, create a task for a user ("find the CTO at Acme") instead of guessing. Looking someone up by hand on LinkedIn is fine; storing scraped LinkedIn data is not (7.3).
5. Continue with email finding and verification, as in the waterfall above.

### 13.8 eve agent design

**[Nov 1] Naming.** The agent's name in the product is **Kyla** (Kyla doc). **eve** is the runtime Kyla runs on. Sections written before November 1 say "eve" for both; in anything a customer sees, read it as Kyla.

**Tools.** eve's tools are the same oRPC procedures that the public MCP server exposes, so there is one permission model. They include:

- `search_records`, `get_record`, `create_record`, `update_record`;
- `enrich`, `research_company`;
- `draft_email`, `enroll_in_sequence`, `create_task`;
- `summarize_thread`, `classify_reply`;
- `run_brief_search`;
- **[Oct 31]** play tools: `create_play`, `update_play`, `pause_play`, `list_plays`, `get_play_stats`, `add_variant`, `retire_variant`, `approve_candidates` (13.12);
- **[Oct 31]** document tools: `attach_document`, `extract_document` (13.13);
- **[Nov 1]** `save_icp` and `preview_play` (13.15, 13.12); `draft_linkedin_post` (13.18). Suggestions are created only by the scheduled job in 13.17, never by a chat session or by inbound email.

**Autonomy levels** are set per workspace, per tool family:

| Level | What eve may do | Default for |
| --- | --- | --- |
| Suggest | Draft only; nothing leaves the workspace | New workspaces |
| Approve | Executes after a human approves each action in the unibox | Email sends, enrollments |
| Auto within limits | Executes inside a budget, daily caps, an allowed-sequences list and suppression/jurisdiction rules | Research, enrichment, CRM updates |

```mermaid
flowchart TD
  P["eve proposes action"] --> C1{"can(agent onBehalfOf user)"}
  C1 -->|no| D["Reject + explain"]
  C1 -->|yes| C2{"Policy: autonomy level,<br/>budget, caps, suppression,<br/>jurisdiction"}
  C2 -->|blocked| D
  C2 -->|needs approval| Q["Approval card in unibox"]
  Q -->|approved| X["core write"]
  Q -->|edited| X
  Q -->|rejected| L["log feedback"]
  C2 -->|auto allowed| X
  X --> A["agent_action + audit_log + cost ledger"]
  A --> Z["Zero shows result live"]
```

**Cost transparency.** Every model call writes its tokens and cost to the ledger, priced from the provider's price table. The UI shows cost per session, per lead and per booked meeting.

**Data handling for Gmail and Outlook content** (Section 16.3):

- Use it only for user-facing features.
- No cross-tenant training.
- BYOK providers configured for zero retention where offered.
- Minimize the email content and personal data sent in prompts.

**AI disclosure.**

- A workspace setting appends a disclosure when eve sends or replies autonomously.
- Every autonomous send is tagged in the audit log.
- The default is on for the Auto level *(Judgment; see Section 16.4)*.

### 13.9 Unibox and mailbox sync

**Sync scope** *(Judgment)*: data minimization, and Google's Limited Use policy favours a narrow scope. Sync only:

- threads that openlangen started;
- threads with known CRM contacts;
- threads in labels or folders the user opts in.

**Mechanics:**

- Incremental sync uses Composio triggers and fetch tools at launch, then the Gmail History API and Graph delta queries after the switch (15.9).
- Each thread links to its person, company and deal.
- The classifier sorts replies into Interested, Not now, Referral, Unsubscribe, OOO and Bounce.
- Inbox zero happens on the record, not in Gmail.

### 13.10 API, MCP and webhooks

- **oRPC router.** It is the single contract. It generates an OpenAPI spec for the public API, and the MCP server exposes the same procedures as tools.
- **Auth:**
  - session cookie for the app;
  - workspace API keys with permission sets for integrations;
  - OAuth for MCP clients.
- **Outbound webhooks.** Signed with HMAC; retries and a dead-letter queue run on Trigger.dev. Events: `record.*`, `deal.stage_changed`, `message.received`, `enrollment.*`, `mailbox.state_changed`. **[Oct 31]** Also `play.*`, `candidate.batch_ready`, `variant.winner_proposed` and `document.attached`.
- **Limits and versioning.** Rate limits per key and per workspace; versioned paths (`/v1`).

### 13.11 Security and tenancy

| Area | Design |
| --- | --- |
| Tenant isolation | `org_id` on every row; `can()` on every write; Zero queries scoped by the `orgId` claim in the JWT. Optionally Postgres RLS as defense in depth for the API role *(Verify interaction with zero-cache's replication role)*. **[Nov 1]** An agency login can belong to several client workspaces, but each Zero token still carries one active `orgId`; numbers across clients come from a server-side summary (13.16) |
| Secrets | OAuth refresh tokens and BYOK keys are envelope-encrypted (AES-256-GCM, with a per-org data key and the KEK in a KMS on hosted, or an env secret for self-host). Never in the Zero schema; decrypted only in server, job and eve processes |
| Sessions | Short-lived JWTs (≤ 15 minutes) for Cloud Zero; strict CSP; same-site cookies |
| Agent sandbox | **[Oct 29]** Model-written code runs in a per-session Vercel Sandbox with no network by default *(Verify eve's sandbox integration on Vercel)* |
| Audit | Append-only `audit_log` covering every agent action, permission change and export. Hosted Enterprise adds SIEM export and ≥ 90-day retention |
| Data rights | Full workspace export (JSON + CSV); person-level erasure that also writes a suppression entry (so the person is never re-imported); deletion SLA on cancellation |
| Supply chain | Pinned dependencies, an SBOM per release, signed release tags *(Proposal)* |

### 13.12 Plays: the main object [Oct 31] *(Proposal)*

**Why plays.** openlangen has many modules (Section 2). A new user should meet one idea first, not all of them. Origami shows the idea works (5.5).

**Definition.** A play is one repeatable way of finding and contacting customers. It answers five questions:

| Field | Question it answers | Example (wepair.works, Section 10) |
| --- | --- | --- |
| Audience | Who do we reach? | Founders and CTOs at US startups with 5–50 engineers |
| Signal | Why reach them now? | A seed or Series A round announced in the last 60 days |
| Daily quota | How many new people per day? | 15 |
| Sequence and variants | What do we send, and which versions do we test? | 3 emails. Variant A leads with founder-led vetting; variant B leads with time-zone overlap |
| Autonomy | What may eve do without asking? | Finding and research: automatic. Sending: a user approves each daily batch |

**Home screen and modules.**

- The navigation shows three things: **Plays**, **Unibox** and **Deals**. People, companies and lists sit one click away under **Records**.
- Every other module (newsletters, journeys, forms, content engine, client workspaces, telephony) is **off by default**. Settings → Modules switches each one on, and only then does it appear in the navigation. On hosted, switching on a paid module starts its fee (15.3).
- Agents and power users still reach everything through the CRM views and the MCP server (13.10).

**Built from existing parts.** Plays don't add a new engine. They bundle what is already designed:

| Part of a play | Built on | Section |
| --- | --- | --- |
| Audience | Brief-style search plus filters | 13.7 |
| Signal | New signal sources, stored as `signal_event` rows with provenance (below) | 13.12 |
| Daily quota | One scheduled Trigger.dev task per running play | 3.1, 13.6 |
| Sequence | The sequence engine, plus variant support (below) | 13.6 |
| Autonomy | eve's autonomy levels, set per play instead of only per workspace | 13.8 |

**Data model.**

```mermaid
erDiagram
  ORGANIZATION ||--o{ PLAY : runs
  PLAY ||--|| SEQUENCE : uses
  PLAY }o--o{ MAILBOX : "sends from"
  PLAY ||--o{ PLAY_VARIANT : tests
  PLAY ||--o{ PLAY_CANDIDATE : finds
  PERSON ||--o{ PLAY_CANDIDATE : "found as"
  COMPANY ||--o{ SIGNAL_EVENT : has
  PLAY_CANDIDATE }o--o| SIGNAL_EVENT : "triggered by"
  PLAY_VARIANT ||--o{ ENROLLMENT : "assigned to"

  PLAY {
    uuid id PK
    uuid org_id FK
    text name
    text status "draft | running | paused | archived"
    text audience_brief
    jsonb filters
    text signal_type "none | funding | hiring | visitor | custom"
    jsonb signal_config
    int daily_quota
    int recontact_days "default 180"
    uuid sequence_id FK
    text find_autonomy "approve | auto"
    text send_autonomy "suggest | approve | auto"
    uuid icp_profile_id FK
    jsonb target_titles
  }
  PLAY_VARIANT {
    uuid id PK
    uuid play_id FK
    text label
    text angle
    text status "testing | winner | retired"
  }
  PLAY_CANDIDATE {
    uuid id PK
    uuid play_id FK
    uuid person_id FK
    uuid signal_event_id FK
    numeric score
    text rationale
    text state "found | excluded | approved | rejected | enrolled | expired"
    text excluded_reason
  }
  SIGNAL_EVENT {
    uuid id PK
    uuid company_id FK
    text type "funding | hiring | visitor | custom"
    date occurred_on
    text summary
    text source_url
    text provider
    timestamptz retrieved_at
  }
```

`enrollment` gains `play_id` and `variant_id`, so every send and reply can be traced to a play and a variant.

The two autonomy fields mean:

- **`find_autonomy`:** `auto` runs the daily search and enrichment without asking; `approve` asks before spending enrichment lookups.
- **`send_autonomy`:** `approve` sends the daily batch to the unibox for a click; `auto` enrolls found people directly, inside the caps; `suggest` only drafts.

**Onboarding: from a website to draft plays.**

1. The user enters the company's website.
2. openlangen fetches the homepage and the pages it links to with a plain server fetch. No provider key is needed.
3. eve proposes two or three draft plays, each with an audience, a signal and a first sequence. The model call uses the workspace's BYOK key or the one-time trial credit (15.3). **[Nov 1]** Before proposing, Kyla offers a starter template and asks the ICP questions the website doesn't answer (13.15).
4. The user edits and approves the drafts.
5. Nothing sends until at least one mailbox passes the domain checks (13.5).

Target: from website URL to an approved draft play in under 10 minutes, the time Origami advertises.

**[Nov 1] Play preview.** Before a play starts running, it shows a dry run:

- 20 sample people the play would find today, each with its signal and rationale;
- the expected number of new people per week, after the exclusion rules;
- the expected provider spend per month on the customer's own keys, from each provider's price per match;
- the sending capacity of the play's mailboxes, and how many weeks the found people would last.

The preview spends real lookups on the 20 samples only, and says so. Its job is to make cost and volume visible before anything runs (pillar 3).

**Daily find loop.** Once a day, in the workspace's time zone, each running play runs these steps:

1. **Set today's quota.** Today's quota is the play's `daily_quota`, capped so the play never holds more found people than its mailboxes can email in the next 7 days. New mailboxes ramp from 10 to 40 sends a day (13.5), so capacity starts small.
2. **Search.** Run the audience brief and the signal source, and collect candidates. **[Nov 1]** When the signal returns companies, first apply the company-level exclusion rules (existing relationship, company cap, suppressed domain), then run role resolution (13.7) on the companies left, so no lookup is spent on an excluded company.
3. **Exclude.** Apply every rule in the table below. These rules run **before** enrichment, so no lookup is spent on someone who will be excluded. Rules that need an email address run again after enrichment.
4. **Enrich and verify** the remaining candidates through the waterfall (13.7).
5. **Score** each candidate, and write a rationale that says why this person and why now, citing the signal event.
6. **Hand over**, depending on the play's send autonomy:
   - **Approve:** a single batch card in the unibox ("15 new people for Round just closed: approve all, or review"). Approved people are enrolled; rejected people are stored as rejected.
   - **Auto within limits:** candidates are enrolled directly, inside the daily caps.
7. **Expire** found people who were never contacted, using the 90-day rule in 13.7.

**Exclusion rules.** A candidate is excluded when any rule matches. Each exclusion is stored on `play_candidate` with its reason, so users can see why someone was skipped.

| Rule | Excluded when | Default |
| --- | --- | --- |
| Suppressed | The person, the email address or the domain is on the suppression list, for any channel (13.4) | Always |
| Already in a sequence | The person has an active enrollment in any play or sequence | Always |
| Recently contacted | openlangen has an email to or from the person within the re-contact window, sent by any workspace mailbox or synced into the unibox | 180 days, set per play |
| Snoozed | The person replied "not now" and the snooze date hasn't passed | 90 days after the reply, editable per person |
| Existing relationship | The person's company has an open deal or a closed-won deal | Always, unless the play targets existing accounts |
| Claimed by another play | Another play found the same person recently | 30 days |
| Company cap | Too many people from the same company would enter this play in the same week | 2 per company per 7 days |
| Rejected before | A user rejected this person for this play | Always |
| Jurisdiction | The consent gate blocks the recipient's country (16.1) | Workspace policy |

**Message variants.**

1. **Variants differ by angle, not wording.** An angle is the reason the reader should care (for example "founder-led vetting" versus "time-zone overlap"). Wording changes per recipient already come from eve's personalization.
2. **At most two active variants per play.** The variant decides the angle of the first email; follow-ups keep the same angle.
3. **Assignment** is random, balanced per mailbox, and stored on the enrollment.
4. **Metric:** positive replies per delivered first email. A positive reply is one the classifier labels Interested or Referral (13.9). Opens aren't used.
5. **Winner rule:** no leader is shown until each variant has at least 300 delivered first emails. After that, a two-proportion test at 90% confidence decides. Below the minimum, the UI says "not enough data yet". *(Proposal; tune on Phase 1 data, Section 11.)*
6. **Who decides:** eve proposes a winner and a user confirms. The losing variant is retired, and the user can start a new challenger.

**Signals in Phase 1: funding and hiring.**

- **Funding:** recent rounds by stage, date, country and amount. Sources: the Crunchbase API on the customer's key, plus web search (Exa or Tavily) for announcements.
- **Hiring:** open job postings by role, stack, location and company size. Sources: careers pages and job boards through Firecrawl or Exa on the customer's key, plus one job-postings API still to be chosen (Section 11). **[Nov 1]** Check the public job-board APIs of applicant-tracking vendors (Greenhouse, Lever, Ashby) first *(Verify terms and coverage)*.
- **Where signals are stored:** each signal becomes a `signal_event` on the company record, with its date, source URL, provider and retrieval time. Messages can cite it (for example "saw you're hiring a senior Go engineer"), and the provenance rules in 13.7 apply.
- **Vetting:** every source passes the 13.7 checklist before its adapter ships.
- **Excluded:** job-change signals ("a senior engineer just left"), unless a provider passes the checklist without LinkedIn-derived data.
- **Later:** website-visitor signals stay in Phase 2 (Section 8).

**MCP tools.** The play tools in 13.8 are oRPC procedures, so the public MCP server exposes them too. A customer's own agent can say "start a play for Series A CTOs hiring Go engineers" in one call.

**Acceptance criteria:** epics E1.13–E1.16 in Section 18.2. **[Nov 1]** E1.17 covers role resolution and the play preview.

### 13.13 Deal documents [Oct 31] *(Proposal; Phase 2)*

**Scope.** Files attached to deal records: contracts, proposals, signed agreements, purchase orders and invoices.

**Out of scope.** Creating or sending invoices, collecting payments, running e-signature flows, and editing documents. (A Stripe invoice's paid status is shown read-only; see below.) Section 8 keeps ERP, accounting and invoicing out.

**How files arrive.**

1. **From synced threads, automatically.** When a message in a thread linked to a deal has an attachment of an allowed type, openlangen stores it on the deal. Only threads already in the 13.9 sync scope count, so Gmail and Outlook access doesn't widen.
2. **By forwarding.** Each deal has an inbound address such as `deal-<short-id>@<inbound domain>`. Users forward or BCC to it. Mail is accepted only from workspace members' addresses with passing SPF or DKIM. Inbound mail runs through SES receiving or Resend inbound *(Verify which fits both editions)*.
3. **By hand or by agent.** Upload on the deal page, or call `attach_document` over MCP.

Allowed types at launch: PDF, DOCX, PNG and JPG, up to 25 MB per file *(Proposal)*.

**What eve does.**

1. Classifies the file: contract, proposal, invoice or other.
2. Extracts fields. For a contract: counterparty, value, currency, term, start date, renewal date and whether it is signed. For an invoice: number, amount, currency and due date.
3. Proposes deal updates as an approval card, for example "Set the value to $48,000 and move the deal to Closed won?"
4. Never changes a deal's value or stage without approval by default.

Extraction runs on the workspace's BYOK model under the 13.8 data rules: zero retention where the provider offers it, and only the text needed.

**Integrations, not features.**

- **E-signature:** Documenso (open source) and DocuSign. Their status webhooks add events to the deal timeline (sent, signed, declined). "Signed" makes eve propose Closed won.
- **Payments:** Stripe. The deal shows an invoice's paid or overdue status, read-only.

**Storage.**

- Private object storage. Vercel Blob is the first candidate because the stack already runs on Vercel *(Verify private-file support and price)*.
- It adds one service to the environment contract (14.2) and the self-host bill of materials (14.3).
- On hosted, a storage meter covers it (15.3).

**Security and retention.**

- Access goes through `can()` on the deal. Files are served through signed URLs that expire within 15 minutes.
- Files are part of the workspace export (13.11).
- Files are deleted with their deal, and within 30 days of cancellation (16.5).
- Contracts can carry legal retention duties, so erasure requests that touch a contract need a legal-hold rule. Counsel to confirm (16.5).

### 13.14 Client results portal for agencies [Oct 31] *(Proposal; Phase 2, with agency workspaces)*

**What it is.** A read-only page per client workspace that an outbound agency shares with its client.

**What the client sees**, for a date range they choose, per play:

- emails sent, replies and positive replies;
- meetings booked;
- deals created and their value;
- optionally, the list of positive replies (names and companies), only if the agency switches it on.

**Access.**

- A **Client viewer** role, invited by email, scoped to one client workspace, read-only.
- Optionally, an expiring link for people without an account.
- `can()` enforces both, like every other read.

**Extras.** An optional weekly email with the same numbers, sent through Resend. The agency's name and logo appear on the page; a full white label (custom domain) is a later decision. **[Nov 1]** White-label levels and the "Powered by openlangen" line are in 13.16.

**Not included.** Tasks, tickets, project timelines, Linear or any other project-management integration; any view of other client workspaces; message content, unless the agency switches it on.

**Pricing.** Included in the $20 client-workspace module (15.3).

**Acceptance.** A client viewer can't reach any data outside their workspace, tested through `can()`. The portal's numbers match the agency's own view.

### 13.15 Onboarding: ICP interview, starter templates and the first run [Nov 1] *(Proposal; Phase 1)*

**Goal.** A new workspace gets from sign-up to its first approved batch of people in under 15 minutes, without help. The first emails go out the same day, within the mailbox ramp (13.5).

**The first run.**

| Step | What happens | Target time |
| --- | --- | --- |
| 1. Sign up | Email or Google sign-in, then one question: "What do you sell, and to whom?" | 1 minute |
| 2. Website | The user enters the company website; openlangen reads it (13.12) | 1 minute |
| 3. Starter template | Kyla proposes the closest starter template and shows what it sets up; one click applies it | 1 minute |
| 4. ICP interview | Kyla asks only the questions the website didn't answer (below) | 3 minutes |
| 5. Draft plays | Two or three draft plays, each with its preview (13.12) | 2 minutes |
| 6. Mailbox | Connect Gmail; the DNS checks run (13.5). If DNS fails, the user gets the exact records to add and can continue while they propagate | 3 minutes |
| 7. First batch | The first play's first batch arrives in the unibox for approval | 3 minutes |

Each step records when it starts and ends, so drop-off is visible per step (Section 20).

**The ICP interview.** Kyla asks at most five questions, and skips any the website already answers:

1. Who are your three best customers, and why?
2. Who signs the deal? (job titles)
3. What is a typical deal worth?
4. Who should never be contacted? (competitors, current clients, countries, company sizes)
5. Which countries do you sell into?

If the workspace imported a CRM (E1.2) with closed-won deals, Kyla also proposes a lookalike audience, for example: "Your last 12 won deals were companies with 20–80 employees that raised a Series A. Use that as the audience?"

The answers are saved as an `icp_profile`: one per workspace, and one per client workspace for agencies. Plays inherit its audience, job titles and exclusions, and can override them. When question 4 names people, domains or companies, those also go on the suppression list.

**Starter templates.** A starter template sets up a workspace for one kind of customer in one step. Applying it is a single change the user previews first and can undo. It contains:

- **Workspace settings:** vocabulary (for example "Deals" renamed "Engagements"), pipeline stages, record pages, saved views and the home page. These belong in the settings tree proposed in the Kyla doc; until that is merged, they are seeded rows in the existing tables.
- **Two or three play templates:** audience, signal, target job titles, two angles and a three-email sequence.
- **Reply rules for Kyla:** what to draft for each reply type (Interested, Not now, Referral).
- **Default autonomy levels** (13.8).

**Three at launch:**

| Starter template | For | Pipeline stages | Play templates |
| --- | --- | --- | --- |
| Founder-led SaaS | B2B SaaS startups selling to other businesses | Replied, Meeting booked, Demo done, Trial or pilot, Proposal, Closed won, Closed lost | Recent funding round; hiring for the team that would use the product; lookalike of best customers |
| Services firm | Staffing agencies, dev and design shops, consultancies winning clients | Replied, Discovery call, Scope agreed, Proposal sent, Contract signed, Closed lost | wepair's plays made generic: round just closed; live role or project; partner referrals (Section 10) |
| Outbound agency | Agencies running cold email for clients | Per client: Replied, Meeting booked, Meeting held, Opportunity, Closed | One play per client offer. The client results portal turns on with the client-workspace module (13.14, 13.16) |

Fundraising and recruiting templates stay in Phase 3. A recruiting template, when it comes, covers winning clients only (7.2).

**Showing less at first.** The home screen shows Plays, Unibox and Deals (13.12). Everything else stays hidden until switched on. Kyla suggests switching a module on only when the workspace's own data calls for it, for example newsletters once a few hundred people have opted in *(Judgment)*.

**Acceptance criteria:** epics E1.17 and E1.18 in Section 18.2.

### 13.16 Agency workspaces [Nov 1] *(Proposal; access model in Phase 0, product in Phase 2)*

**Structure.**

- An **agency workspace** is the parent. It owns the plan, the Stripe customer and the agency's staff.
- Each **client workspace** is a child. It has its own mailboxes and mailbox connections, suppression list, SES tenant, provider keys (its own or the agency's, set per client), plays, records and roles. Client data never mixes.
- `organization` gains `parent_org_id` (the agency) and `billing_org_id` (who pays).

**Access, settled in Phase 0.** Zero scopes every query by the `orgId` claim in the login token (13.11). The model:

- One login can belong to the agency workspace and to any number of client workspaces (Better Auth organizations; *Verify multi-organization membership and switching the active organization*).
- Each Zero token carries one active `orgId`. Switching client issues a new token, so a client view can never include another client's rows.
- The **agency home** ("all my clients") never syncs client records. It reads a server-side summary through oRPC: per client, approvals waiting, mailbox health, and this week's sends, positive replies and meetings.

This is decided in Phase 0 because changing what a token can see after launch touches every query.

**What agencies get in Phase 2.**

| Feature | What it does |
| --- | --- |
| Agency home | One screen across clients: approvals waiting, mailbox health, results this week. One click opens any client |
| Per-client spend caps | Client workspaces share the parent's allowances (15.3), so each client has its own cap per meter. One client can't use up the allowance of the others |
| Clone a client setup | Copy plays, sequences, the ICP profile and settings from one client to a new one. No people, companies, deals or messages are copied. Built on starter templates (13.15) |
| Client roles | **Client viewer:** sees the read-only results portal (13.14). **Client approver:** can also approve or edit a play's daily batch and its messages, for clients who sign off copy. Neither can see other clients |
| Usage statement | Per client, per month: units of each meter, module fees, and the provider spend recorded on the client's keys. Downloadable as CSV and PDF, so the agency can invoice its client |
| White label | Three levels, below |

**White-label levels.**

| Level | What changes | Price on hosted |
| --- | --- | --- |
| Logo | The agency's name and logo on the portal and the weekly client email | Included in the $20 client-workspace module |
| Portal domain | The portal on the agency's own domain (for example `results.agency.com`), with the "Powered by openlangen" line removed | To set by the 75% rule *(Proposal)* |
| Full app | The whole app under the agency's brand and domain | Later, only if agency interviews ask for it |

Self-hosted agencies can already rebrand everything: AGPL allows it, within the trademark policy (15.7). Hosted white label sells the domain, certificates and operations, not code.

**"Powered by openlangen."** Portals and weekly client emails carry a small line linking to openlangen, unless the agency pays to remove it. Every agency client sees it, which turns agencies into a distribution channel (12.4).

**Not decided: rebilling.** Whether openlangen charges the agency's clients directly, with the agency's markup, is decided after agency interviews (Section 11). Until then, agencies invoice their clients from the usage statement.

**Acceptance criteria** (Phase 2, 18.3):

- A user in client A's workspace can't read a single row of client B's, through the app, the API or MCP.
- The agency home shows the same weekly numbers as each client's own view.
- A client that hits its spend cap pauses only its own metered work.
- Cloning a client copies no person, company, deal or message.

### 13.17 Kyla suggestions and how they are measured [Nov 1] *(Proposal; Phase 1)*

**What already exists.** The Kyla doc defines a weekly job that reads aggregate numbers (never email bodies) and creates suggestions as drafts that a user must approve, with at most three open per workspace. Section 20 tracks approval rate and edit distance. Neither says whether an approved suggestion worked.

**Rule 1: every suggestion is tracked to a result.** Each suggestion is a `kyla_suggestion` row:

| Field | Meaning |
| --- | --- |
| `type` | angle, sequence step, send timing, mailbox, pipeline stage, view, or module |
| `evidence` | A snapshot of the numbers shown to the user when the suggestion was made |
| `status` | shown, approved, edited, dismissed (with a reason) or expired |
| `change_ref` | What the approval changed: a variant, a sequence version or a settings version |
| `metric` | The number it should move, for example positive replies per delivered first email |
| `baseline` | That number over the 28 days before the change |
| `result_14d`, `result_28d` | That number 14 and 28 days after the change, with the sample size |
| `verdict` | improved, no clear change, worse, or not measurable |

**Rule 2: outbound suggestions are tests, not switches.** A suggestion that changes what is sent, or when, is applied as a new variant next to the current version. It uses the variant engine and winner rule in 13.12. The result then comes from random assignment, not from comparing two different months. A user can still choose a straight switch; its verdict is then "not measurable".

**Rule 3: CRM-shape suggestions are measured by use.** A new stage, view or home-page block can't honestly be tied to meetings. Its verdict is based on use instead: was the view opened in the next two weeks, and did deals move through the new stage?

**What the customer sees.** A "Kyla's track record" panel per workspace: suggestions made, approved and dismissed and, for tested ones, the measured change with its sample size. Below the minimum sample it says "not enough data yet". It never shows a lift that wasn't tested.

**Launch scope (Phase 1).** The tracking table and the two suggestion types that exist at launch:

- **Variant winners** (13.12). These are already tests, so rule 2 applies from day one.
- **Pipeline stages and views suggested from reply types** (Kyla doc), measured by rule 3.

Sequence, timing and mailbox suggestions follow in Phase 2, as tests under rule 2.

**Acceptance criteria:** epic E1.19 in Section 18.2.

### 13.18 LinkedIn post and carousel drafts [Nov 1] *(Proposal; Phase 1, built last)*

**Why now.** Founder-led teams already post on LinkedIn by hand; wepair does (Section 10). Drafting from the workspace's own outbound data is cheap and needs no LinkedIn approval. **[Nov 1]** Origami's Content mode already drafts posts (5.5), so this is expected rather than a reason to switch; it stays cheap and last in Phase 1. Publishing still waits for the official API (Section 8).

**What it does.**

- Each week, Kyla drafts two or three LinkedIn posts for each person who switches this on.
- Each draft starts from the workspace's own results: a play's winning angle, the most common question in positive replies, or an objection that keeps coming back. The draft shows which data it used.
- Kyla can turn a post into a carousel: 5–8 slides rendered as a PDF, which LinkedIn accepts as a document post.
- The user edits the draft, copies the text, downloads the PDF and posts by hand, then marks the draft as posted.

**What it never does.**

- Publish, schedule or sign in to LinkedIn.
- Read LinkedIn profiles, feeds or analytics, or store LinkedIn member data (7.3).
- Quote a reply, or name a person or company from the replies. Drafts use patterns across replies, never their content, so no prospect's words or identity leave the unibox.

**Where it lives.** A **Posts** module, off by default (13.12). Each draft is a `linkedin_draft` row: author, text, carousel file, the data it used, and a status (draft, posted or discarded).

**Cost.** Included in the $50 plan; model use runs on the agent-action meter (15.3). The $15 content engine module covers later work: angle learning across channels, and publishing.

**Why it can't delay the wedge.** It is the last Phase 1 epic and is not part of the Phase 1 exit test. If the wedge slips, drafts slip.

**Acceptance criteria:** epic E1.20 in Section 18.2.

### 13.19 ICP reach page [Nov 1] *(Proposal; first layer in Phase 1, LinkedIn layers in Phase 2)*

**What it answers.** "How much of my ideal market have I reached, how is it responding, and what should I change?" There is one page per workspace (and per client workspace), built from the ICP profile (13.15) and its plays.

**Why it matters.** It is the clearest thing openlangen can show that Origami and LinkedIn-only tools don't *(Judgment)*. Origami reports results per campaign. LinkedIn analytics tools (Taplio, AuthoredUp, ConnectSafely, traxy) cover LinkedIn only; some of them rate how many people engaging with a post fit the ICP. openlangen holds the emails, the logged LinkedIn work and the deals in one place, so it can show reach across the whole market. No tool combining these was found, which doesn't prove none exists.

**Three layers.**

| Layer | What it shows | Where the data comes from | Phase |
| --- | --- | --- | --- |
| 1. Outreach | People and companies in the ICP reached by email and by LinkedIn steps logged by hand; replies, positive replies, meetings and deals; by week and by month | openlangen's own records: enrollments, threads, reply types, manual LinkedIn task steps (7.3) and deals | 1 |
| 2. LinkedIn presence | Personal follower growth and post reach (impressions, unique people reached, reactions, comments) by week. For a company page: the share of followers whose seniority, industry, job function, company size and location match the ICP | LinkedIn's official API, aggregate numbers only (16.3). Needs Community Management API approval | 2 |
| 3. LinkedIn network | How many of the user's 1st-degree connections fit the ICP, and how that grows each month | The user's own LinkedIn data download, uploaded by the user (any country), or the DMA portability API (EU, EEA and Swiss members only) (16.3) | 2, after counsel review |

**Market size and coverage.**

- Each ICP profile gets an estimated market size: how many people the play's search would match, from the people-search providers' result counts on the customer's keys (13.7).
- LinkedIn's ad audience-size tool is a second source, only if openlangen gets ad API access *(Verify)*.
- **Coverage** = people reached ÷ estimated market size.
- The page always labels the market size as an estimate and names its source.

**Example** (wepair's "Round just closed" play; the numbers are illustrative):

- **Market:** about 4,000 US founders and CTOs at seed to Series A startups that raised in the last 60 days.
- **Reached:** 1,200 by email (30%), plus 90 by LinkedIn steps logged by hand.
- **Positive replies:** 4.1% in the first month, 2.3% this month.
- **Meetings:** 31 so far, with the cost per meeting (pillar 3).
- **LinkedIn:** 140 new followers this month; 22% of company-page followers match the ICP's seniority and industry.

**What Kyla suggests from it.** The weekly suggestion job (13.17) reads these numbers and proposes one of four moves. Each is tracked as a suggestion until its result is known.

| Pattern | Suggestion |
| --- | --- |
| Coverage rising while the positive reply rate falls | Test a new angle, or widen the ICP (for example, add Series B) |
| Coverage low while the reply rate holds or rises | Send more: add a mailbox or raise the play's daily quota, within the ramp and caps (13.5) |
| Most positive replies come from one segment | Split that segment into its own play |
| The market is nearly covered | Pause the play and propose the next segment |

Kyla never raises sending limits by herself. Any change to volume needs a user's approval (13.8).

**Rules for LinkedIn data.**

- Layer 2 stores aggregate numbers only (counts and percentages), never who the people are.
- Layer 3 keeps counts only by default. The uploaded file is matched against the ICP profile, the monthly counts are saved, and the file is deleted. To measure growth between uploads, openlangen keeps one-way hashes of profile URLs, not names. Hashes still count as personal data under GDPR, so they follow the workspace's retention and deletion rules.
- A user can choose to keep the matched connections as a **LinkedIn network list**. It is used only for manual LinkedIn work (tasks): never enriched for email, and never enrolled in an email play *(Judgment; counsel to confirm the lawful basis, Section 11)*.
- openlangen never reads LinkedIn through a logged-in session, a browser extension or scraping (7.3).

**Data model.** `icp_reach_snapshot`: organization, ICP profile, play (optional), period (week or month), the market-size estimate and its source, people reached by email, people reached by LinkedIn steps, replies, positive replies, meetings, deals, and the LinkedIn aggregates. A weekly Trigger.dev task computes it; no new service.

**Acceptance criteria:** epic E1.22 (layer 1) in 18.2, and the Phase 2 list (layers 2 and 3) in 18.3.

## 14. Infrastructure and deployments [Oct 29]

This section was rewritten on October 29 and replaces the October 28 container-based version (Appendix C). The principle: one repo and one set of managed services, owned by either openlangen or the customer.

### 14.1 Deployment topologies

| Topology | Who runs it | Accounts | For | Notes |
| --- | --- | --- | --- | --- |
| **Hosted** | openlangen | openlangen's | Default; the $50 plan | Verified Google and Microsoft apps, SES tenants, backups, upgrades, SSO |
| **Self-hosted** | Customer | Customer's own: Vercel, Cloud Zero, PlanetScale, Trigger.dev, Resend, SES, Composio | Technical teams that want to own the deployment; evaluation | Same repo and code paths. The customer registers its own OAuth apps; Google's Internal type avoids verification for a single organization |
| **Dedicated** (later) | openlangen | openlangen's, separate per customer | Large agencies, Enterprise | Its own Vercel project, Cloud Zero instance and PlanetScale database; isolates reputation and noisy neighbours |
| **BYOC** (later) | openlangen operates | Customer's cloud accounts | Regulated Enterprise | Builds on Cloud Zero BYOC; needed if EU residency requires it (Section 11) |

Out of scope: on-premises, air-gapped and container installs. Docker is used only for local development.

### 14.2 Services and environment contract

Every service is reached through environment variables, so switching the account owner never changes code. The variable names below are illustrative *(Verify against each vendor's SDK)*.

| Service | Role | Hosted plan at launch | Self-host minimum | Environment variables |
| --- | --- | --- | --- | --- |
| Vercel | App, oRPC, MCP, Zero endpoints, webhooks; eve on Vercel World | Pro, 2 seats | Pro, 1 seat ($20) | Set by Vercel |
| Cloud Zero | zero-cache | Hobby → Professional (14.7) | Hobby ($30) | `ZERO_CACHE_URL`, Zero auth secret |
| PlanetScale Postgres | System of record, pgvector | PS-10 HA, eu-central-1 ($41) | PS-5 single ($5) | `DATABASE_URL` (pooled), `DATABASE_URL_DIRECT` (Cloud Zero only) |
| Trigger.dev Cloud | Jobs | Pro ($50 incl. $50 usage) | Free (Hobby $10) | `TRIGGER_SECRET_KEY`, `TRIGGER_PROJECT_REF` |
| Resend | Transactional email | Pro ($20) | Free tier | `RESEND_API_KEY` (or `SMTP_URL`) |
| Amazon SES | Newsletters, phase 2 | À la carte, one tenant per workspace | Pay as you go | `AWS_*`, `SES_REGION` |
| Composio | Long-tail integrations; mailboxes at launch | Pro ($29 incl. $29 usage) | Hobby, free (100K tool calls + 50K triggers a month) | `COMPOSIO_API_KEY` |
| Native mailbox OAuth (after the 15.9 switch) | Mailboxes, unibox | Verified apps, CASA | Optional: own app | `GOOGLE_CLIENT_*`, `MICROSOFT_CLIENT_*` |
| LLM and data providers | eve, enrichment | BYOK or managed AI | BYOK | Stored per workspace, encrypted (13.11) |

### 14.3 Self-host bill of materials

This table is the main reason to pick hosted, so publish it on the self-host page as it is *(Judgment)*. List prices as of October 2026; usage is extra.

| Account | Minimum (free tiers, no HA) | Production |
| --- | --- | --- |
| Vercel Pro (Hobby is for non-commercial use only) | $20 | $20 per seat |
| Cloud Zero | $30 (Hobby) | $30 (Hobby) |
| PlanetScale Postgres | $5 (PS-5 single) | $10 single (us-east-1); $41 HA in Frankfurt |
| Trigger.dev | $0 (Free) | $10 (Hobby) |
| Resend | $0 (Free) | $20 (Pro) |
| Composio (integrations and mailboxes) | $0 (Hobby: 100K tool calls, 50K triggers) | $0–29 (Pro once usage passes Hobby) |
| Amazon SES | Usage ($0.10 per 1,000) | Usage |
| LLM and enrichment keys | Usage | Usage |
| **Monthly total before usage** | **about $55** | **about $120 (US, single node) to $150 (EU, HA)** |

**Not in the table:**

- **Mailbox OAuth.** Composio's managed auth means no Google verification. A self-hoster that wants its own consent screen or narrower scopes needs its own app. That app needs CASA unless every user sits in one Google Workspace organization.
- **Microsoft admin consent** for `Mail.Read` in each tenant.
- **SES production access** (leaving the sandbox) for newsletters.
- **Upgrades.** Every migration has to follow the deploy order in 3.3.
- **[Nov 1] Setup help.** 14.9 describes the setup CLI, the health check and the mailbox reconnect flow.

Hosted is $50 a month with all of this done. That gap is the business model.

```mermaid
xychart-beta
  title "Monthly cost before usage, USD"
  x-axis ["Self-host min", "Self-host US", "Self-host EU HA", "Hosted plan"]
  y-axis "USD per month" 0 --> 160
  bar [55, 119, 150, 50]
```

### 14.4 Connection budget against PlanetScale's 25-connection default *(Proposal; Verify parameter names against Zero 1.8 and Cloud Zero docs)*

Every number below is a cap you set explicitly. Nothing should rely on library defaults.

| Consumer | Connection type | Cap | Setting |
| --- | --- | --- | --- |
| Admin / migrations / emergency | Direct | 3 | Reserved |
| Cloud Zero upstream (replication + sync reads) | **Direct** (`ZERO_UPSTREAM_DB`) | 4 | `ZERO_UPSTREAM_MAX_CONNS` |
| Cloud Zero CVR + change DBs | Pooled, or a separate small database | via pooler | `ZERO_CVR_MAX_CONNS`, `ZERO_CHANGE_MAX_CONNS` |
| Vercel functions (web, oRPC, Zero endpoints, MCP, eve tools) | Pooled | via pooler | Pool of 1–2 per function instance; instances scale out |
| Trigger.dev tasks | Pooled | via pooler | One client per run; close on exit |
| **Pooler server-side pool** | — | 18 | PgBouncer (transaction mode) pool size |
| **Total server connections** | | **25** | |

Serverless functions multiply client connections as they scale, so everything except Cloud Zero goes through PgBouncer. Raise the ceiling before you need it: a larger PlanetScale size, a raised `max_connections`, or Cloud Zero's CVR and change databases moved off the primary cluster. CI should fail if any service config lacks an explicit cap.

### 14.5 Environments and CI/CD

| Environment | Database | Sync | Jobs | App |
| --- | --- | --- | --- | --- |
| Local | Postgres in Docker | zero-cache in Docker | `trigger dev` | Local dev server |
| Preview (per PR) | Shared staging database; PRs with migrations skip previews | Staging Cloud Zero | Trigger.dev staging env | Vercel preview deployment |
| Staging | PlanetScale PS-10 single ($10 / $14 EU) | Cloud Zero Hobby ($30) | Trigger.dev staging env | Vercel |
| Production | PlanetScale PS-10 HA ($30 / $41 EU) → Metal | Cloud Zero Hobby → Professional | Trigger.dev production | Vercel |

**Schema deploy order, enforced in CI:**

```mermaid
flowchart TD
  PR["PR with migration"] --> L{"Migration lint:<br/>additive or destructive?"}
  L -->|additive: add column/table| M1["1. Apply migration"]
  M1 --> M2["2. Wait for replication:<br/>Cloud Zero sees new column"]
  M2 --> M3["3. Deploy API + server mutators"]
  M3 --> M4["4. Deploy client (Zero schema)"]
  L -->|destructive: drop/rename| D1["1. Deploy client that stops using it"]
  D1 --> D2["2. Deploy API that stops using it"]
  D2 --> D3["3. Apply drop migration"]
  L -->|mixed| SPLIT["Fail: split into<br/>expand and contract PRs"]
```

The same order ships to self-hosters as `openlangen upgrade`.

**CI gates:**

- typecheck and unit tests on `packages/core`;
- the Phase 0 "one write, four entry points" integration test;
- the migration lint;
- connection-cap check;
- an SBOM per release;
- a self-host smoke test: `openlangen setup` against fresh test accounts, then health checks.

### 14.6 Observability, backups and disaster recovery

- **Tracing.** OpenTelemetry across Vercel functions, eve and Trigger.dev tasks, with `orgId`, `actor.kind` and `agentSessionId` as span attributes.
- **Key metrics:**
  - replication lag (Postgres → Cloud Zero);
  - Cloud Zero connected clients and CVR size;
  - job failure rate;
  - sends per mailbox, and breaker trips;
  - SES bounce and complaint per tenant;
  - LLM spend per org.
- **Backups.** PlanetScale's managed backups cover the system of record *(Verify retention per plan)*.
  - Cloud Zero's replica is disposable; it rebuilds from Postgres.
  - eve's session state lives in Vercel World *(Verify retention and export)*.
- **Targets** *(Proposal)*: RPO ≤ 5 minutes (HA Postgres), RTO ≤ 1 hour. Publish both on a status page. Cloud Zero Professional carries an SLA; Hobby doesn't, so publish the RTO only after the move to Professional.
- **Drills.** Quarterly: a PlanetScale failover (a Phase 0 exit criterion), a Cloud Zero replica rebuild, and token-revocation storms.

### 14.7 Scaling path

| Stage | Trigger | Change |
| --- | --- | --- |
| Launch | < ~150 paying accounts *(Judgment)* | Vercel Pro; Cloud Zero Hobby; PlanetScale PS-10 HA; Trigger.dev Pro |
| Growth | ~150 paying accounts, the replica nearing 10 GB, or customers needing an SLA | Cloud Zero Professional; PlanetScale Metal; Trigger.dev concurrency add-ons ($10 per 50) |
| Scale | Noisy neighbours, residency or agency isolation | Dedicated deployments for large agencies and Enterprise; Cloud Zero BYOC where residency requires it |

### 14.8 Hosted cost baseline (launch scale)

Computed from list prices (October 28–29, 2026). Items marked "assumption" are placeholders to replace with real bills.

| Component | Monthly |
| --- | --- |
| Vercel Pro, 2 seats (includes $40 of usage credit) | $40.00 |
| Vercel usage beyond the credit: functions, eve's Workflow and Sandbox (assumption) | $60.00 |
| Cloud Zero Professional, production | $300.00 |
| PlanetScale PS-10 HA, eu-central-1 (arm) | $41.00 |
| Trigger.dev Pro (includes $50 of usage) | $50.00 |
| Resend Pro (50K transactional emails) | $20.00 |
| Composio Pro (includes $29 of usage) | $29.00 |
| Monitoring and error tracking (assumption) | $30.00 |
| Staging: Cloud Zero Hobby ($30) + PS-10 single, EU ($14) | $44.00 |
| **Total** | **$614.00** |
| Launch variant: Cloud Zero Hobby ($30) in production | $344.00 |

**Not included:**

- people and support;
- the Google CASA assessment (~$675–$4,500 a year), which starts with the switch in 15.9;
- SOC 2 (~$25–50K in year one);
- a domain, a status page and legal;
- usage that scales with customers (SES, managed AI, extra Trigger.dev runs and Vercel usage). Section 15 counts these as variable cost.

### 14.9 Setup CLI, health check and reconnects [Nov 1] *(Proposal)*

**Principle (9.2).** Self-hosting may cost more than hosted, but it must never fail for a reason the user can't see. The friction should be the number of accounts and the bills, never a broken setup.

**`openlangen setup`:**

1. **Asks for one token per vendor,** with a link to the page where each is created and the exact permissions it needs.
2. **Creates what it can through each vendor's API:** the Vercel project and its environment variables, the PlanetScale database with its pooler and a staging branch, and the Trigger.dev project. Where a vendor's API can't do a step (Cloud Zero may be one), it prints the manual step and waits *(Verify each vendor's API)*.
3. **Sends secrets straight to Vercel.** The only file it writes is an optional `.env.local` for local development.
4. **Deploys, runs migrations in the 3.3 order, creates the first admin and opens the app.**
5. **Is safe to re-run:** it detects what already exists and does only what's missing.

**Staged install.** Six accounts to start: Vercel, Cloud Zero, PlanetScale, Trigger.dev, Resend and Composio. SES is set up only when the newsletter module is switched on, and the customer's own Google and Microsoft apps only if they want them (14.3).

**`openlangen doctor`** checks every service and prints a plain fix for each failure:

| Check | Example of what it prints |
| --- | --- |
| Each environment variable is present and accepted by its service | "PlanetScale rejected `DATABASE_URL`: the password was rotated. Create a new one, then run `openlangen setup` again" |
| Database connections stay within the budget in 14.4 | "Trigger.dev tasks have no connection cap. Set one as shown in 14.4" |
| Cloud Zero's replication is current | "Replication is 40 minutes behind" with the likely cause |
| Trigger.dev tasks match the app's version | "Tasks are one version behind. Run `openlangen upgrade`" |
| Sending domains pass SPF, DKIM and DMARC | The exact DNS records to add |
| Mailbox connections are valid | Which mailboxes need reconnecting |

Workspace admins see the same checks in the app's settings, so a non-technical admin sees problems too.

**`openlangen upgrade`** applies schema changes in the 3.3 deploy order, refuses to skip a version, and runs `doctor` before and after.

**Mailbox reconnects.**

- `mailbox.state` gains `needs_reconnect` (13.4). It is set when the provider rejects the token or the user revokes access.
- Only that mailbox pauses. Its enrollments wait rather than move to another mailbox, so threads stay with the person who started them.
- The mailbox owner and the admins get an in-app banner and an email with a one-click reconnect link. After reconnecting, the paused sends resume inside the normal caps.
- **The 15.9 switch** from Composio to openlangen's own mailbox apps runs as one batch reconnect: every mailbox owner gets the link and a deadline, and Composio keeps working for each mailbox until it has moved.

**Opt-in telemetry.** Setup reports which step failed and why, with no customer data, so the most common failures get fixed first (Section 20).

**Acceptance criteria:** epics E0.8 and E1.21 in Section 18.

## 15. Pricing models and unit economics

### 15.1 What buyers will compare against (list prices, October 2026)

| Product | Entry / main tiers | Basis | Notes |
| --- | --- | --- | --- |
| Attio | Plus $35, Pro $79 per seat (annual); $44 / $99 monthly | Per seat + credits | Cold outreach is a non-use case |
| Close | $9 / $35 / $99 / $139 per seat (annual) | Per seat + telephony usage | Dialer is the moat |
| HubSpot Starter Customer Platform | $20 per seat; new-customer promo $7 annual / $10 monthly; 500 HubSpot Credits a month | Per seat + credits | |
| Twenty Cloud | Pro $9, Organization $39 per user | Per user | Open-source peer; billing basis unlabeled *(Verify)* |
| Pipedrive | $14 / $39 / $59 / $79 per seat (annual) | Per seat | |
| Instantly | Growth $47, Hypergrowth $97, Light Speed $358 a month (5K / 125K / 500K emails); unlimited mailboxes | Flat tiers by volume | Lead data sold separately |
| Smartlead | $39 / $94 / $174 monthly ($32 / $78 / $144 annual); 6K / 90K / 150K emails | Flat tiers by volume | Agency white-label |
| lemlist | Email $55, Multichannel $87 per user (yearly) | Per user | Automated LinkedIn steps |
| Apollo | $49 / $79 / $119 per user (annual) | Per user + credits | Data + sequences + dialer |
| Clay | Launch $185, Growth $495 (monthly, per FAQ); $167 / $446 headlines *(Verify)*. Free: 500 actions + 100 data credits | Actions + Data Credits; unlimited seats | BYO keys on all plans |
| beehiiv | Free to 2,500 subscribers; paid from ~$49–69 a month (yearly) *(Verify tier)* | By subscribers | |
| Huly | $0 / $19.99 / $99.99 / $399.99, unlimited users | Flat by storage | |
| GoHighLevel | $97 / $297 / $497 a month | Flat + usage wallet | Agency white-label |
| Origami **[Oct 31]** | Starter $99, Pro $199, Max $399 a month, with $165 / $330 / $660 of usage included | Flat plan + usage balance; unlimited team members | Contact data at cost (no markup, free when not found); includes LinkedIn senders (5.5). **[Nov 1]** Starter was listed at $29 earlier in 2026 and $49 in early October |

### 15.2 Pricing model options

| Option | How it works | Who does it | For | Against | Verdict |
| --- | --- | --- | --- | --- | --- |
| **A. Workspace fee + usage meters** | Flat base, unlimited seats; meters for records, sends, agent actions, lookups, tool calls | Clay (Actions + Data Credits) | Revenue tracks cost; seats are free; fair to small teams | Harder to predict for buyers | **Adopt [Oct 29]**: $50 base with included allowances, then a flat fee per 1,000 units |
| **B. Flat tiers with bundled volume** | Plans include allowances; overage beyond | Instantly, Smartlead | Predictable; easy to compare | Cliffs between tiers | **Partly [Oct 29]**: one plan carries the allowances; no tiers, so no cliffs |
| **C. Per seat** | Price × users | Attio, Close, HubSpot, Pipedrive | Familiar | Contradicts pillar 4; punishes adoption across the company | Reject |
| **D. Flat unlimited** | One price, unlimited use | The separate AI session's $50 idea | Simple | Variable costs; attracts abusive senders | Reject |
| **E. Prepaid wallet** | Customers top up credits for pass-through costs | Clay Data Credits, GoHighLevel wallet | No bad debt on variable costs; clear margins | Friction at top-up | **Drop [Oct 29]**: managed AI is a per-1,000 meter at a 75%+ margin, and data is BYOK only. Spend caps replace the wallet |
| **F. Per client workspace** | Agency base + fee per client workspace | GoHighLevel, Smartlead white-label | Matches agency economics | Needs workspace switching, roll-up billing | **Adopt as a module [Oct 29]**: +$20 per extra client workspace, sharing the parent's allowances (phase 2) |
| **G. Outcome-based** | Pay per qualified lead, conversation or resolution | HubSpot Breeze (~$1 per qualified lead, third-party), Agentforce (~$2 per conversation, third-party), Intercom Fin ($0.99 per outcome) | Aligns with value | Attribution disputes; hard for email-first | Not at launch; revisit for autonomous eve |
| **H. Commercial license / paid support for self-host** | Annual fee for a non-AGPL license or an SLA | Grafana, Cal.com EE | Captures AGPL-averse enterprises | Needs a CLA; community optics | Later (Section 11) |

### 15.3 Price book [Oct 29] *(Judgment; validate in ICP interviews)*

**The rule.** Every included allowance and every overage is sized to keep gross margin above 75%.

- Each meter's overage price is at least 4.7× its unit cost, which leaves 75% after Stripe's 3.6%.
- The $50 allowance is sized so that a customer who uses all of it still clears 75% once the fixed baseline is spread (15.5).

| | Community | Hosted | Enterprise |
| --- | --- | --- | --- |
| Price | $0, self-hosted on your own vendor accounts | **$50/month** | Custom |
| Seats | Unlimited | Unlimited | Unlimited |
| Sending mailboxes | Unlimited (own OAuth app) | Unlimited | Unlimited |
| Mailbox connections (Composio at launch, verified apps later), SES tenants, deliverability tooling, backups, upgrades | Bring your own; run them yourself | ✓ | ✓ |
| SAML SSO | Self-configure | ✓ | ✓ + SCIM |
| Audit-log retention | Self-managed | 90 days | 1 year+, SIEM export |
| Support | Community | Email | SLA, DPA addenda, dedicated deployment |

**Included in $50, and overage** (per month):

| Meter | Included | Overage | Unit cost *(estimate)* | Overage margin |
| --- | --- | --- | --- | --- |
| Records stored (people, companies, deals, custom) | 50,000 | $0.50 per 1,000 | ~$0.03 per 1,000: HA Postgres + Cloud Zero replica, ~10 KB per record incl. embedding *(assumption)* | 90% |
| Emails sent from connected mailboxes | 20,000 | $1.00 per 1,000 | ~$0.145 per 1,000 with own OAuth (Trigger.dev run + reply processing). ~$1.05 through Composio at launch (15.9) | 82% own OAuth; below zero through Composio |
| Agent actions, BYOK | 2,000 | $3.00 per 1,000 | ~$0.40 per 1,000: Vercel, Workflow and jobs *(assumption)* | 83% |
| Agent actions, managed AI | None (BYOK is the default; one-time trial credit) | $40 per 1,000 | ~$6.60 per 1,000: 80% Haiku 5.5 / 20% Sonnet 5.5, ~8K in + 1K out | 80% |
| Enrichment lookups (on the customer's provider keys) | 5,000 | $1.00 per 1,000 | ~$0.11 per 1,000 | 85% |
| Integration tool calls (Composio) | 2,000 | $2.00 per 1,000 | $0.30 per 1,000 | 81% |
| Document storage, phase 2 **[Oct 31]** | To set: an allowance in GB *(Proposal)* | To set: per GB-month, at least 4.7× unit cost | Object storage per GB-month plus egress *(Verify: Vercel Blob or an alternative)* | 75%+ by rule |

**Modules.** Each is a flat monthly fee. The code is open in every edition; modules are hosted billing units, not feature gates.

| Module | Price | Includes | Margin |
| --- | --- | --- | --- |
| Newsletters (phase 2) | $20/month | 25,000 broadcast emails on a managed SES tenant; then $1.00 per 1,000 | 83% at the full allowance; 85% on overage |
| Extra client workspace (agencies, phase 2) | $20/month each | Shares the parent plan's allowances; separate OAuth, suppression list and SES tenant. **[Oct 31]** Includes the client results portal (13.14). **[Nov 1]** Also per-client spend caps, cloning and client roles (13.16). Removing "Powered by openlangen" and a custom portal domain are a separate white-label fee *(Proposal)* | ~95% *(Judgment)* |
| Content engine (phase 2) | $15/month | Angle learning and LinkedIn drafting; model usage runs on the agent-action meters. **[Nov 1]** Drafting moves into the $50 plan (13.18); the module now covers angle learning across channels and, later, publishing | Platform cost only *(Proposal)* |
| Social publishing (phase 3) | $5 per channel/month | Through Postiz | *Verify Postiz API cost* |
| Telephony (phase 3) | $10/month | BYO Twilio, Telnyx or Plivo; your provider bills the minutes | Platform cost only |

**Rules:**

- **An agent action** is one eve step of up to about 10K tokens on the default models. Larger models or longer contexts count as several actions, so model choice can't break the managed-AI margin.
- **Spend caps** apply per meter. The default is $100 of overage until the first invoice is paid. Caps protect against bad debt and runaway agents.
- **Annual billing is 10% off.** Two months free would drop the full-allowance margin to about 74% at 200 accounts.
- **Sends run below target while mailboxes are on Composio.** Until the switch in 15.9, a send costs about $1.05 per 1,000. The $1 overage then loses money at 20% inbound, and heavy senders run at about 17% contribution margin. The price book is set for own-OAuth costs on purpose; 15.9 explains why.
- **There are no managed data credits.** Enrichment stays on the customer's provider keys. Buying data for customers at a 75% margin would price it above Clay.

**Who pays what** (list prices, monthly):

| Customer | Usage | Bill |
| --- | --- | --- |
| Solo founder | 3K sends, 10K records, 300 BYOK actions | $50 |
| 5-person team | 20K sends, 40K records, 2K BYOK actions, newsletters with 10K broadcasts | $70 |
| Heavy sender | 100K sends, 50K records, 3K BYOK actions, 10K lookups | $138 |
| Team on managed AI | 20K sends, 40K records, 2K managed-AI actions | $130 |
| Agency, 20 clients | 19 extra workspaces; 85K sends, 300K records, 15K BYOK actions, 30K lookups, 10K tool calls, newsletters with 100K broadcasts | $795 |

**The 5-person team test.** The team pays $70 a month. That compares with $580–627 for Attio Pro + Clay Launch (+ Instantly), and $495 for Close Growth.

```mermaid
xychart-beta horizontal
  title "5-person team, USD per month (list)"
  x-axis ["Attio Pro", "Close Growth", "Attio+Clay", "Attio+Clay+Instantly", "Wrangle.ai", "openlangen*"]
  y-axis "USD per month" 0 --> 1000
  bar [395, 495, 580, 627, 995, 70]
```

\* The openlangen figure is the 5-person team bill above: the $50 plan plus the newsletters module, with BYOK AI. The competitor bars are list prices from 5.4 and 15.1. Wrangle.ai is the starting price before credits.

### 15.4 Unit-cost inputs (list prices, October 28, 2026)

| Input | Price | Source |
| --- | --- | --- |
| Trigger.dev run invocation | $0.000025 per run ($0.25 per 10K) | trigger.dev/pricing |
| Trigger.dev compute, small-1x (default) | $0.0000338 per second | trigger.dev/pricing |
| Amazon SES, à la carte | $0.10 per 1K emails | aws.amazon.com/ses/pricing |
| Amazon SES, Essentials / Pro / Enterprise | $0.16 / $0.22 / $0.23 per 1K; fixed fee none / $105 / $500 per account per region per month | same |
| SES tenants | $0.005 per tenant per month + $0.005 per 1K emails | same |
| SES dedicated IP | Standard $24.95 per IP per month; managed $15 per month + $0.08 per 1K | same |
| Resend Pro | $20 per month for 50K; overage $0.90 per 1K | resend.com/pricing |
| Composio | Hobby free (100K tool calls, 50K triggers a month); Pro $29 incl. $29 usage, then $0.0003 per tool call and $0.003 per trigger event delivered **[Oct 29]** | composio.dev/pricing |
| Claude Haiku 5.5 / Sonnet 5.5 / Opus 5.5 | $0.10 / $0.50, $2 / $10, $4 / $20 per million tokens in / out (Haiku: prompts ≤ 100K) | platform.claude.com pricing |
| OpenAI, cheapest / flagship tier | $0.10 / $0.50 (gpt-6-luna); $2 / $10 (gpt-6.1-sol) | developers.openai.com pricing |
| Gemini 3.8 Flash | $0.75 / $3.75 until December 31, 2026; $1.50 / $7.50 from January 1, 2027 | ai.google.dev pricing |
| OpenAI text-embedding-3-small | $0.02 per million tokens | developers.openai.com |
| Stripe Billing | 0.7% of billing volume; cards 2.9% + 30¢ | stripe.com/billing/pricing |
| Vercel **[Oct 29]** | Pro $20 per seat a month, incl. $20 of usage per seat; Hobby is for non-commercial use only | vercel.com/pricing (via a third-party summary, *Verify*) |
| Cloud Zero **[Oct 29]** | Hobby $30, Professional $300, BYOC $1,000 + AWS a month | zero.rocicorp.dev/#pricing |
| PlanetScale Postgres **[Oct 29]** | PS-5 $5; PS-10 $10 single / $30 HA (us-east-1); $14 / $41 in eu-central-1 | planetscale.com/pricing |
| Trigger.dev plans **[Oct 29]** | Free; Hobby $10; Pro $50 (incl. $50 usage) | trigger.dev/pricing |

### 15.5 Margin model [Oct 29] *(Judgment)*

**Assumptions:**

- **Platform baseline:** $614 a month with Cloud Zero Professional, or $344 on Hobby (14.8). It is spread over N paying accounts.
- **Unit costs:** as in 15.3. Record storage and eve's per-action Vercel cost are estimates to measure in Phase 1.
- **Mailbox auth:** openlangen's own OAuth (option B in 15.9). For the Composio phase, see 15.9.
- **Payments:** Stripe Billing 0.7% + card 2.9% + 30¢ per invoice.

**Worst case: a $50 customer who uses every included unit.** Variable cost is $6.37.

| Paying accounts (N) | 50 | 100 | 150 | 200 | 500 | 1,000 |
| --- | --- | --- | --- | --- | --- | --- |
| Margin, Cloud Zero Professional | 58.5% | 70.8% | 74.9% | 76.9% | 80.6% | 81.8% |
| Margin, Cloud Zero Hobby | 69.3% | 76.2% | 78.5% | 79.6% | 81.7% | 82.4% |

**Typical customers.** Margins at N = 100 / 200 / 1,000, on Cloud Zero Professional:

| Customer | Bill | Variable cost | Margin |
| --- | --- | --- | --- |
| Solo founder | $50 | $1.06 | 81.4% / 87.5% / 92.5% |
| 5-person team | $70 | $7.17 | 77.0% / 81.3% / 84.9% |
| Heavy sender | $138 | $18.93 | 78.0% / 80.2% / 82.0% |
| Team on managed AI | $130 | $18.46 | 77.2% / 79.6% / 81.5% |
| Agency, 20 clients | $795 | $44.72 | 90.0% / 90.4% / 90.7% |

**What this tells us:**

1. **Every unit line clears 75%.** Only the fixed baseline pulls margin below target, and only at low account counts.
2. **Launch on Cloud Zero Hobby.** With Hobby, full-allowance customers clear 75% from about 85 paying accounts; with Professional, from about 155. Move up when the replica nears 10 GB or customers need an SLA.
3. **Margin rises with usage**, because every overage is priced at 4.7× cost or more. Heavy users are the most profitable, which is the reverse of flat unlimited pricing.
4. **The real costs are not in this table:** people, support, the CASA assessment, SOC 2 and abuse handling. Model them separately.

### 15.6 Metering and billing pipeline

```mermaid
flowchart LR
  W["core write<br/>(send, broadcast, action,<br/>record, data lookup)"] -->|same transaction| UE[("usage_event<br/>org, meter, qty,<br/>byok flag, cost_usd")]
  UE --> AGG["Trigger.dev hourly<br/>aggregator (idempotent)"]
  AGG --> MTR["Stripe Billing meters<br/>(Lago adapter later)"]
  AGG --> CAP[("spend caps<br/>per meter")]
  CAP -->|cap reached| STOP["Notify the owner,<br/>pause new work on that meter"]
  MTR --> INV["Monthly invoice:<br/>base + overage"]
  UE --> DASH["In-app usage + cost<br/>per lead / meeting (Zero, live)"]
```

**Rules:**

- **Usage events are written in the same transaction as the work**, so events are never double-counted or lost.
- **BYOK events carry the provider's `cost_usd`** for transparency. openlangen bills only its own meter.
- **A meter that reaches its spend cap** notifies the owner and pauses new work on that meter. Sequence steps already running finish.

### 15.7 Licensing, contributions and commercial options

**What AGPL-3.0 requires:**

- Unmodified use, internal or self-hosted, triggers no obligation to publish source.
- If someone **modifies** openlangen and lets users interact with it over a network, they must offer those users the modified source (§13).
- That applies to agencies hosting a modified version for clients. Unmodified hosting is fine.

**What buyers will ask:**

- Some enterprises ban AGPL outright; Google's internal policy says AGPL code "MUST NOT be used at Google." Keep a commercial-license path open (option H).
- Publish a licensing FAQ and a trademark policy covering the name and logo, separate from the code license. Plausible does this.

**Contributor terms:**

| Choice | What it does | Fits when |
| --- | --- | --- |
| DCO | Per-commit sign-off; contributors keep copyright | No dual licensing planned |
| CLA | Grants rights that allow relicensing or a commercial license (Grafana, Plausible) | Commercial licensing stays on the table |

Decide before accepting outside PRs (Section 11).

**Precedents:**

| Project | Licensing approach |
| --- | --- |
| Cal.com | AGPL + a commercial `/ee` folder (SSO, SAML, SCIM) |
| Twenty | AGPL core + separately licensed enterprise files |
| Plausible | AGPL + a CLA; Community Edition lags the cloud |
| Postiz | AGPL; no feature gating; self-hosters create their own platform apps. Closest to openlangen's "sell shared infrastructure" line |

### 15.8 Edition matrix

| Capability | Community (self-hosted) | Hosted |
| --- | --- | --- |
| CRM, sequences, unibox, eve, MCP, API, enrichment waterfall, journeys, forms, broadcasts | ✓ (all code) | ✓ |
| Infrastructure accounts **[Oct 29]** | Yours: Vercel, Cloud Zero, PlanetScale, Trigger.dev, Resend, SES, Composio (about $55–150/month before usage) | Ours, included in $50 |
| Mailbox OAuth | Composio managed auth on your Composio account, or your own app (Internal type avoids Google verification for single-org installs) | Composio at launch; openlangen's verified apps, with CASA maintained, after the switch (15.9) |
| Newsletter sending | Bring your own SES/SMTP | Managed SES tenants + deliverability monitoring |
| Social platform apps (phase 3) | Bring your own approvals | Pre-approved apps |
| Newsletter recommendation network | — | ✓ (cross-tenant by nature) |
| Backups, upgrades, monitoring | You run them | Managed; RPO/RTO published |
| SSO | Configure Better Auth yourself | SAML included; SCIM on Enterprise |
| Data residency | The regions your vendor accounts offer | EU where every vendor in the data path has an EU region (Section 11) |

### 15.9 Mailbox auth: Composio only vs own OAuth with CASA [Oct 29]

Sending mailboxes can connect two ways. The code supports both behind one `mailAuth` interface (3.3, seam 6). This section compares them as business options.

| | A. Composio only | B. Own OAuth with CASA |
| --- | --- | --- |
| Who owns the Google / Microsoft app | Composio (managed auth) | openlangen, in a separate Google Cloud project |
| Google verification and CASA | Composio's; nothing for openlangen | openlangen's: $675–4,500 a year, about two months, renewed every 12 months |
| Time to launch | Immediate | About two months for verification and CASA, plus building the Gmail and Graph adapters |
| Consent screen | Says Composio | Says openlangen |
| Gmail scope | Full mailbox (`mail.google.com/`), fixed | Our choice, e.g. `gmail.send` + `gmail.modify` |
| Google API quota | Shared across all Composio customers | Our own |
| Reply detection | Composio triggers, about 40–75 seconds | Gmail push (Pub/Sub) and Graph subscriptions, seconds |
| Mailbox content passes through | Composio (a subprocessor) | No one else |
| Cost per send | $0.0003 tool call + Trigger.dev run | Trigger.dev run |
| Cost per inbound message | $0.003 trigger event + processing | Processing |
| **Cost per 1,000 sends** (20% inbound) | **~$1.05** | **~$0.15** |
| Self-hosters | Composio's free Hobby tier covers small teams | Their own app; Google's Internal type avoids CASA for one Workspace organization |

#### Assumptions *(Judgment)*

- **Account mix** (profiles from 15.3): 45% solo founders, 30% 5-person teams, 10% heavy senders, 10% teams on managed AI, 5% agencies with 20 clients.
- **Inbound messages** (replies, bounces, out-of-office) equal 20% of sends, as in the October 28 model. At 10%, Composio's extra cost falls by about a third.
- **Fixed platform costs** (14.8): $344 a month on Cloud Zero Hobby below 150 accounts, $614 from 150. Option B adds CASA at $375 a month (the $4,500 Tier 3 package; Tier 2 is $56).
- **Payment fees:** Stripe Billing 0.7% + card 2.9% + 30¢ per invoice.
- **Three scenarios:**
  - **A1:** Composio with the 15.3 price book.
  - **A2:** Composio repriced to hold 75%: $50 includes 3,500 sends, then $5 per 1,000.
  - **B:** own OAuth with the 15.3 price book.
- **Not modelled:** engineering time, and churn caused by price. A2's revenue assumes nobody leaves.

#### Per customer, monthly

Contribution margin is after usage costs and payment fees, before fixed costs.

| Customer | A1 bill | A1 cost | A1 margin | A2 bill | A2 margin | B bill | B cost | B margin |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Solo founder | $50 | $3.76 | 88% | $50 | 88% | $50 | $1.06 | 94% |
| 5-person team | $70 | $25.17 | 60% | $152.50 | 80% | $70 | $7.17 | 86% |
| Heavy sender | $138 | $108.93 | 17% | $540.50 | 76% | $138 | $18.93 | 83% |
| Team on managed AI | $130 | $36.46 | 68% | $212.50 | 79% | $130 | $18.46 | 82% |
| Agency, 20 clients | $795 | $121.22 | 81% | $1,137.50 | 86% | $795 | $44.72 | 91% |
| **Average account (mix)** | **$110.05** | **$29.84** | **69%** | **$200.43** | **81%** | **$110.05** | **$8.60** | **88%** |

A2 usage costs equal A1's, because the usage is the same.

#### Revenue and profit, monthly

| Paying accounts | Scenario | Revenue | Usage costs | Payment fees | Fixed platform | Gross profit | Margin |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 25 | A1 Composio, 15.3 prices | $2,751 | $746 | $107 | $344 | $1,555 | 56.5% |
| 25 | A2 Composio, repriced | $5,011 | $746 | $188 | $344 | $3,733 | 74.5% |
| 25 | B Own OAuth + CASA | $2,751 | $215 | $107 | $719 | $1,711 | 62.2% |
| 50 | A1 Composio, 15.3 prices | $5,502 | $1,492 | $213 | $344 | $3,453 | 62.8% |
| 50 | A2 Composio, repriced | $10,021 | $1,492 | $376 | $344 | $7,809 | 77.9% |
| 50 | B Own OAuth + CASA | $5,502 | $430 | $213 | $719 | $4,140 | 75.2% |
| 100 | A1 Composio, 15.3 prices | $11,005 | $2,984 | $426 | $344 | $7,251 | 65.9% |
| 100 | A2 Composio, repriced | $20,042 | $2,984 | $752 | $344 | $15,963 | 79.6% |
| 100 | B Own OAuth + CASA | $11,005 | $860 | $426 | $719 | $9,000 | 81.8% |
| 200 | A1 Composio, 15.3 prices | $22,010 | $5,969 | $852 | $614 | $14,575 | 66.2% |
| 200 | A2 Composio, repriced | $40,085 | $5,969 | $1,503 | $614 | $31,999 | 79.8% |
| 200 | B Own OAuth + CASA | $22,010 | $1,721 | $852 | $989 | $18,448 | 83.8% |
| 500 | A1 Composio, 15.3 prices | $55,025 | $14,921 | $2,131 | $614 | $37,359 | 67.9% |
| 500 | A2 Composio, repriced | $100,212 | $14,921 | $3,758 | $614 | $80,920 | 80.7% |
| 500 | B Own OAuth + CASA | $55,025 | $4,301 | $2,131 | $989 | $47,604 | 86.5% |
| 1,000 | A1 Composio, 15.3 prices | $110,050 | $29,843 | $4,262 | $614 | $75,332 | 68.5% |
| 1,000 | A2 Composio, repriced | $200,425 | $29,843 | $7,515 | $614 | $162,453 | 81.1% |
| 1,000 | B Own OAuth + CASA | $110,050 | $8,603 | $4,262 | $989 | $96,197 | 87.4% |

```mermaid
xychart-beta
  title "Gross profit at 200 paying accounts, USD per month"
  x-axis ["A1 Composio, 15.3 prices", "A2 Composio, repriced", "B Own OAuth + CASA"]
  y-axis "USD per month" 0 --> 35000
  bar [14575, 31999, 18448]
```

#### What this tells us

1. **B overtakes A1 at about 18 paying accounts.** Composio's fees add about $21 per account a month at this mix, and CASA costs $375 a month. At 10% inbound the crossover moves to about 27 accounts; with a Tier 2 CASA it is about 3.
2. **A1 never reaches 75%.** It levels off near 68%, and heavy senders run at a 17% contribution margin.
3. **A2 holds 75% and shows the most revenue on paper, but that revenue is fragile.** It charges a heavy sender $540 a month, against $97 for Instantly's 125K-email plan, and an agency $1,137. Heavy senders and agencies make up 55% of A2's revenue, and they are the customers most likely to leave at those prices.
4. **Decision (October 29): A1 at launch, B from about 20 paying accounts.**
   - Launch on Composio with the 15.3 price book. Accept the lower margin while the account count is small; fixed costs dominate at that stage anyway.
   - Start Google verification and CASA at hosted beta. It takes about two months, so it should finish around the 20-account mark.
   - Then move hosted mailboxes to native OAuth with a guided reconnect. Self-hosters keep Composio as the default.
5. **Ask Composio for an Enterprise quote.** Trigger events at $0.003 are the largest part of A's cost. A lower trigger price moves the crossover, but it won't close the gap at volume.

## 16. Compliance, trust and legal

> **Not legal advice.** This summarizes regulators, statutes and law-firm commentary as of October 2026 so counsel can be briefed efficiently. Source types are noted: regulator, statute, law firm, vendor.

### 16.1 Cold B2B email rules by jurisdiction

| Jurisdiction | Cold B2B email without prior consent? | Key requirements | Recent enforcement |
| --- | --- | --- | --- |
| **US (CAN-SPAM)** | Yes: an opt-out regime, but no B2B exemption | <ul><li>Non-deceptive headers and subject.</li><li>Identify the email as an ad.</li><li>Valid postal address.</li><li>Working opt-out, honoured within 10 business days and kept working for 30 days.</li><li>Using a vendor doesn't shift liability.</li></ul> | Up to $53,088 per email (FTC) |
| **Canada (CASL)** | No, but **implied consent by conspicuous publication** works if the address is published with no "no CEMs" statement **and** the message relates to the person's role | <ul><li>The sender must **prove** the conditions (dated screenshot and URL).</li><li>Existing business relationship: 2 years after a purchase, 6 months after an inquiry.</li><li>Sender ID and unsubscribe, honoured within 10 business days.</li></ul> | Up to C$10M per business |
| **EU baseline (GDPR + ePrivacy)** | Depends on national ePrivacy law. GDPR legitimate interest (Art. 6(1)(f)) can cover direct marketing (Recital 47) | <ul><li>**Art. 14:** tell people about the processing, **including the data source**, at the first communication.</li><li>**Art. 21(4):** state the right to object explicitly and separately.</li><li>The right to object to direct marketing is absolute.</li><li>EDPB 1/2024: common industry practice ≠ reasonable expectations.</li></ul> | The ePrivacy Regulation was withdrawn (February 2025). The Digital Omnibus GDPR changes are **not law yet** (Council position October 21, 2026) |
| **France** | **Yes** for named professional addresses when the message relates to the person's job | <ul><li>Inform recipients and offer a free, simple objection.</li><li>**CNIL, October 16, 2026, on guessed addresses** (firstname.lastname@):<ul><li>legitimate interest case by case;</li><li>keep the address only if a first contact happens within a reasonable time;</li><li>an objection stops all further guessing.</li></ul></li></ul> | KASPR €240K (LinkedIn-sourced data; late, English-only Art. 14 notice). SOLOCAL €900K. 10 prospecting sanctions in 2025 |
| **Germany (UWG §7)** | **No, in practice.** Email advertising needs **prior express consent**, with no B2B distinction | Exception: existing customers, similar products, an opt-out offered at collection and in every email | Main risk is cease-and-desist letters (Abmahnungen) from competitors and associations |
| **Netherlands** | Consent by default; the exemption for professionals applies only where the details were **published for that purpose** | — | Whether named employee addresses qualify is unclear *(Verify with counsel)* |
| **Spain** | Prior request or express authorization (LSSI art. 21) | Existing-contract exception | B2B carve-outs claimed by vendors are *(Verify)* |
| **Italy** | Consent effectively required; an unsubscribe link doesn't cure a lack of consent | — | **Lusha fined €2M (July 2026).** Legitimate interest was rejected for a B2B contact database, GDPR was applied to a non-EU company, and Italian data had to be erased |
| **UK (PECR + DUAA 2025)** | **Yes** for corporate subscribers; **sole traders and partnerships count as individuals** | <ul><li>Identify yourself.</li><li>Free opt-out.</li><li>The DUAA commenced February 5, 2026 and raised PECR fines to £17.5M or 4% of turnover.</li><li>B2B consent rules were **not** extended.</li></ul> | Recent cases are mostly SMS |
| **Australia (Spam Act)** | No, but **inferred consent from conspicuous publication** (role-relevant, no refusal statement) | <ul><li>Accurate sender ID.</li><li>Unsubscribe honoured within 5 working days, with no login required.</li><li>Harvested lists are banned.</li></ul> | Lululemon AU$702,900 (2026) |

**Recipient gating in the sequence engine** *(Proposal; defaults per Section 11)*:

```mermaid
flowchart TD
  S["Next sequence step for person"] --> SUP{"On suppression list?<br/>(unsubscribe, objection,<br/>bounce, complaint)"}
  SUP -->|yes| STOP["Skip + close enrollment"]
  SUP -->|no| J{"Recipient jurisdiction<br/>(company country, domain TLD,<br/>or set manually)"}
  J -->|"Consent-first: DE (default on);<br/>IT, ES, NL, AU, CA (policy option)"| C{"Consent, exception or<br/>conspicuous-publication evidence<br/>recorded?"}
  C -->|no| BLOCK["Block (admin override with warning<br/>+ audit entry)"]
  C -->|yes| FIRST
  J -->|UK| UKST{"Sole trader or<br/>partnership?"}
  UKST -->|"yes: treat as individual"| C
  UKST -->|"no: corporate subscriber"| FIRST
  J -->|"US, FR professional,<br/>other opt-out regimes"| FIRST{"First contact?"}
  FIRST -->|yes| NOTICE["Insert notice block:<br/>who we are, data source (Art. 14),<br/>right to object (Art. 21(4)),<br/>postal address (CAN-SPAM)"]
  FIRST -->|no| SEND
  NOTICE --> SEND["Send with RFC 8058<br/>one-click unsubscribe"]
```

**Product requirements that follow** *(Judgment, from the table)*:

1. **Provenance per contact field:** provider, timestamp and source URL. GDPR Art. 14(2)(f) requires it, and the KASPR case turned on it.
2. **Jurisdiction field** on people and companies, with a default gating policy per country.
3. **First-contact notice block**, auto-inserted and editable, localized to the recipient's language. KASPR's English-only notice was a finding.
4. **Global suppression** per organization, across every channel and every workspace an agency owns for that client.
5. **CASL evidence capture:** screenshot, URL and timestamp when an address is taken from a public page.
6. **Generic vs named address** classification.
7. **Expiry of guessed or enriched emails** with no first contact (default 90 days).
8. **Data-subject requests:** export and erasure within the statutory deadline; erasure writes a suppression hash so the person isn't re-imported.

### 16.2 Mailbox-provider rules (summary)

See 3.4 for detail.

| Provider | Applies to | Must-haves |
| --- | --- | --- |
| Gmail | All senders; bulk = ~5,000+ a day to personal Gmail, counted per primary domain, permanent | <ul><li>All senders: SPF or DKIM, PTR, TLS, spam rate < 0.3%.</li><li>Bulk senders: SPF **and** DKIM, DMARC (`p=none` is fine) aligned, one-click unsubscribe plus a visible link, unsubscribes honoured in 48 hours.</li><li>Target spam rate < 0.1%.</li></ul> |
| Yahoo | Same model | SPF, DKIM, DMARC; RFC 8058 recommended; unsubscribes honoured within 2 days; < 0.3% spam |
| Outlook.com / Hotmail / Live | > 5,000 a day, since May 5, 2025 | SPF, DKIM, DMARC aligned; otherwise junked, then `550 5.7.515` |
| Google Workspace (as a sender) | Per user | 2,000 a day (1,500 for mail merge; 500 on trial) |
| Exchange Online (as a sender) | Per mailbox and tenant | 10,000 recipients a day, 30 messages a minute, plus a tenant external-recipient limit; "not suited" to bulk |

### 16.3 Platform rules for OAuth, mailboxes and LinkedIn

**Google**

- **Scope classes:**
  - `gmail.send` is **sensitive**: it needs verification, but no security assessment.
  - `gmail.readonly`, `gmail.modify`, `gmail.compose`, `gmail.metadata` and full `mail.google.com/` are **restricted**: verification plus a **CASA** security assessment.
- **CASA:**
  - Revalidated every 12 months.
  - Google assigns assurance level AL1 or AL2; these map to the old Tier 2 and Tier 3.
  - Assessors: TAC Security (Tier 2 from $675, Tier 3 $4,500, 1–4 weeks of lab time), Leviathan, DEKRA, Bishop Fox.
  - Budget about 2 months end to end.
- **Exemptions:** Internal Workspace apps, apps in testing, and personal-use apps with a user cap. This is what makes the self-hosted edition viable without CASA.
- **[Oct 29] Composio's managed auth is the other route.** Its verified app carries the restricted scopes, so openlangen needs no CASA while mailboxes run on it (15.9).
- **Limited Use policy:**
  - Data may be used only for prominent user-facing features.
  - No transfers except the listed exceptions (security, legal compliance, M&A).
  - No ads.
  - No human reading without consent.
  - **No use to train or improve AI models beyond that user's own personalized model.** Display the Limited Use disclosure in the app or on the website.

**Microsoft**

- **Publisher verification** is free. It requires a Partner One ID and a verified domain. Users can't consent to unverified multi-tenant apps registered after November 8, 2020.
- **The default consent policy now excludes `Mail.Read`, `Mail.ReadWrite`, `MailboxSettings.*` and calendars from user consent** (rollout from late October 2025), so **a tenant admin must approve** reply reading. `Mail.Send` is not on the excluded list.
- **Build:** a guided admin-consent link, plus a send-only fallback.

**LinkedIn**

- **The User Agreement bans scraping and automation:** bots, scripts and extensions that copy profiles, add contacts or send messages.
- **Enforcement:**
  - Proxycurl was sued and shut down; the permanent injunction required deleting the data and notifying its customers.
  - ProAPIs was sued in October 2025 over fake accounts.
  - HeyReach's executives were restricted (March 2026).
- **Official APIs:**
  - **Self-serve:** Sign In with LinkedIn (OIDC) and Share on LinkedIn (`w_member_social`).
  - **Approval required:** the Community Management API. Applicants must be a legal entity with a verified business email, privacy policy and Page admin verification. Access goes development tier → standard tier (with a screencast). A rejection means a new app.
  - **Analytics:** member post analytics, `r_member_postAnalytics`.
- **Restricted uses:**
  - **No using member data to find sales prospects, generate leads or enrich a CRM.**
  - No combining it with other data.
  - Storage limits: 24 hours for profile data, 48 hours for activity.
  - **No single profile managing multiple customers' accounts.**
- **Version pinning:** Marketing API versions sunset on a schedule; version 202510 sunsets October 15, 2026.
- **[Nov 1] What Composio's LinkedIn connection covers:** posting, comments, listing reactions, the member's own profile, company-page statistics, and ad targeting and audience-size tools. It has no personal post analytics, no personal follower counts and no connections (Appendix A.7).
- **[Nov 1] Personal-profile analytics** (part of the Community Management API, launched July 2025): daily follower counts and post statistics (impressions, unique members reached, reactions, comments, reshares). They don't say who those members are.
- **[Nov 1] Company-page analytics:** follower counts broken down by seniority, industry, job function, company size and location.
- **[Nov 1] Connections:** no standard API returns them. Every member can download their own data, which includes each connection's name, company, position and connection date. Members in the EU, EEA and Switzerland can also share their data with third-party apps through the DMA Member Data Portability API, with consent renewed yearly, under LinkedIn's additional terms for those programs *(Verify what those terms allow)*.

### 16.4 EU AI Act

- **Timing:**
  - The **Digital Omnibus on AI** (Regulation (EU) 2026/1744, published July 24, 2026) delays the high-risk rules to December 2027 (Annex III) and August 2028 (Annex I).
  - **Article 50 transparency still applied from August 2, 2026.** Article 50(2) marking has a grace period to December 2, 2026 for systems already on the market.
- **What Article 50 means for eve:**
  - **50(1), providers:** systems that interact with people must disclose that they are AI unless that is obvious.
  - The Commission's July 2026 guidelines (non-binding) treat **agents acting for a user, such as managing correspondence or negotiating,** as covered. They must disclose their artificial nature and on whose behalf they act, at the first interaction.
  - Whether a human-approved draft sent from the user's own mailbox counts is **unsettled**. Fully autonomous sending is the clearest case for disclosure.
- **Roles:**
  - openlangen is likely the **provider** of the agent system; customers are **deployers**; LLM vendors are GPAI providers.
  - The open-source exemption **does not** cover Article 50, so the AGPL release doesn't exempt eve.
- **Fines:** up to €15M or 3% of turnover (the lower of the two for SMEs).
- **Build:**
  - autonomy levels (13.8);
  - a disclosure setting, on by default for autonomous sends;
  - machine-readable marking metadata on agent-generated content where feasible;
  - an audit log of every agent action and approval.

### 16.5 GDPR operations for the hosted edition

- **DPA with SCCs.** The **EU–US Data Privacy Framework** still stands: the General Court upheld it on September 3, 2025, and an appeal to the CJEU is pending. Keep SCCs as the fallback; EU regions reduce dependence on either.
- **A public, dated subprocessor list with about 30 days' notice of changes.** It names the LLM providers used for managed AI. BYOK providers are the customer's own processors.
  - **[Oct 29]** The list starts with the deployment's own services: Vercel, Rocicorp (Cloud Zero), PlanetScale, Trigger.dev, Resend, AWS (SES) and Composio. Composio also processes mailbox content while mailboxes run on its managed auth.
- **Records of processing**, a DPIA template for customers running cold outbound, and a legitimate-interest assessment template for their use. *(Judgment: these are strong sales assets for EU buyers.)*
- **Retention:** messages and enrichment kept while the workspace is active; guessed addresses expire; deletion within 30 days of cancellation *(Proposal)*.

### 16.6 Trust roadmap

| Step | Cost and time (2026 market) | When *(Judgment)* |
| --- | --- | --- |
| Security page, subprocessor list, DPA, CAIQ-Lite answers (124 questions) | Internal time | Before hosted GA |
| Annual pen test | $5–15K (Drata) | Before CASA / first agency deals |
| Google CASA | ~$675–4,500 a year + about 2 months | **[Oct 29]** Start at hosted beta, to finish near 20 paying accounts. Composio's managed auth covers launch (15.9) |
| SOC 2 Type I → Type II | Audit $7.5–15K (Type I), $12–20K (Type II). Automation tools $7.5–15K a year (Vanta Essentials from $14K, Secureframe from $7.5K, Drata ~$15K, Sprinto from $9.5K). Year-one total ~$25–50K. Type II needs a 3–12-month observation window | When deals stall in security review |
| ISO 27001 | $15–50K in year one, then $6–12K a year; 6–10 months | When EU enterprise demand appears |

**Buyer expectations:**

- SOC 2 Type II from the last 12 months, or a bridge letter.
- SAML SSO and SCIM at the tier being bought.
- MFA enforcement; AES-256 at rest and TLS 1.2+ in transit.
- A named data region and deletion timeline.
- A breach-notification window; a status page with RTO/RPO.
- An audit log of at least 90 days, exportable to a SIEM.
- AI providers listed as subprocessors, with a clear "no training on your data" statement.

## 17. Questions businesses will ask, with answers

These sixty questions come from published buyer checklists, RFP templates and proof-of-concept guides for CRM and sales-engagement tools, plus questions specific to this product (Appendix A lists the sources). The answers state what openlangen does or plans to do. Anything not yet built says which phase delivers it. Keep this table current; it doubles as the security-questionnaire and sales FAQ source.

### A. Security and certifications

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 1 | Do you have a current SOC 2 Type II report? | Not at launch. Type I is planned once deals stall in security review, then Type II. Until then: a security page, CAIQ-Lite answers and a pen-test summary. Strict buyers can self-host | 16.6 |
| 2 | ISO 27001 / 27701? | Not yet; on demand from EU enterprise buyers | 16.6 |
| 3 | Is SAML SSO + SCIM included in our tier? | SAML SSO is included in the $50 plan; SCIM on Enterprise *(proposed)*. Self-hosters configure SSO in Better Auth | 15.3 |
| 4 | Can admins enforce MFA, set session timeouts, revoke sessions? | Yes, via Better Auth 2FA and session management, with org-level enforcement in admin settings (Phase 1) | 13.11 |
| 5 | How is data encrypted? | TLS in transit; encryption at rest from the managed database. OAuth tokens and BYOK keys are envelope-encrypted with AES-256-GCM and per-org data keys | 13.11 |
| 6 | Is there an admin audit log we can export to a SIEM? | An append-only audit log covers agent actions, permission changes and exports. 90 days on the hosted plan; 1 year+ and SIEM export on Enterprise | 13.11 |
| 7 | When was your last pen test? | An annual third-party test, before CASA and the first agency deals; summary under NDA | 16.6 |
| 8 | Will you complete our CAIQ / SIG? | CAIQ-Lite answers are published before hosted GA; the full CAIQ or a SIG on request | 16.6 |

### B. Privacy, GDPR and residency

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 9 | Where is our data stored and processed, including backups and LLM calls? | Hosted: Vercel functions in Frankfurt (fra1), PlanetScale eu-central-1 and SES eu-central-1. Cloud Zero, Trigger.dev and Composio regions are being confirmed (Section 11). LLM calls go to the provider you choose; with BYOK you pick the provider and region | 14.1 |
| 10 | DPA with SCCs? Do you rely on the DPF? | DPA with SCCs as standard. The DPF is used only where a US subprocessor is certified; EU regions minimize transfers where vendors offer them | 16.5 |
| 11 | Is the subprocessor list public, with notice of changes? | Yes: dated, with about 30 days' notice. It includes the LLM providers used for managed AI | 16.5 |
| 12 | Can we self-host to keep all data in-house? | Yes, in your own vendor accounts. The full product is AGPL-3.0 and deploys to your own Vercel, Cloud Zero, PlanetScale, Trigger.dev, Resend, SES and Composio accounts, so the data stays in accounts you control. On-premises installs aren't supported | 14.1 |
| 13 | How do you handle access and deletion requests? | Per-person export and erasure. Erasure also adds a suppression hash, so the person isn't re-imported | 16.1 |
| 14 | Do you record where each contact came from? | Yes: provenance per field (provider, timestamp, source URL), which GDPR Art. 14(2)(f) requires | 13.7 |
| 15 | Is there a global suppression list? | Yes, per organization, across every channel. Agencies get one per client | 13.4 |

### C. AI and data use

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 16 | Are our emails or prospects' replies used to train shared models? | No. There is no cross-customer training, and Gmail data is used only for user-facing features, per Google's Limited Use policy | 13.8 |
| 17 | Which LLM providers? Can we bring our own keys? | BYOK for Anthropic, OpenAI, Google and others through AI SDK providers. Managed AI uses providers listed as subprocessors | 13.8 |
| 18 | What does "human in the loop" mean exactly? | Three autonomy levels (Suggest, Approve, Auto within limits). Sending defaults to Approve | 13.8 |
| 19 | Can we set rules the AI can't override? | Yes. Deterministic policy checks run before execution: allowed sequences, caps, budgets, suppression, jurisdiction and blocked claims | 13.8 |
| 20 | What happens when the AI states something false? | Drafts are grounded in record data and default to human approval. Edits and rejections are logged as feedback | 13.8 |
| 21 | Does the agent disclose that it is AI where the EU AI Act requires it? | A disclosure setting, on by default for autonomous sends; every autonomous action is tagged in the audit log | 16.4 |
| 22 | Why was this person selected? | Brief-style search stores a score and rationale per match; agent actions log their inputs | 13.7 |

### D. Deliverability

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 23 | Who sets up SPF, DKIM and DMARC, and do you check? | You publish the records, with step-by-step guides. openlangen checks them on connect and blocks sending until they pass | 13.5 |
| 24 | Primary domain or subdomain? How does warm-up work? | Use a separate sending domain for cold. Ramp schedules per mailbox; no shared warm-up pools | 13.5 |
| 25 | What happens if we go from 200 to 2,000 emails a day? | Volume grows by adding mailboxes, each capped at about 40–50 cold sends a day. The engine spreads load and warns before a domain reaches Gmail's bulk threshold | 13.5 |
| 26 | What happens automatically if bounces exceed 2% or complaints approach 0.3%? | Throttle at the warn threshold and pause at the hard threshold, per mailbox and per domain | 13.5 |
| 27 | Can we see Google Postmaster Tools data? | Yes, through the Postmaster Tools API once your domain is verified | 13.5 |
| 28 | One-click unsubscribe (RFC 8058)? | Yes, on every sequence and broadcast email | 13.5 |
| 29 | Is Google CASA done? Microsoft publisher verification? | At launch, mailboxes connect through Composio's verified app, so no CASA is needed. Hosted moves to its own verified app, with CASA and Microsoft publisher verification, at about 20 paying accounts. Self-hosted: Composio, or your own app (Google's Internal type is exempt) | 15.9 |

### E. Outbound compliance

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 30 | How do you handle GDPR, CAN-SPAM and CASL across regions? | Jurisdiction-aware gating, an automatic first-contact notice, provenance, global suppression and CASL evidence capture | 16.1 |
| 31 | Who is liable if the AI sends something non-compliant? | The customer is the sender and controller (the "deployer" under the AI Act). openlangen supplies the guardrails, approvals and audit logs. The terms and DPA define responsibilities *(counsel to draft)* | 16.4 |
| 32 | Can we block or require consent for specific countries? | Yes: per-country policies. Germany is consent-gated by default *(proposed)* | 16.1 |
| 33 | Does the first email include the objection and data-source notice? | Yes: auto-inserted, editable and localized | 16.1 |
| 34 | Does your LinkedIn integration use only official APIs? | Yes. There is no automation; connection requests and DMs are manual tasks. Posting goes through the official API (Phase 2–3), and LinkedIn data is never stored in the CRM | 7.3 |
| 35 | Is call-recording consent configurable by region? | Phase 3 (BYO telephony), with consent prompts per region | 8 |

### F. Migration and import

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 36 | What is your migration process from HubSpot, Salesforce or Pipedrive? | CSV import from day one. API importers for HubSpot, Pipedrive and Attio in Phase 1–2; Salesforce later. Composio covers the long tail | 18 |
| 37 | Do custom fields, picklists, relationships and stages carry over? | The importer maps them to object types, attributes and pipelines, with a preview and a dry run | 18 |
| 38 | Do you migrate activity and email history, and attachments? | Email history re-syncs from connected mailboxes. Activities import where the source API allows; attachments in Phase 2. **[Oct 31]** Attachments arrive as deal documents (13.13) | 18 |
| 39 | How do you deduplicate and reassign records? | Dedup by email and domain, with a merge UI; bulk owner reassignment | 18 |
| 40 | Can we do a dry run, then a delta migration at cutover? | Yes: a dry-run report, then delta re-import by external ID | 18 |

### G. Integrations and API

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 41 | Is CRM sync two-way, and how fast? | openlangen is the CRM. If you keep another one: real-time webhooks out, plus the API and Composio connectors. Native two-way Salesforce/HubSpot sync isn't in Phase 1 | 13.10 |
| 42 | Which APIs and webhooks exist, and what are the rate limits? | A public oRPC API with an OpenAPI spec, an MCP server, and signed webhooks; rate limits per key are documented | 13.10 |
| 43 | Which channels are native, and which need add-ons? | **Native:** email from your own mailboxes, broadcasts (SES) and tasks. **Phase 3:** LinkedIn posting (official) and BYO telephony. **Manual by design:** LinkedIn DMs | 8 |
| 44 | Can we bring our own enrichment providers? Is provenance visible? | Yes: a waterfall over your keys, with provenance shown per field | 13.7 |
| 45 | How much can we customize without code? | Custom objects, attributes, pipelines, views, sequences and journeys. The app SDK arrives in Phase 3 | 13.4 |

### H. Pricing and commercial

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 46 | Is pricing per seat? Any minimums? | No seat pricing and no seat minimums. One published plan: $50 a month per workspace | 15.3 |
| 47 | Are credits and overages charged separately? | $50 includes allowances. Beyond them, each meter has a flat fee per 1,000 units, with spend caps. On BYOK, your provider bills AI and data directly; we bill only our meter | 15.3 |
| 48 | What's our total monthly cost at our volume? | A live usage and cost dashboard in the app; worked examples in 15.5 | 15.6 |
| 49 | What constraints appear as we grow? | Plan allowances, then overage meters. Mailbox caps exist for deliverability, not to upsell | 15.3 |
| 50 | Which features are paywalled, e.g. SSO? | All code is open. Hosted adds shared infrastructure; SAML is included in the $50 plan | 15.8 |

### I. Support and implementation

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 51 | What support tiers and SLA? | Community support for self-hosters, email support on the hosted plan, an SLA on Enterprise | 15.3 |
| 52 | How long to go live? | First sequence the same day for a small team, once DNS passes *(target)*. Full volume after the ramp (about 4 weeks per new mailbox) | 13.5 |
| 53 | What training is available? | Docs, an in-app onboarding checklist, templates and agency playbooks | 12.4 |
| 54 | Status page and RTO/RPO? | A public status page. Targets: RPO ≤ 5 minutes, RTO ≤ 1 hour *(proposed)* | 14.6 |
| 55 | Can we pause, replay or debug failed workflows ourselves? | Yes: pause, resume and skip-step per enrollment, plus run history. Self-hosters also see every run in their own Trigger.dev dashboard | 13.6 |

### J. Exit, open source and agencies

| # | Question | openlangen answer | Where |
| --- | --- | --- | --- |
| 56 | How do we export everything, and when is data deleted after we cancel? | Full JSON and CSV export at any time; deletion within 30 days of cancellation *(proposed)* | 13.11 |
| 57 | What happens if you're acquired or shut down? | The code is AGPL, and the same repo deploys to your own accounts, so you can always run it yourself. Export formats are documented | 15.7 |
| 58 | What does AGPL require from us? | Nothing for unmodified use. If you modify it and offer it over a network, you must offer those users the source | 15.7 |
| 59 | Is everything open source? | Yes. Hosted sells shared infrastructure, not withheld features. A commercial license may be offered later for AGPL-averse buyers | 9.2 |
| 60 | Agencies: are client workspaces isolated, with per-client roles and billing? | Yes. Each client gets its own workspace, OAuth connections, suppression list and roles; roll-up agency billing (+$20 per extra client workspace) arrives in Phase 2. **[Oct 31]** Each client also gets a read-only results portal (13.14). **[Nov 1]** Agency home, per-client caps, client roles and white-label levels: 13.16 | 15.3, 13.16 |

## 18. Build plan: epics and sequencing

The epics refine Section 10. Acceptance criteria are written so they can become tickets.

### 18.1 Phase 0: Foundations

| Epic | Scope | Acceptance criteria |
| --- | --- | --- |
| E0.1 Monorepo and CI | pnpm + Turborepo; the layout in 13.1; lint, typecheck, test, SBOM | CI green on main; Vercel preview per PR |
| E0.2 Schema and migrations | Drizzle schema incl. Better Auth tables; drizzle-zero subset; migration lint (expand/contract) | A destructive and an additive change in one PR fails CI; the 14.5 deploy order is scripted |
| E0.3 Orgs, roles, `can()` | Better Auth organizations + access control; `can()` in `packages/core`; permission sets synced to the client via Zero | Unit tests cover role × permission; the agent actor can't exceed `onBehalfOf` |
| E0.4 Zero integration | JWT auth handoff to Cloud Zero; query/mutate endpoints; client mutators | Expired token → needs-auth → refresh, with no data loss; JSONB filter test recorded |
| E0.5 oRPC + MCP skeleton | Router, API keys, OpenAPI output, MCP server exposing two procedures | The same procedure is callable from the REST client and from an MCP client |
| E0.6 Jobs | Trigger.dev Cloud tasks; actor in payload | A task re-checks `can()` and fails cleanly after a permission is revoked |
| E0.7 eve on Vercel **[Oct 29]** | eve on Vercel World, deployed on the app's domain; tools via MCP/oRPC | An eve tool write appears live in another user's tab |
| E0.8 Self-host path **[Oct 29; Nov 1]** | Deploy to Vercel button; environment contract; `openlangen setup`, `doctor` and `upgrade` (14.9); published bill of materials | A fresh install on new accounts reaches a working workspace in under 30 minutes. Re-running `setup` changes nothing. `doctor` names the fix for each service broken on purpose |
| E0.9 Resilience | PlanetScale failover drill; connection caps (14.4) | Failover without a full resync; the connection budget is documented and enforced |
| E0.10 Multi-workspace access **[Nov 1]** | One login in several workspaces; one active `orgId` per Zero token; an oRPC summary across a parent's client workspaces (13.16) | A user in two workspaces never receives the inactive one's rows through Zero. The summary returns counts only, and `can()` checks each client workspace |

### 18.2 Phase 1: The wedge

| Epic | Scope | Acceptance criteria |
| --- | --- | --- |
| E1.1 CRM core | People, companies, deals, custom objects and attributes, lists, pipelines, views | Create a custom object with five attribute types, then filter and sort live across two tabs |
| E1.2 Import | CSV with mapping + dry run; HubSpot and Pipedrive importers; dedup and merge | 50K rows import in under 5 minutes; the dry-run report matches the result |
| E1.3 Mailboxes **[Oct 29]** | `mailAuth` interface; Composio connected accounts for Gmail and Outlook; admin-consent guidance for M365 | Connect, send and revoke for both providers through Composio; openlangen stores no mailbox tokens |
| E1.4 Domain checks | SPF, DKIM, DMARC and MX checks; per-host DNS guides | Sending is blocked until checks pass; re-check runs nightly |
| E1.5 Sequence engine | Step types (13.6); scheduling, windows, jitter, token bucket; threading | 10 mailboxes × 40 sends a day with no cap breach under concurrency tests |
| E1.6 Guardrails | Ramp, breakers, Postmaster API, RFC 8058, global suppression | Simulated bounce spikes pause the mailbox within one send cycle |
| E1.7 Unibox | Composio new-message triggers + fetch fallback; reply classifier; thread → deal | A reply shows on the deal within 2 minutes; an unsubscribe reply suppresses across channels |
| E1.8 Compliance data | Provenance, consent, jurisdiction, first-contact notice, CASL evidence, expiry | Gating flow (16.1) is covered by tests; a DE recipient is blocked by default |
| E1.9 eve v1 | Tools; autonomy levels; approval cards; cost ledger; disclosure setting | Every action has an audit row with its cost; Approve mode never sends without a click |
| E1.10 BYOK and enrichment | Key vault; waterfall with 3+ vetted providers; verification | Field-level provenance shows; BYOK lookups bill $0 |
| E1.11 Search | pgvector embeddings; brief-style search with rationale | Natural-language brief → a ranked list with reasons in under 10 seconds for 100K records |
| E1.12 Hosted onboarding | Sending verification, new-workspace limits, AUP, Stripe subscription ($50) + the 15.3 meters and spend caps | A new workspace can't exceed 100 cold sends a day for 14 days |
| E1.13 Plays **[Oct 31]** | Play object and editor; home screen with plays, unibox and deals; module switches in settings; website-to-draft-plays onboarding; play tools on MCP (13.12) | From a website URL, a new workspace has an approved draft play in under 10 minutes. A module that is switched off appears nowhere in the navigation |
| E1.14 Variants **[Oct 31]** | Up to two active angle variants per play; balanced random assignment stored on the enrollment; positive-reply rate per variant; the winner rule (13.12) | Over 1,000 enrollments, each variant's share stays between 45% and 55% per mailbox. No leader is shown before both variants reach the minimum sample |
| E1.15 Daily find loop **[Oct 31]** | One scheduled task per running play; quota capped by sending capacity; the exclusion rules; a daily approval batch (13.12) | In tests, nobody who matches an exclusion rule is ever returned. Every exclusion is stored with its reason. No enrichment lookup is spent on a person excluded before enrichment |
| E1.16 Hiring and funding signals **[Oct 31]** | Vetted sources on the customer's keys; `signal_event` rows with provenance; signal fields usable in messages (13.12) | Every candidate from wepair's "Round just closed" play links to a dated funding event with a source URL |
| E1.17 ICP interview, role resolution and play preview **[Nov 1]** | The five-question interview and lookalike; `icp_profile`; people-at-company providers; the play preview (13.7, 13.12, 13.15) | A play whose signal returns companies yields people with the target job titles, each with title provenance, or a task when none is found. The preview shows 20 samples, people per week and estimated provider spend before the play runs |
| E1.18 Starter templates and first run **[Nov 1]** | The three starter templates, applied as one change with preview and undo; the first-run flow with timing per step (13.15) | In moderated tests, a new user with a Google mailbox reaches an approved first batch in under 15 minutes. Undoing a template restores the workspace exactly |
| E1.19 Kyla suggestion tracking **[Nov 1]** | `kyla_suggestion`; results at 14 and 28 days; the track-record panel (13.17) | Every variant-winner proposal and every stage or view suggestion has a row with its evidence and a verdict. No lift is shown without a test and the minimum sample |
| E1.20 LinkedIn drafts **[Nov 1]** | The Posts module; weekly drafts from the workspace's own results; PDF carousels (13.18). Built last; not part of the Phase 1 exit test | No draft quotes a reply or names a prospect. Nothing is ever sent to LinkedIn |
| E1.22 ICP reach page, layer 1 **[Nov 1]** | Market-size estimate per ICP profile; weekly `icp_reach_snapshot`; the page; Kyla's four reach suggestions (13.19) | For wepair's plays, the page's reached, reply and meeting counts match the CRM's own counts. Every market size shows its source and the word "estimate". A volume suggestion never changes a cap without approval |
| E1.21 Mailbox reconnect **[Nov 1]** | `needs_reconnect` state; per-mailbox pause; banner, email and one-click reconnect (14.9) | Revoking one mailbox pauses only its enrollments. Reconnecting resumes them inside the caps, on the same threads |

**Phase 1 exit (from Section 10):** a founder can find prospects, run a multi-mailbox cold sequence, and work replies on deal records. **[Oct 31]** The prospects come from a play that finds new people every day, never returns anyone matching an exclusion rule, and tests two message angles. wepair.works runs its outbound this way (Section 10, "Customer zero"). **[Nov 1]** E1.20 (LinkedIn drafts) is not part of this test.

### 18.3 Phase 2 and Phase 3 (epic list)

- **Phase 2:**
  - SES tenants and broadcasts, with per-tenant thresholds;
  - journeys as step types;
  - forms and landing pages;
  - post-sale pipelines and onboarding checklists;
  - content engine v1 (angle learning on email data);
  - newsletter and workspace modules on billing;
  - agency workspaces and roll-up billing. **[Nov 1]** Designed in 13.16: agency home, per-client caps, cloning, client roles, usage statements and white-label levels; rebilling only if agency interviews call for it;
  - native Gmail and Graph OAuth adapter, Google verification and CASA, and a guided reconnect: the 15.9 switch at about 20 paying accounts;
  - Cal.com/Calendly booking;
  - visitor-signal webhooks;
  - Attio importer;
  - **[Oct 31]** deal documents (13.13), which replace the generic attachments epic;
  - **[Oct 31]** the client results portal for agencies (13.14), built with agency workspaces;
  - **[Nov 1]** ICP reach page layers 2 and 3 (13.19): official LinkedIn numbers once the Community Management API is approved, and the connection-list upload once counsel signs off. Acceptance: no LinkedIn member is stored by name unless the user chose to keep the network list; the network list can't be enrolled in an email play.
- **Phase 3:**
  - Postiz integration and official LinkedIn posting (Community Management API approval first);
  - BYO telephony (Twilio, Telnyx, Plivo) with call tasks and transcription on the customer's keys;
  - app SDK;
  - recruiting and fundraising templates (**[Nov 1]** the agency template moves to launch, 13.15);
  - Instagram trends via Postiz + Apify, if the gates in Section 8 are met;
  - SOC 2 Type II window.

### 18.4 Illustrative sequencing *(Judgment: assumes 3–4 engineers; not a commitment)*

```mermaid
gantt
  title openlangen illustrative sequencing
  dateFormat YYYY-MM-DD
  axisFormat %b %y
  section Phase 0
  Schema, orgs, can(), Zero, multi-workspace :p0a, 2026-11-02, 4w
  oRPC, jobs, eve, self-host CLI          :p0b, 2026-11-16, 4w
  Exit tests and failover drill            :p0c, after p0b, 2w
  section Phase 1
  CRM core and import                      :p1a, after p0c, 6w
  Mailboxes, domain checks                 :p1b, after p0c, 4w
  Native OAuth adapter + CASA (15.9)       :p1c, after p1e, 9w
  Sequence engine and guardrails           :p1d, after p1b, 7w
  Unibox and compliance data               :p1e, after p1d, 5w
  eve v1, BYOK enrichment, search          :p1f, after p1a, 8w
  Plays, variants, find loop, signals      :p1g, after p1d, 6w
  ICP interview, templates, Kyla tracking  :p1h, after p1f, 4w
  LinkedIn drafts (outside exit test)      :p1i, after p1h, 2w
  ICP reach page, layer 1                  :p1j, after p1g, 3w
  Hosted beta                              :milestone, m1, after p1e p1g p1h, 0d
  section Phase 2
  SES broadcasts and journeys              :p2a, after p1e, 8w
  Agency workspaces and billing            :p2b, after p1e, 6w
  Forms, content engine v1, booking        :p2c, after p2b, 8w
  Deal documents, client results portal    :p2d, after p2b, 6w
  ICP reach page, LinkedIn layers          :p2e, after p1j, 4w
  section Phase 3
  Postiz, LinkedIn posting, BYO telephony  :p3a, after p2a, 10w
  App SDK and templates                    :p3b, after p2c, 10w
```

## 19. Risk register

Likelihood and impact ratings are *(Judgment)*.

| # | Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| R1 | eve is in public preview | High | High | Pin versions; keep eve behind MCP/oRPC so the agent runtime is swappable; Section 11 decision row |
| R2 | Zero is a single-vendor dependency (Rocicorp) | Medium | High | Apache-2 self-host; writes in `packages/core`, so a sync swap means rewriting the client layer only; Electric on watch |
| R3 | **[Oct 29]** Mailboxes depend on Composio at launch: price changes, shared Google quota, outages | Medium | High | `mailAuth` interface; native OAuth with CASA from about 20 paying accounts (15.9); start CASA at hosted beta so it never blocks the switch |
| R4 | Microsoft admin consent blocks M365 trials | High | Medium | Guided admin-consent flow; send-only mode; target Google-first ICPs early |
| R5 | A hosted tenant abuses sending and harms shared reputation | Medium | High | Cold stays on customers' mailboxes; SES only for opt-in mail; per-tenant thresholds; new-workspace limits; AUP enforcement |
| R6 | Gmail or Microsoft tighten rules again | Medium | Medium | Guardrails stricter than the rules; Postmaster monitoring; rules engine configurable without deploys |
| R7 | EU enforcement against cold B2B outreach or data providers (Lusha, KASPR precedents) | Medium | High | Jurisdiction gating, provenance, notices, provider vetting; EU DPIA templates for customers |
| R8 | AI Act Art. 50 interpretation covers human-approved drafts | Low–Medium | Medium | Disclosure setting already built; flip the default if guidance hardens |
| R9 | **[Oct 29]** "Self-hosted on your own SaaS accounts" disappoints sovereignty-minded buyers | Medium | Medium | Say it plainly in the docs; out-of-scope list (7.2); Cloud Zero BYOC for regulated Enterprise |
| R10 | PlanetScale connection limits exhausted | Medium | Medium | Explicit caps (14.4), pooler, a CI check; move CVR/change DBs off the primary |
| R11 | Price moves at infrastructure vendors (Vercel, Cloud Zero, Trigger.dev; SES default plan change; Gemini Flash doubles January 2027) | High | Low–Medium | Quarterly price review against the 75% rule; overage prices sit at 4.7× cost or more, which leaves room; BYOK shields AI cost |
| R12 | AGPL deters some enterprise buyers | Medium | Medium | Commercial-license option (needs a CLA); emphasize hosted |
| R13 | Closed competitors add "good enough" cold outbound (e.g. Attio relaxes its policy) | Medium | Medium | Open source, self-host, BYOK and compliance depth are structural; ship the wedge fast |
| R14 | Breadth creep (Erxes trap) | High | High | Module decisions (Section 8) as a gate; app SDK for breadth; say no to PM and ERP |
| R15 | LinkedIn API approval denied (content engine, posting) | Medium | Low | Phase 2 starts with email angle learning; Postiz route; manual tasks |
| R16 | Electric/Databricks or Rocicorp strategy shifts | Low | Medium | Decision record (3.6) with revisit triggers |
| R17 | **[Oct 29]** Fixed baseline keeps margin under 75% at launch (below ~85 accounts on Cloud Zero Hobby) | High | Low | Start on Hobby; move to Professional at ~150 accounts; the gap is a few hundred dollars a month |
| R18 | **[Oct 29]** Unit-cost estimates (record storage, eve on Vercel) are wrong | Medium | Medium | Measure in Phase 1; the allowance has about $1 of headroom per account at N = 200; reprice overage before GA |
| R19 | **[Oct 31]** Origami and similar closed tools already offer plays, at-cost data and an included sequencer, so openlangen's price and simplicity advantages shrink | High | High | **[Nov 1]** MCP no longer counts (Origami added it); lead with the CRM included, ownership, LinkedIn safety, the ICP reach page and tested changes (5.5). Earlier text: lead with ownership (own CRM, MCP, open source, self-host) and safety (no LinkedIn automation); match Origami's onboarding speed (E1.13) |
| R20 | **[Oct 31]** Building for customer zero bends the roadmap toward a staffing agency's needs | Medium | Medium | wepair's requests pass the Section 8 module filter; the dogfood scope is outbound only (Section 10) |
| R21 | **[Oct 31]** Deal documents add sensitive files and a new storage cost | Medium | Medium | `can()`, short-lived signed URLs, retention rules and a storage meter at the 75% rule (13.13) |
| R22 | **[Nov 1]** Agencies are one of the two first-customer groups, but agency workspaces ship in Phase 2 | High | Medium | Settle the access model in Phase 0 (E0.10); agency design partners use one workspace per client, priced by hand (7.2a); agency workspaces start right after hosted beta (18.4) |
| R23 | **[Nov 1]** LinkedIn drafts pull effort away from the wedge | Medium | Medium | Built last in Phase 1 and outside the exit test (13.18); if the wedge slips, drafts slip |
| R24 | **[Nov 1]** People-at-company providers rely on job titles taken from LinkedIn | High | High | The 13.7 checklist asks where titles come from; title provenance per person; a manual task instead of a doubtful provider (13.7) |
| R26 | **[Nov 1]** Origami ships every two weeks and could add a CRM or a market-coverage view | High | High | Don't race on features. The lasting differences are open source, no LinkedIn automation and one record graph. Publish cost-per-meeting proof early (Section 1) |
| R27 | **[Nov 1]** Processing a customer's LinkedIn connection list breaks LinkedIn's terms or GDPR | Medium | High | Counts only by default; the file is deleted after matching; counsel review before layer 3 ships; never used for email (13.19) |
| R25 | **[Nov 1]** Kyla's track record claims results that small volumes can't support | Medium | Medium | Lift is shown only for tested suggestions above the minimum sample; everything else says "not enough data yet" (13.17) |

## 20. Metrics to instrument

**Instrument from Phase 1.** Every metric should be computable per workspace and visible in-app where it helps the customer.

| Area | Metric | Why |
| --- | --- | --- |
| Activation | Time to first mailbox connected (DNS passing); time to first sequence launched; % of workspaces launching within 7 days | The wedge only works if setup is fast |
| Outcomes | Positive reply rate; meetings booked per workspace per week; **cost per lead and per meeting** (incl. BYOK spend) | Pillar 3: show cost per lead openly |
| Plays **[Oct 31]** | Positive reply rate per play and per variant; meetings per play per week; cost per positive reply; candidates found, excluded (by reason) and enrolled; time from website URL to the first approved play; minutes per day spent approving batches | Shows which plays and angles work, and checks that the product isn't overwhelming |
| Onboarding **[Nov 1]** | Time and drop-off per first-run step (13.15); starter template chosen; ICP questions skipped because the website answered them; time to the first approved batch | Finds the step where new users stop |
| Kyla suggestions **[Nov 1]** | Suggestions made, approved, edited, dismissed (by reason) and expired, per type; time to decision; share of tested suggestions judged "improved" at 28 days; use of approved views and stages | Shows whether suggestions work, not only whether they are accepted (13.17) |
| LinkedIn drafts **[Nov 1]** | Drafts created, edited and marked posted, per active user per week; activation and retention of workspaces that use drafts versus those that don't | Decides whether the content engine earns more investment (13.18) |
| ICP reach **[Nov 1]** | Coverage per ICP profile over time; positive reply rate by coverage band; share of workspaces opening the page each week; reach suggestions accepted and their verdicts | Checks that the main difference gets used, and whether rising coverage predicts falling reply rates (13.19) |
| Agencies **[Nov 1]** | Client workspaces per agency; agency-home visits; portal views by clients; clicks on "Powered by openlangen" | Measures the agency revenue lever and the portal as a channel (13.16) |
| Deliverability | Bounce rate per mailbox; spam rate per domain (Postmaster); breaker trips per 1K sends; % of mailboxes healthy | Proves "safe outbound" |
| Agent | Actions per workspace; approval rate; edit distance between draft and sent; rejections by reason; $ per action | Tunes autonomy defaults and model routing |
| Compliance | First-contact notices sent; objections honoured (time to suppression); blocked sends by jurisdiction | Evidence for buyers and regulators |
| Revenue | MRR; overage revenue by meter and module; net revenue retention; gross margin per workspace and per meter against the 75% rule (15.5 model vs actual) | Validates the pricing hypothesis |
| Cost | COGS per workspace; LLM spend managed vs BYOK; SES $ per 1K; Trigger.dev $ per 1K sends; Composio $ per 1K sends and inbound ratio (until the 15.9 switch) | Catches margin leaks early; times the switch |
| Platform health | Replication lag; Cloud Zero replica size and clients; job failure rate; p95 mutation latency | Scaling triggers (14.7) |
| Open source | Opt-in self-host telemetry (installs, version); GitHub stars and contributors; self-host → hosted conversions. **[Nov 1]** Setup failures by step and by vendor (14.9) | Measures the GTM flywheel (12.4) and where self-hosters get stuck |

---

# Part III: Competitive map [New]

## 21. Every competitor and replaced tool

This is the full list of tools openlangen competes with, replaces, orchestrates or integrates with, as of October 28, 2026. It covers about 230 tools (226 rows; 229 after the October 31 additions) in 19 categories.

**Relationship key:**

| Value | Meaning |
| --- | --- |
| **Replace** | openlangen does this job natively; a customer can cancel the tool |
| **Partial** | openlangen covers part of the job (often the CRM or outbound slice) |
| **Orchestrate** | openlangen calls it on the customer's own key (BYOK) and adds value on top: waterfall, provenance, a CRM home for the results |
| **Integrate** | Connect, don't rebuild |
| **Coexist** | A different job; no competition intended. Some are listed so buyers see a clear "not us" |

**Other conventions:**

- **[LI-login]** marks tools that depend on logged-in LinkedIn sessions or scraping. openlangen won't integrate them (Section 7.3).
- **Prices** are list prices seen in October 2026. "ann." means billed annually and "mo." billed monthly. "Third-party" means the figure didn't come from the vendor. Re-verify before quoting externally.

### 21.0 The stack openlangen replaces

| Job | What teams pay for today | openlangen module | Phase |
| --- | --- | --- | --- |
| System of record | HubSpot, Pipedrive, Attio, Close, Folk, Copper | CRM core | 1 |
| Cold email sending | Instantly, Smartlead, lemlist, Reply.io, Saleshandy, Woodpecker | Mailboxes + sequences + unibox | 1 |
| Warmup and deliverability | lemwarm, Warmy, MailReach (warmup portion) | Ramp schedules + breakers + Postmaster monitoring (no shared pool) | 1 |
| Enrichment orchestration | Clay, FullEnrich, BetterContact | BYOK waterfall + provenance | 1–2 |
| AI SDR / research | 11x, Artisan, AiSDR, Explee, Regie.ai | eve with autonomy levels, on your keys | 1 |
| Natural-language prospect search | Juicebox, Wrangle.ai, Explee search | pgvector + LLM-scored brief search | 1 |
| Newsletter and email marketing | beehiiv, Mailchimp, Kit, MailerLite, Brevo, Loops | Broadcasts on SES tenants | 2 |
| Nurture automation | ActiveCampaign, Customer.io, HubSpot Marketing Hub | Journeys on the sequence engine | 2 |
| Forms and landing pages | Typeform, Tally, Fillout, Unbounce | Forms + landing pages | 2 |
| LinkedIn content | Taplio, Supergrow, Typefully, AuthoredUp | Content engine (official API) | 2–3 |
| Social scheduling | Buffer, Postiz Cloud | Postiz integration | 3 |
| Agency all-in-one | GoHighLevel, Smartlead white-label | Agency plan + client workspaces | 2–3 |

### 21.1 CRMs: SMB and startup

**Value against this category:**

- unlimited seats instead of per-seat pricing;
- native cold outbound;
- an agent that writes live;
- self-hosting and full export;
- one bill instead of CRM + sequencer + enrichment.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| HubSpot (Smart CRM / Sales Hub) | All-in-one CRM with sales, marketing and service hubs | Per seat. Free for 2 users. Starter $20/seat (new-customer promo $7 ann. / $10 mo.). Pro $90–100/seat + $1,500 onboarding. Enterprise $150 | No | Announced Warmly acquisition (June 30, 2026); acquired Trigify (September 2026, third-party report); Clearbit folded into Breeze | Replace |
| Pipedrive | Pipeline-first SMB CRM | Per seat, ann.: Lite $14, Growth $39, Premium $59, Ultimate $79 | No | — | Replace |
| Attio | Flexible-data-model CRM with AI credits | Per seat + credits: Free; Plus $35 ann. / $44 mo.; Pro $79 / $99 | No | July 2026 repricing; MCP server; agent Workflows | Replace |
| Folk | Lightweight relationship CRM | Per member: Standard $24 ann. / $30 mo.; Premium $48 / $60; Enterprise from $80 / $100 | No | — | Replace |
| Close | Inside-sales CRM with calling, SMS and sequences | Per user: Solo $9 ann. / $19 mo.; Essentials $35 / $49; Growth $99 / $109; Scale $139 / $149 | No | Chloe AI agent | Replace (calling in phase 3) |
| Copper | Google Workspace-native CRM | Per seat: Basic $23 ann. / $29 mo.; Pro $59 / $69; Business $99 / $134 | No | — | Replace |
| Freshsales | SMB CRM with phone and email | Per user, ann.: Growth $9, Pro $39, Enterprise $59 | No | — | Replace |
| Zoho CRM | Broad SMB / mid-market CRM | Per user; free for 3 users; CRM Plus from $20/user/mo | No | — | Replace |
| Bigin (Zoho) | Pipeline CRM for micro-teams | Per user: free for 1; Express $7 ann. / $9 mo.; Premier $12 / $15 | No | — | Replace |
| monday CRM | CRM on monday.com | Per seat, 3-seat minimum: Basic $12 ann. / $18 mo.; Standard $17 / $25; Pro $28 / $41 | No | — | Replace (CRM part; we don't do PM) |
| Salesflare | Auto-logging SMB CRM | Per user: Growth $29 ann. / $39 mo.; Pro $49 / $64; Enterprise $99 / $124 | No | — | Replace |
| Capsule | Simple SMB CRM | Per user; free for 2 users; AI plan ~$36/user/mo (vendor blog) | No | — | Replace |
| Nutshell | SMB CRM + email marketing | Per user: Foundation $7 ann. / $13 mo. up to $69 / $79 | No | — | Replace |
| Less Annoying CRM | Simple flat-price CRM | $15/user/mo, monthly | No | — | Replace |
| Streak | CRM inside Gmail, with mail merge | Per user: Pro $49 ann. / $59 mo.; Pro+ $69 / $89; Enterprise $129 / $159 | No | — | Replace |
| noCRM.io | Lead-management CRM | Per user; annual up to 40% off *(price not rendered)* | No | — | Replace |
| Teamleader | CRM with quotes, invoicing and projects | Per plan *(Verify)* | No | — | Partial (CRM only; no invoicing or PM) |
| Breakcold | Social-selling CRM syncing LinkedIn, WhatsApp, Telegram | $99/mo base + $10 per extra seat (vendor blog) | No | — | Partial (CRM: Replace; its LinkedIn DM sync likely session-based *(Verify)*) |

### 21.2 CRMs: enterprise

**Value against this category:** start below them. Win startups and SMBs before they ever buy Salesforce, and offer an open, self-hostable home for teams leaving.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Salesforce Sales Cloud | Enterprise CRM with Agentforce | Per user: Starter Suite $25, Enterprise $165; Agentforce add-on ~$125/user/mo (third-party) | No | Acquired Qualified (closed April 1, 2026); Momentum (February 2026, third-party) | Partial (Replace for SMB) |
| Microsoft Dynamics 365 Sales | Enterprise CRM in the Microsoft stack | Per user *(Verify)* | No | — | Coexist / Partial |

### 21.3 CRMs: AI-native

**Value against this category:**

- Don't fight on "AI CRM."
- Win on open source, BYOK economics, self-hosting and native cold outbound.
- Most of these keep the agent and the data closed.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Lightfield | Agent-first, schema-less CRM (from the Tome founders) | Per user: Free; Startup $36; Pro $99 | No | $47M Series A led by a16z (September 2026) | Replace |
| Day AI | AI CRM built on conversation data | ~$30/mo per assistant (competitor claim, *Verify*); invite-only | No | $20M Series A (Sequoia, February 2026) | Replace |
| Reevo | AI-native platform across marketing, sales and CS | Not public | No | Launched November 2025 with $80M | Replace (closest all-in-one analog) |
| Clarify | "Autonomous" CRM building deals from email and meetings | Usage-based; no figures published | No | Acquired Seam AI (July 2026, third-party), now "Clarify Signals" | Replace |
| Monaco | CRM + prospect DB + AI outreach agents + human sales experts | Flat fee, undisclosed | No | Out of stealth February 2026 with $35M (Founders Fund) | Replace |
| Rox | Revenue-agent platform on top of the CRM or warehouse | Not public | No | $1.2B valuation (March 2026); absorbed Persana | Partial (overlaps eve) |
| Coffee | AI CRM agent, standalone or alongside Salesforce/HubSpot | From $10/user/mo (vendor) | No | — | Replace |

### 21.4 CRMs: relationship, VC and open source

**Value against this category:**

- **Versus closed relationship CRMs:** templates (fundraising, VC) on a general CRM.
- **Versus open-source CRMs:** the only one with native cold outbound, live sync and an agent.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Affinity | Relationship-intelligence CRM for VC, PE and dealmakers | Per user, ann.: Essential $2,000/yr, Scale $2,300, Advanced $2,700 | No | — | Partial (phase 3 fundraising/VC template) |
| Twenty | Modern OSS CRM; app SDK in 2.0; MCP in Cloud | Cloud Pro $9/user, Organization $39 *(billing basis unlabeled)*; Enterprise from $50K/yr; self-host free | AGPL-3.0 + commercial enterprise files | ~58.5K stars | Replace (closest OSS peer) |
| EspoCRM | PHP OSS CRM | Free self-host; paid extensions | AGPL-3.0 *(Verify)* | — | Replace |
| SuiteCRM | SugarCRM CE fork | Free self-host; paid support | AGPL-3.0 *(Verify)* | — | Replace |
| Krayin | Laravel CRM | Free | MIT *(Verify)* | — | Replace |
| Frappe CRM | OSS CRM on the Frappe framework | Free self-host; Frappe Cloud from $5/mo | AGPL-3.0 | — | Replace |
| Odoo CRM | CRM app inside the Odoo ERP | Community free; Enterprise ~$24.90 promo / ~$31.10 per user/mo (US) | Community LGPL-3.0 | — | Partial (we exclude ERP; integrate Odoo for invoicing) |
| Erxes | Plugin "Experience OS": marketing, sales, support | Free self-host; some plugins Enterprise-only | AGPL community edition (directories call it source-available) | Sales pipeline module still in development in early 2026 | Replace / Partial |
| Huly | PM + chat + CRM/HRM/ATS suite | Hosted $0 / $19.99 / $99.99 / $399.99, unlimited users; self-host free | EPL-2.0 | README reportedly mentions a hosted-service shutdown *(Verify)* | Partial (CRM app only) |

### 21.5 Cold email, sequencers and sales engagement

**Value against this category:**

- Sequences that live *on the CRM record*, with replies landing on deals.
- Deliverability guardrails as defaults.
- Unlimited seats.
- Compliance gating and notices.
- BYOK enrichment instead of resold lead credits.
- An open-source, self-hostable sender. Nobody else ships one.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Instantly | Cold email: unlimited mailboxes + warmup, unibox, lead DB, CRM | Flat tiers: Growth $37.60 ann. / $47 mo. (5K emails); Hypergrowth $77.60 / $97 (125K); Light Speed $358 mo.; lead credits separate | No | — | Replace |
| Smartlead | Multi-mailbox cold email, unlimited warmup, agency white-label | Base $32 ann. / $39 mo. (6K emails); Pro $78 / $94; Unlimited $144 / $174 | No | — | Replace |
| lemlist | Email + LinkedIn sequencer with lead DB | Email $55 ann. / $69 mo.; Multichannel $87 / $109 per user | No | — | Replace for email (its automated LinkedIn steps are out of scope) |
| Reply.io | Multichannel engagement + Jason AI | "Reply Unlimited" from $166/mo; tier prices not rendered | No | — | Replace |
| Woodpecker | B2B and agency cold email | Tiered by emails per month; annual −33% *(price not rendered)* | No | — | Replace |
| Saleshandy | Cold email with unlimited senders | Starter $34 ann. / $41 mo.; Pro $76 / $99; Scale $149 / $189 | No | — | Replace |
| Mailshake | Email + phone sequences | Starter $25 ann. / $29 mo.; Email Outreach $45 / $49; Sales Engagement $85 / $99 | No | — | Replace |
| QuickMail | Cold email with unlimited senders and users | Starter $49, Growth $99, Agency $299 (monthly) | No | — | Replace |
| Klenty | Sales engagement + dialer add-on | Ann.: Starter $50/mo (unlimited users); Growth $70/user; Plus $99/user | No | — | Replace |
| Snov.io | Email finder, verifier + sequences | Starter $29.25 ann. / $39 mo. (1K credits); Pro S $74.25 / $99; LinkedIn add-on $62–69/slot | No | — | Replace (sequences) + Orchestrate (finder) |
| GMass | Gmail cold email and mail merge | Standard $20 ann. / $29.95 mo.; Premium $29 / $39.95; Pro $49 / $59.95 | No | — | Replace |
| Mailmeteor | Gmail mail merge | Per user, mo.: Starter $5.99, Premium $17.99, Pro $35.99; free tier | No | — | Replace |
| Outreach | Enterprise sales execution + AI agents | Per user + AI credit packages; quote-only | No | Moved to outreach.ai; AI-credit packaging | Partial (Replace for SMB / mid-market) |
| Salesloft (with Clari, Groove) | Sales engagement + forecasting | Quote-only | No | Clari merger closed December 3, 2025; still separate apps | Partial (Replace for SMB / mid-market) |
| Amplemarket | Data + multichannel outreach + deliverability | Startup $600/mo, annual term, 2 users | No | — | Replace |
| La Growth Machine | LinkedIn + email + X automation | Per identity: Basic €60/mo, Pro €120 | No | — | Partial (email only; not the LinkedIn automation) |
| Mixmax | Gmail sales engagement | $29/user/mo yearly; free to 50 recipients | No | — | Replace |
| Yesware | Outlook/Gmail tracking + campaigns | Pro $15 ann. / $19 mo.; Premium $35 / $45; Enterprise $65 / $85 | No | — | Replace |
| Salesforge | Multi-mailbox outreach + "Agent Frank" AI SDR | ~$48/mo core (third-party) | No | — | Replace |
| QRev | OSS AI-agent sales platform | Free self-host | AGPL-3.0 (per openapps.pro) | — | Replace (rare OSS peer) |
| OutreachStudio | OSS cold-email attempt | Free | Open source | 87 GitHub stars (brief) | Replace (the gap) |
| GTM Skills | Prompt library + MCP server for GTM | Free | MIT | — | Integrate (complements eve) |

### 21.6 AI SDRs and autonomous outbound agents

**Value against this category:**

- A copilot first: human approval by default and autonomy you dial up.
- Transparent cost per lead.
- Your keys, your data, your mailboxes.
- EU AI Act disclosure built in.
- A fraction of the $2.4K–5.3K a month that 11x lists for its agents.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| 11x (Alice / Julian) | Outbound AI SDR + inbound voice/chat agent | Alice from $3,750/mo ann.; Julian voice $5,333/mo, chat $2,417/mo (11x's own page) | No | Customer-claims controversy (March 2025); CEO stepped down (May 2025) | Replace |
| Artisan (Ava) | AI SDR with built-in data and dialer | Lead-volume plans (~2.5K or 6K leads/mo); no public price | No | LinkedIn restricted it December 19, 2025; reinstated about two weeks later | Replace |
| AiSDR | Email + LinkedIn AI SDR | $1.50 per person prospected (pay-as-you-go) | No | — | Replace |
| Regie.ai | AI prospecting agents + content | Free; Pro $41 ann. / $49 mo.; Team $125 / $150 per user (third-party) | No | — | Replace |
| Jason AI (Reply.io) | AI SDR add-on | ~$500/mo (third-party, *Verify*) | No | — | Replace |
| Explee | Web-research list building + autonomous outreach | ~$0.03 per email (third-party) | No | — | Replace / Orchestrate |
| Persana AI | Signals, 100-source enrichment, AI outreach | — | No | Joined Rox March 29, 2026; platform sunset May 2026 (third-party) | Replace (users displaced) |
| Relevance AI | No-code "AI workforce" builder | Enterprise quote | No | — | Partial (overlaps eve) / Integrate |
| Qualified (Piper) | Inbound AI SDR on website chat and email | Quote | No | Bought by Salesforce (closed April 1, 2026) | Coexist / Partial |
| Salesforce Agentforce SDR | AI SDR agents inside Salesforce | ~$2 per conversation + Data Cloud (third-party) | No | — | Partial |
| HubSpot Breeze Prospecting Agent | AI prospecting agent inside HubSpot | ~$1 per qualified lead (third-party) | No | — | Partial |
| Origami **[Oct 31]** | Website-to-campaign prospecting and outreach: proposes plays, finds and verifies contacts, writes and sends | Starter $99/mo ($165 usage), Pro $199 ($330), Max $399 ($660); unlimited team members; contact data at cost | No | Y Combinator; claims 2,000+ businesses; includes LinkedIn senders. **[Nov 1]** Now with MCP access, own AI keys, post drafting and automatic replies (5.5) | Replace (closest closed competitor; see 5.5) |

### 21.7 Prospecting, contact data and enrichment

**Value against this category:**

- **Versus resold data and lock-in:** orchestrate the customer's own keys in a waterfall, then add verification, provenance, dedup and a CRM home for the results.
- **What openlangen never does:** integrate logged-in LinkedIn scrapers.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Apollo.io | Contact DB + sequences + dialer + CRM | Per user + pooled credits: $49 / $79 / $119 ann. | No | LinkedIn removed its brand page March 2025 (later restored); acquired Pocus (March 2026) | Replace (sequences/CRM) + Orchestrate (data API) |
| ZoomInfo | Enterprise B2B data + GTM Workspace | Quote | No | Ticker ZI → GTM (2025); restructuring and impairment in 2026 (third-party); owns NeverBounce | Orchestrate |
| Lusha | Contact data + LinkedIn extension | Credits: free 40/mo; 1 credit per email, 5 per phone | No | **Fined €2M by Italy's Garante (July 2026)**; ordered to erase Italian data | Orchestrate the API only, with caution for EU; skip the extension |
| Cognism | EU-strong data with phone-verified mobiles; owns Kaspr | Quote | No | — | Orchestrate |
| Seamless.ai | Real-time contact search | Credits | No | LinkedIn removed its brand page (March 2025) | Orchestrate (with caution) |
| RocketReach | Contact lookup | Per-user credits | No | — | Orchestrate |
| Hunter (+ Campaigns) | Domain search, finder, verifier; Campaigns sends email | Free 50 credits; Starter $34 ann. / $49 mo.; Growth $104 / $149 | No | — | Orchestrate (Campaigns: Replace) |
| Clay | Enrichment tables, waterfalls, AI research | Actions + Data Credits; Launch $185, Growth $495 (monthly per FAQ) *(Verify: page shows several figures)*; BYOK on all plans; unlimited seats | No | Repriced March 2026 | Partial (our BYOK waterfall replaces Clay for outbound) |
| Findymail | Verified email and phone finder | Starter $99/mo (5K finder + 5K verifier credits) | No | — | Orchestrate |
| Prospeo | Email and mobile finder | Credits: 1 per email, 10 per mobile | No | — | Orchestrate (finder only; its Sales Navigator export is [LI-login]) |
| Dropcontact | EU/GDPR algorithmic enrichment, no database | Starter €79/mo; Growth €120/mo | No | — | Orchestrate (good EU fit) |
| LeadMagic | Enrichment API | Essential $99/mo or $990/yr (5K credits) | No | — | Orchestrate |
| FullEnrich | Waterfall across 20+ providers | Pro $55/mo for 1,000 credits | No | — | Replace / Orchestrate |
| BetterContact | Waterfall across 20+ providers | Starter $15/mo (200 credits); Pro from $49 | No | — | Replace / Orchestrate |
| Wiza | LinkedIn / Sales Navigator export to emails | Starter $49/user/mo | No | — | [LI-login]: won't integrate |
| Kaspr | LinkedIn Chrome-extension contact finder (Cognism) | Starter $49, Business $79–99/user/mo | No | **Fined €240K by CNIL (December 2024)** | [LI-login]: won't integrate |
| UpLead | Verified B2B contact DB | Essentials $74 ann. / $99 mo. (170 credits); Plus $149 / $199 | No | — | Orchestrate |
| Ocean.io | Lookalike company and people search | *(Verify)* | No | — | Orchestrate |
| Crunchbase | Company and funding data | *(price not rendered)* | No | — | Orchestrate |
| BuiltWith | Technographic lead lists | Basic $295/mo, Pro $495, Team $995 | No | — | Orchestrate |
| Store Leads | E-commerce store DB | *(Verify)* | No | — | Orchestrate |
| Exa | AI web search + Websets API | Search $4–12 per 1K requests; $10/mo free credits | No | — | Orchestrate (brief search, research) |
| Tavily | Web search API for agents | Free 1K credits/mo; pay-as-you-go $0.008/credit; Project $30/mo | No | Nebius agreed to acquire (February 2026) | Orchestrate |
| Firecrawl | Crawl/scrape API for LLMs | Free 1K credits; Hobby $16 ann. / $19 mo.; Standard $83 / $99 | AGPL-3.0 *(Verify)* | — | Orchestrate |
| People Data Labs | Person and company data API | Free 100 credits; Pro from $98/mo | No | — | Orchestrate |
| Clearbit → HubSpot Breeze Intelligence | Enrichment + visitor reveal, now HubSpot-only | Via HubSpot | No | Free tools ended April 30, 2025; Logo API shut December 8, 2025 | Coexist (locked in HubSpot); users displaced |
| Proxycurl | LinkedIn profile API | — | No | Sued by LinkedIn January 2025; shut down July 2025 | Defunct; [LI-login] |
| PhantomBuster | Cloud scrapers + automations | *(price not rendered)* | No | — | [LI-login] for LinkedIn automations |
| Unipile | Unified API over LinkedIn, WhatsApp, email accounts | *(Verify)* | No | Markets itself as a Proxycurl replacement | [LI-login]: won't integrate for LinkedIn |

### 21.8 Email verification

**Value against this category:** verification becomes an automatic waterfall step that feeds the bounce breakers, so customers don't run it as a separate CSV chore.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| ZeroBounce | Validation + scoring | Pay-as-you-go $39 for 2,000; ONE plan $99/mo (10K) | No | — | Orchestrate |
| NeverBounce | Bulk + real-time verification | $8 per 1,000; Growth $49/mo (10K) | No | ZoomInfo-owned | Orchestrate |
| MillionVerifier | Low-cost bulk verification | Credit packs *(Verify)* | No | — | Orchestrate |
| Bouncer | Verification + deliverability kit | $8 per 1,000; kit from $25/mo | No | — | Orchestrate |
| Kickbox | Verification API | Credits *(Verify)* | No | — | Orchestrate |
| Reoon | Low-cost verifier | Credits *(Verify)* | No | — | Orchestrate |
| Reacher | Self-hostable SMTP verifier | SaaS or commercial self-host license | AGPL-3.0 *(Verify)* | — | Orchestrate, or embed for self-hosters |

### 21.9 Signals, intent and website visitor ID

**Value against this category:** ingest the signals and act on them in the same place:

- research by eve;
- a sequence on the right mailbox;
- the reply on the deal.

Several standalone tools here were acquired or shut down in 2025–26.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Unify | Signal-based warm outbound with agents and sequences | Free; Base $20/seat/mo; Pro $60; Business custom | No | Series B; self-serve launch June 2026 | Partial |
| Common Room | Buyer-signal intelligence | Essential $2,500/mo, ann. | No | Zoom acquisition closed July 17, 2026; still sold standalone | Integrate |
| Koala | Website and product intent | — | No | Cursor hired the team (July 2025); product shut down | Users displaced |
| Warmly | Visitor de-anonymization + AI inbound agents | From $10K/yr (de-anon); $20K chat; $30K autopilot | No | HubSpot acquisition announced June 30, 2026 | Integrate |
| RB2B | Person-level US visitor ID | Free (company-level, 150/mo); Starter $79/mo; Pro from $149 | No | — | Integrate (webhook in) |
| Dealfront (Leadfeeder) | EU-strong visitor ID + company data | Lite free; Discover from €79 ann. / €113 mo.; Activate from €369 / €527 | No | dealfront.com pricing redirects to leadfeeder.com | Integrate |
| Snitcher | Company-level visitor ID | From $49/mo (up to 50 IDs) | No | — | Integrate |
| Vector | Contact-level visitor ID + ad audiences | From $36,000/yr | No | — | Integrate |
| Trigify | LinkedIn and social engagement signals | — | No | Acquired by HubSpot (September 28, 2026); platform retiring October 22, 2026 | Users displaced (we won't rebuild scraping-based signals) |
| UserGems | Job-change and champion signals | Core $40K/yr; Advanced $75K; Elite $150K | No | — | Partial / Integrate |
| Bombora | B2B intent co-op | Quote | No | — | Integrate |
| 6sense | ABM, intent, predictive | Quote | No | — | Coexist / Integrate |
| Demandbase | ABM, intent, ads | Quote | No | — | Coexist / Integrate |
| Pocus | Product and signal prioritization | — | No | Acquired by Apollo (March 2026); standalone waitlist-only (third-party) | Users displaced |

### 21.10 Deliverability, warmup and sending infrastructure

**Value against this category:**

- **Replaces:** ramp, monitoring and breakers built into the sender, with no shared warmup pool.
- **Coexists with:** mailbox and domain provisioning stays with specialists.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| lemwarm | Peer-pool warmup | Per mailbox: Essential $24 ann. / $29 mo.; Smart $40 / $49 | No | — | Partial (ramp + monitoring replaces the need; no pool) |
| Warmy | Warmup + tests | From $49/mo | No | — | Partial |
| MailReach | Warmup + spam tests | $19.50/mailbox/mo; spam-test credits extra | No | — | Partial (placement tests overlap monitoring) |
| Instantly warmup | Warmup bundled into Instantly | Included in plans | No | — | Partial |
| GlockApps | Inbox-placement seed tests + DMARC | Free; Essential $59/mo ann.; Growth $99 | No | — | Integrate (feeds breakers) |
| Inframail | Flat-rate bulk mailbox infrastructure | *(Verify)* | No | — | Coexist |
| Mailforge | Mailbox and domain provisioning | $3/mailbox slot/mo ($2.40 ann.), 10 minimum | No | — | Coexist |
| Maildoso | Mailbox infrastructure | *(Verify)* | No | Site now maildoso.ai | Coexist |
| Zapmail | Google/Microsoft mailbox provisioning | $39/mo for 10 mailboxes; from $2.50/inbox ann. | No | — | Coexist |
| Google Postmaster Tools / Microsoft SNDS | Free provider reputation dashboards | Free | No | — | Integrate (breaker inputs) |

### 21.11 LinkedIn automation

**Value against this category:** safe outbound.

- LinkedIn steps are manual tasks inside sequences.
- Posting goes through the official API.
- Accounts don't get restricted.

These tools are competitors for the same budget, but openlangen won't integrate them.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| HeyReach | Cloud multi-sender LinkedIn automation | Growth $79/sender/mo ($64 ann.); Agency $999/mo; Unlimited $2,999/mo | No | March 25, 2026: company page removed, executives restricted (vendor says customer campaigns unaffected) | Coexist (manual-task alternative) |
| Expandi | Cloud LinkedIn + email automation | Business $99/mo ($79 ann.) | No | Restriction reports (competitor blog, *Verify*) | Coexist |
| Dripify | Cloud LinkedIn drips | Per user *(Verify)* | No | Named in Q1 2026 restriction estimates (third-party) | Coexist |
| Waalaxy | LinkedIn + email extension | Pro €19, Advanced €49, Business €69 per user/mo | No | Named in Q1 2026 restriction estimates (third-party) | Coexist |
| Dux-Soup | Browser-extension LinkedIn automation | *(Verify)* | No | — | Coexist |
| Valley | AI LinkedIn outbound | *(Verify)* | No | — | Coexist |
| OpenOutreach | OSS LinkedIn automation via stealth browser | Free | GPL-3.0 | — | Coexist (won't integrate) |

### 21.12 Shared inbox and meeting scheduling

**Value against this category:**

- **Replaces** a separate shared inbox for *sales replies*: the unibox puts replies on the record.
- **Integrates with** schedulers; we don't build booking.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Front | Shared inbox for customer operations | Per seat, ann.: Starter $25, Pro $65, Enterprise $105 | No | — | Partial (unibox covers sales replies) |
| Missive | Team inbox + chat | Per user, yearly: $14 / $24 / $36 | No | — | Partial |
| Hiver | Gmail/Outlook shared inbox | Growth $25 ann. / $35 mo.; Pro $55 / $65; Elite $85 / $95 | No | — | Partial |
| Calendly | Scheduling + routing | Free; Standard $10/seat, Teams $16 (yearly); Enterprise from $15K/yr | No | — | Integrate |
| Cal.com | OSS scheduling infrastructure | Free; Teams $12/user; Orgs $28 (yearly) | AGPL-3.0 + commercial /ee | — | Integrate (natural OSS pairing) |
| SavvyCal | Scheduling links | Basic $10 ann. / $12 mo.; Premium $17 / $20 | No | — | Integrate |
| Chili Piper | Inbound routing + scheduling | $15K/yr with 15 seats (annual) | No | — | Integrate / Coexist |

### 21.13 Newsletters, email marketing and marketing automation

**Value against this category:**

- Broadcasts and journeys share suppression, consent and the record graph with outbound.
- Pricing is by sends, not subscriber tiers.
- A recommendation network on hosted.
- Not in scope: paid subscriptions or creator monetization.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| beehiiv | Newsletter platform with ad and recommendation networks | Free to 2,500 subs; paid from ~$49–69/mo yearly *(Verify tier)* | No | Plans renamed (no longer Launch/Scale/Max) | Replace (phase 2) |
| Substack | Newsletters + paid subscriptions | Free; 10% of paid revenue + Stripe fees | No | — | Partial (no paid subscriptions or discovery network) |
| Kit (ex-ConvertKit) | Creator email marketing | Tiers *(price not rendered)* | No | — | Replace |
| Mailchimp | SMB email marketing | Free 250 contacts; Essentials $13/mo, Standard $20/mo (promo) | No | — | Replace |
| MailerLite | SMB email marketing | Free 250 subs; Comfort from $12/mo; Power from $25 | No | — | Replace |
| Brevo | Email, SMS, WhatsApp marketing + CRM | Free (300/day); Starter by volume | No | — | Replace |
| Buttondown | Minimalist newsletter | Free to 100 subs; add-ons $9 / $29 / $79/mo | No | — | Replace |
| Ghost | Publishing + memberships | Ghost(Pro) $18 / $29/mo yearly (1K members); self-host free | MIT | — | Partial / Coexist |
| listmonk | Self-hosted newsletter manager | Free | AGPL-3.0 | — | Replace (OSS peer) |
| Keila | OSS newsletter tool | Free self-host *(Verify hosted)* | AGPL-3.0 | — | Replace |
| Loops | Email for SaaS | Free to 1K contacts; Growth $49/mo (5K) | No | — | Replace / Partial |
| Customer.io | Behavioral journeys | Essentials $100/mo (5K profiles); Premium $1,000/mo ann. | No | — | Partial (journeys) |
| ActiveCampaign | Email automation + CRM | By contacts, yearly *(price not rendered)* | No | — | Replace |
| Klaviyo | B2C/e-commerce email + SMS | Free (250 profiles) | No | — | Coexist |
| HubSpot Marketing Hub | Marketing automation | Pro $800/mo with 3 seats (third-party) | No | — | Replace (SMB) |
| Marketo Engage | Enterprise marketing automation (Adobe) | Quote | No | — | Partial / Coexist |
| Salesforce Account Engagement | B2B marketing automation (ex-Pardot) | Quote | No | — | Partial / Coexist |
| Mautic | OSS marketing automation | Free | GPL-3.0 | Mautic 7 GA January 2026 | Replace (OSS peer) |
| Ortto | Marketing automation + CDP | *(Verify)* | No | Canva acquisition announced April 2026 (third-party) | Replace |
| Dittofeed | OSS journey orchestration | Free | MIT *(Verify)* | — | Partial |

### 21.14 Forms and landing pages

**Value against this category:** forms write straight into the CRM, enroll journeys and respect consent. No Zapier glue.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Typeform | Conversational forms | Basic $28 ann. / $39 mo. (100 responses) | No | — | Replace / Partial |
| Tally | Doc-style forms | Free; Pro $24/mo; Business $74/mo | No | — | Replace |
| Jotform | Form builder + apps | Free; paid from $19/mo | No | — | Partial |
| Fillout | Forms with integrations | Free; Starter $15/mo; Pro $40; Business $75 (annual) | No | — | Replace |
| Unbounce | Landing pages | Starter $22 ann. / $29 mo.; Build $74 / $99 | No | — | Replace |
| Leadpages | Landing pages | *(Verify)* | No | — | Replace |
| Carrd | One-page sites | *(Verify)* | No | — | Partial |
| Formbricks | OSS surveys and forms | Community free; Experience Suite by quote | AGPL-3.0 | — | Integrate / Replace |
| HeyForm / OpnForm | OSS form builders | Free self-host | AGPL-3.0 *(Verify)* | — | Replace |

### 21.15 Social publishing and LinkedIn content

**Value against this category:**

- Content angles learned from what actually got replies in email.
- Posting through official APIs (via Postiz).
- One suppression and consent model.
- Not in scope: enterprise social listening.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Buffer | Social scheduling | Free for 3 channels; Essentials $5/channel/mo; Team $10 | No | — | Partial |
| Hootsuite | Enterprise social management | Standard from $99/user/mo (annual) | No | — | Coexist |
| Sprout Social | Enterprise social suite | Essentials $79/seat ann. / $99 mo. | No | — | Coexist |
| Later | Creator scheduling + influencer tools | Starter $18.75/mo yearly | No | — | Coexist |
| Postiz | OSS scheduler (LinkedIn, X, IG and more) with public API | Cloud $23 ann. / $29 mo. and up; self-host free | AGPL-3.0 | ~32.6K stars | Integrate (openlangen's social layer) |
| Typefully | X / LinkedIn / Threads writing | *(price not rendered)* | No | — | Partial (content engine) |
| Taplio | LinkedIn AI content + scheduling | Starter $39, Growth $69, Pro $199 (monthly) | No | — | Partial |
| Hypefury | Creator social automation | $6/mo flexible; $19/mo full | No | — | Partial |
| AuthoredUp | LinkedIn post editor + analytics | $16.63 ann. / $19.95 mo. | No | — | Partial |
| Supergrow | LinkedIn AI content | Pro $31 ann. / $39 mo. | No | — | Partial |
| Copy.ai | GTM AI content + workflows | *(Verify)* | No | Acquired by Fullcast (October 2025) | Partial |

### 21.16 Calling, dialers, SMS and conversation intelligence

**Value against this category:**

- Phase 3 BYO telephony brings call tasks into sequences, billed on the customer's own CPaaS account.
- Call notes land on the record.
- Not in scope: competing with power dialers or call recorders in phase 1.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Aircall | Cloud phone system | Essentials $30/license/mo, Pro $50 (annual; 3-license minimum) | No | — | Partial / Integrate |
| JustCall | Cloud phone, SMS, AI | Team $29/user, Pro $49 (annual; 2-license minimum) | No | — | Partial / Integrate |
| Dialpad | AI UCaaS + contact center | Connect from $15/user; Sell $39–79 | No | — | Coexist / Integrate |
| Kixie | Power dialer + SMS | *(price not rendered)* | No | — | Partial |
| CloudTalk | Cloud call center | Starter €25 ann. / €34 mo. | No | — | Partial / Integrate |
| Orum | AI parallel dialer | Quote | No | — | Integrate |
| Nooks | AI parallel dialer | Quote | No | — | Integrate |
| RingCentral | UCaaS | *(Verify)* | No | — | Coexist |
| Twilio / Telnyx / Plivo | Voice and SMS APIs (CPaaS) | Usage-based | No | — | Orchestrate (BYO telephony) |
| Gong | Revenue intelligence | Per user + platform fee; quote | No | — | Integrate / Coexist |
| Fathom | AI notetaker | Free; Premium $16 ann. / $20 mo.; Business $25 / $34 | No | Acquired by Superhuman (September 2026) | Integrate |
| Fireflies | AI notetaker | Free; Pro $10 ann. / $18 mo.; Business $19 / $29 | No | — | Integrate |
| tl;dv | Meeting recorder | *(Verify)* | No | — | Integrate |
| Avoma | Meeting assistant + CI | *(Verify)* | No | — | Integrate |
| Granola | Botless AI notepad | Free; Business $14/user/mo; Enterprise $35 | No | — | Integrate |

### 21.17 Workflow and integrations

**Value against this category:**

- Native flows (journeys, webhooks, the MCP server) remove most "glue" zaps.
- Composio covers the long tail of apps.
- The remaining tools stay as integrations.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Zapier | No-code automation | Free; Professional from $19.99/mo; Team from $69 | No | — | Integrate (Partial replace for CRM glue) |
| Make | Visual automation | Credit-based; free 1,000 credits/mo | No | Now credit-based | Integrate |
| n8n | Workflow automation + AI agents | Cloud €20 / €50/mo (annual); self-host free | Sustainable Use License (source-available, not OSI) | — | Integrate |
| Pipedream | Developer workflows, 2K+ connectors | *(Verify)* | No | Workday agreed to acquire (November 2025) | Integrate |
| Composio | Tool and integration layer for agents | Hobby free (100K tool calls); Pro $29/mo + $0.0003/call | SDK open *(Verify)* | — | Integrate (gives eve tools) |
| Activepieces | OSS Zapier alternative | Free | MIT *(Verify)* | — | Integrate |

### 21.18 Agency all-in-ones, recruiting, fundraising and customer success

**Value against this category:**

- **Agencies:** client workspaces with native safe cold outbound and unlimited seats.
- **Recruiting and fundraising:** templates on the same engine.
- **Customer success:** post-sale pipelines cover the onboarding slice.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| GoHighLevel | White-label agency CRM, funnels, SMS | Starter $97/mo, Unlimited $297, Agency Pro $497 (usage billed extra) | No | — | Replace (agency plan + template) |
| Systeme.io | Funnels, courses, email | Free; Startup $17/mo; Unlimited $97 | No | — | Partial |
| Keap | SMB CRM + automation | $299/mo monthly or $2,988/yr; 2 users included | No | Now a Thryv brand | Replace |
| Kartra | Funnels + memberships | Essentials $52 ann. / $59 mo. | No | — | Partial |
| Wrangle.ai | AI-first candidate sourcing and outreach | From $199/user (Capterra); Starter $159 ann. / $199 mo. per seat (third-party); credits for contact data | No | — | Partial (Talent template; not a launch market) |
| Gem | Recruiting CRM, sourcing, ATS | Custom by FTE; Startup Program $130/mo yearly | No | — | Partial |
| hireEZ | AI sourcing + outreach | Quote; ~$3K–10K/seat/yr (third-party) | No | — | Partial |
| SeekOut | AI talent search | Quote; ~$6K–12K/seat/yr (third-party) | No | — | Partial |
| Juicebox (PeopleGPT) | Natural-language people search + agents | Free; ~$99–199/seat; Agents $199/mo *(billing labels unclear)* | No | — | Partial / Orchestrate |
| Foundersuite | Investor DB + fundraising CRM | Free; Silver $745/yr; Platinum $1,609/yr | No | — | Replace (minus the investor DB) |
| Visible | Investor updates + CRM | Free; Base $59 ann. / $69 mo. | No | — | Partial (updates map to broadcasts) |
| Vitally | Customer success platform | Request pricing; Vendr median ~$34.5K/yr (third-party) | No | — | Partial |
| Planhat | Customer platform | *(Verify)* | No | — | Partial |
| ChurnZero | Customer success platform | Quote; Vendr median ~$44.7K/yr (third-party) | No | Added a "Retrospective" agent (August 2026) | Partial |
| Gainsight | Enterprise customer success | Quote; Vendr median ~$49.9K/yr (third-party) | No | Staircase AI folded in as "Insight Agent" | Coexist / Partial |

### 21.19 Live chat, support and out-of-scope tools

**Value against this category:** none intended. The table makes the boundary explicit: integrate or coexist.

| Tool | What it is | Pricing model / entry price | OSS | 2025–26 status | Relationship |
| --- | --- | --- | --- | --- | --- |
| Intercom | Support platform + Fin AI agent | Essential $19 ann. / $29 mo. per seat; Fin $0.99 per outcome | No | — | Coexist / Integrate |
| Crisp | Chat + inbox | Free; Mini $45/workspace/mo | No | — | Coexist / Integrate |
| Drift | Conversational chatbot (Salesloft/Clari) | Quote | No | Taken offline September 2025 after OAuth-token theft affected customers | Coexist (users displaced) |
| Chatwoot | OSS omnichannel inbox + chat | Free self-host | MIT *(Verify)* | — | Integrate |
| Linear, Jira, Asana, Plane | Project management | Various | Plane: AGPL | — | Coexist (out of scope). **[Oct 31]** No client portal built on their data either (Section 8) |
| Documenso **[Oct 31]** | Open-source e-signature | *(Verify)* | AGPL-3.0 *(Verify)* | — | Integrate (deal documents, 13.13) |
| DocuSign **[Oct 31]** | E-signature | *(Verify)* | No | — | Integrate (deal documents, 13.13) |
| Odoo ERP, QuickBooks, Xero | ERP and accounting | Various | Odoo Community: LGPL | — | Integrate (invoicing out of scope) |
| Stripe | Payments and invoicing | Usage-based | No | — | Integrate (customer billing; also our own billing rail) |

### 21.20 Relationship summary

```mermaid
pie showData
  title Tools by openlangen relationship (primary value)
  "Replace" : 79
  "Partial" : 53
  "Orchestrate (BYOK)" : 27
  "Integrate" : 35
  "Coexist / displaced / won't integrate" : 35
```

**Reading the map:**

- **The direct replacement set is CRMs + sequencers + AI SDRs + newsletter tools.** That is where the "one bill instead of four or five tools" pitch is literal.
- **Orchestrate is its own value pool (27 rows).** openlangen doesn't replace data vendors; it makes them interchangeable behind one waterfall with provenance, so customers keep their contracts and drop the glue.
- **The "won't integrate" rows are a feature.** Listing them openly (LinkedIn automation, logged-in scrapers) is part of the safe-outbound positioning.

---

## Appendix A. Sources

Re-check every source before external use. Prices and statuses change often.

### A.1 Sources from the brief (consulted October 2026)

| Source | Location |
| --- | --- |
| Attio help: create a sequence (cold outreach non-use case) | attio.com/help/reference/automations/sequences/create-a-sequence |
| Attio pricing and 2026 AI timeline (tl;dv review) | tldv.io/blog/attio-crm |
| Attio Series B, $52M led by GV (Tech.eu) | tech.eu/2025/08/26/attio-raises-52m-series-b-to-scale-crm-platform |
| Close pricing 2026 (usagepricing.com blueprint) | usagepricing.com/blueprint/close-crm |
| Wrangle on Capterra (starting price) | capterra.in/software/1237213/Wrangle |
| Wrangle review: credits for contact info, API and MCP | selectsoftwarereviews.com/reviews/wrangle |
| Proxycurl shutdown announcement | nubela.co/blog/goodbye-proxycurl |
| LinkedIn action against HeyReach (Northlight) | northlight.ai/blog/what-happens-when-linkedin-bans-your-tool |
| LinkedIn automation safety 2026 (Valley) | joinvalley.co/blog/linkedin-automation-safety-2026 |
| Gmail bulk sender enforcement (Warmy) | warmy.io/blog/email-deliverability/gmail-bulk-sender-requirements-explained |
| Microsoft bulk sender requirements (Something Inc.) | somethinginc.com/blog/cold-email-deliverability-playbook-2026 |
| PlanetScale Postgres: pgvector | planetscale.com/docs/postgres/extensions/pgvector |
| Erxes on Railway and The GTM Directory | railway.com/deploy/erxes · thegtmdirectory.com/tools/erxes |
| Huly review (Elestio) and pricing (Toolradar) | blog.elest.io/self-host-huly · toolradar.com/tools/huly |
| Odoo pricing 2026 (ERPResearch) | erpresearch.com/pricing/odoo |
| Twenty 2.0 and stars (Stork, Techsy) | stork.ai/fr/twenty-2-0 · techsy.io/en/blog/open-source-crm-startups |
| Postiz repository summary (SourcePulse) | sourcepulse.org/projects/1649676 |
| Mautic 7 (Stork) | stork.ai/en/mautic |
| Open-source beehiiv alternatives (openapps.pro) | openapps.pro/alternatives/beehiiv |
| Lightfield $47M Series A (SiliconANGLE) | siliconangle.com |
| Day AI $20M Series A (Techleap) | finder.techleap.nl/news/feed/day-ai-raises-20m-from-sequoia |
| Unify Series B (Business Wire) and pricing (SyncGTM) | businesswire.com · syncgtm.com/blog/unify-gtm-review |
| Explee review (Salesforge) | salesforge.ai/blog/explee-review |
| Clay pricing overhaul, March 2026 (Landbase, SyncGTM) | landbase.com/blog/clay-pricing · syncgtm.com/blog/clay-pricing-change |
| Lago and usage billing (Hyperline) | hyperline.co/geo/top-usage-based-billing-platforms-startups-2026 |

### A.2 Sources from the Sections 3/10/11 revisions

**Opened and read:**

- [Electric is joining Databricks](https://electric.ax/blog/2026/08/11/electric-joining-databricks.md), Electric blog, August 11, 2026
- [Electric Shapes guide](https://electric.ax/docs/sync/guides/shapes)
- [Electric llms.txt index](https://electric.ax/llms.txt)
- [vercel-labs/steve: self-hosted eve reference](https://github.com/vercel-labs/steve) *(superseded October 29: openlangen doesn't run eve off Vercel)*

**Seen in search results only; open each before quoting externally:**

- [Zero self-hosting docs](https://zero.rocicorp.dev/docs/self-host.md) and [Zero open-source license page](https://zero.rocicorp.dev/docs/open-source)
- [Zero 1.6 PlanetScale failover notes](https://github.com/rocicorp/zero-docs/pull/294/files) and [Cloud Zero](https://zero.rocicorp.dev/docs/cloud-zero)
- [Electric auth guide](https://electric.ax/docs/sync/guides/auth) and [Electric on PlanetScale](https://electric-sql.com/docs/integrations/planetscale.md)
- [Workflow Postgres World](https://useworkflow.dev/worlds/postgres) *(superseded October 29)* and [Vercel Services guide](https://vercel.com/kb/guide/vercel-services)
- [TanStack DB blog](https://tanstack.com/db/latest/docs/blog) and [PowerSync's Electric migration guide](https://docs.powersync.com/migration-guides/electric.md)
- [LinkedIn Member Post Analytics API launch](https://ppc.land/linkedin-enables-third-party-analytics-access-with-new-member-post-api/), [Instagram content publishing limits](https://developers.facebook.com/documentation/instagram-platform/content-publishing) and [Instagram's 2026 originality policy](https://petapixel.com/2026/04/30/new-instagram-policies-target-reposted-content/)

### A.3 New sources: infrastructure, pricing and unit costs (checked October 28, 2026)

Spot-checked directly for this document: the Cloud Zero pricing, Amazon SES pricing, Anthropic pricing and Hetzner price-adjustment pages. Other figures came from pages a research pass opened on the same day.

- Fly.io: [docs.fly.io/about/pricing](https://docs.fly.io/about/pricing) · [fly.io/pricing.md](https://fly.io/pricing.md)
- Railway: [docs.railway.com/pricing/plans](https://docs.railway.com/pricing/plans)
- Render: [render.com/pricing](https://render.com/pricing)
- Hetzner: [price adjustment](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/) · [cost-optimized cloud](https://www.hetzner.com/cloud/cost-optimized/) · [regular-performance cloud](https://www.hetzner.com/cloud/regular-performance/) · [AX matrix](https://www.hetzner.com/dedicated-rootserver/matrix-ax/)
- Scaleway: [scaleway.com/fr/tarifs/virtual-instances](https://scaleway.com/fr/tarifs/virtual-instances) · OVH: [ovhcloud.com/en-ie/vps](https://www.ovhcloud.com/en-ie/vps/)
- Cloud Zero: [zero.rocicorp.dev/#pricing](https://zero.rocicorp.dev/#pricing)
- PlanetScale: [planetscale.com/pricing.md](https://planetscale.com/pricing.md) · [eu-central](https://planetscale.com/pricing.md?region=eu-central)
- Trigger.dev: [trigger.dev/pricing](https://trigger.dev/pricing) · [self-hosting with Docker](https://trigger.dev/docs/self-hosting/docker.md)
- Amazon SES: [aws.amazon.com/ses/pricing](https://aws.amazon.com/ses/pricing/) · [pricing plans announcement](https://aws.amazon.com/about-aws/whats-new/2026/07/amazon-ses-pricing-plans/) · [plans in the developer guide](https://docs.aws.amazon.com/ses/latest/dg/pricing-plans.html)
- Resend: [resend.com/pricing.md](https://resend.com/pricing.md)
- Lago: [getlago.com/pricing.md](https://getlago.com/pricing.md) · Stripe: [stripe.com/en-us/billing/pricing](https://stripe.com/en-us/billing/pricing) · [recording usage API](https://docs.stripe.com/billing/subscriptions/usage-based/recording-usage-api.md)
- Composio: [composio.dev/pricing.md](https://composio.dev/pricing.md)
- LLM prices: [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) · [OpenAI](https://developers.openai.com/api/docs/pricing) · [OpenAI embeddings](https://developers.openai.com/api/docs/models/text-embedding-3-small) · [Google Gemini](https://ai.google.dev/gemini-api/docs/pricing)
- Packaging benchmarks: [Clay](https://www.clay.com/pricing) · [Instantly](https://instantly.ai/pricing.md) · [Smartlead](https://www.smartlead.ai/pricing) · [lemlist](https://www.lemlist.com/pricing) · [Apollo plans](https://www.apollo.io/insights/more-information-on-what-they-are-paying-for-in-apollo-plan-detailsusage-walkthrough) · [Apollo (Landbase, third-party)](https://www.landbase.com/blog/apollo-pricing) · [beehiiv](https://www.beehiiv.com/pricing?subscriberCount=2500) · [HubSpot Starter](https://www.hubspot.com/products/crm/starter) · [Twenty](https://twenty.com/pricing) · [Huly](https://huly.io/pricing) · [HighLevel](https://www.gohighlevel.com/pricing)
- Google restricted scopes and CASA: [restricted-scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification) · [security assessment](https://support.google.com/cloud/answer/13465431?hl=en) · [TAC Security CASA](https://tacsecurity.com/google-casa-cloud-application-security-assessment/) · [Switch Labs (third-party, 2024 table)](https://www.switchlabs.dev/post/casa-tier-2-tier-3-security-review-providers-pricing-and-the-cheapest-option) · [DeepStrike (third-party)](https://deepstrike.io/blog/google-casa-security-assessment-2025)

### A.3a October 29 sources: deployment and pricing

- Vercel plans: [Makerkit, Vercel cost in 2026](https://makerkit.dev/blog/saas/vercel-cost) (third-party; Pro $20 per seat with $20 of usage, Hobby non-commercial) *(Verify on vercel.com/pricing)*
- Trigger.dev plans: [Costbench, Trigger.dev free plan](https://costbench.com/software/ai-workflow-orchestration/trigger-dev/free-plan/) (third-party; Free / Hobby $10 / Pro $50)
- Precedent for "self-host on your own managed accounts": [Dub self-hosting guide](https://dub.co/docs/self-hosting) (requires Vercel, PlanetScale, Upstash and Tinybird; no Docker)
- Composio: [pricing](https://composio.dev/pricing.md) (tool calls and trigger events) · [Gmail managed auth, no Google verification on your end](https://composio.dev/blog/ship-gmail-integration-in-minutes) (vendor-authored) · [Google OAuth guide](https://docs.composio.dev/kb/guide/platform-google-oauth.md)
- The October 28 sources for Fly.io, Railway, Render, Hetzner, Scaleway and OVH (A.3) are no longer used for decisions.

### A.4 New sources: compliance, platform rules and trust

- **Cold-email law:**
  - FTC: [CAN-SPAM guide](https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business)
  - Canada: [CRTC CASL guidance](https://crtc.gc.ca/eng/com500/guide.htm) · [ISED CASL](https://ised-isde.canada.ca/site/canada-anti-spam-legislation/en/understand-canadas-anti-spam-legislation/understand-canadas-anti-spam-legislation-sub/understanding-canadas-anti-spam-legislation)
  - EU texts: [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj) · [ePrivacy Directive](https://eur-lex.europa.eu/eli/dir/2002/58/oj) · [EDPB Guidelines 1/2024](https://www.edpb.europa.eu/system/files/2024-10/edpb_guidelines_202401_legitimateinterest_en.pdf)
  - EU process: [Hunton on ePrivacy withdrawal](https://www.hunton.com/privacy-and-cybersecurity-law-blog/european-commission-withdraws-eprivacy-regulation-and-ai-liability-directive-proposals) · [Digital Omnibus Council position](https://www.lovguiden.dk/en/det-offentlige/raadet-for-den-europaeiske-union/2026-10-21-raadet-vil-beholde-gdprs-definition-af-personoplysninger-i-digital-omnibus)
  - France (CNIL): [prospecting rules](https://www.cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel) · [guessed professional emails](https://www.cnil.fr/fr/reconstitution-adresses-professionnelles-quel-cadre) · [KASPR fine](https://www.cnil.fr/en/data-scraping-kaspr-fined-eu240000) · [SOLOCAL fine](https://cnil.fr/en/data-brokers-solocal-marketing-services-fined-eu900000) · [2025 sanctions](https://cnil.fr/fr/bilan-sanctions-2025)
  - Germany: [UWG §7](https://www.gesetze-im-internet.de/uwg_2004/__7.html) · [IHK München](https://www.ihk-muenchen.de/email-marketing/) · [WBS](https://www.wbs.legal/it-und-internet-recht/datenschutzrecht/achtung-beim-direktmarketing-das-muessen-sie-bei-kaltakquise-beachten-78731/)
  - Netherlands and Spain: [Overloop NL](https://overloop.com/nl/blog/koude-acquisitie-wetgeving) · [Overloop ES](https://overloop.com/blog/es/b2b-cold-email-espana-rgpd-aepd)
  - Italy: [Garante 2023 (Cybersecurity360)](https://www.cybersecurity360.it/news/e-mail-pubblicitarie-inviate-senza-consenso-arriva-lo-stop-del-garante-privacy/) · [Lusha €2M (PPC Land)](https://ppc.land/italy-fines-lusha-2-million-euros-orders-erasure-of-italian-contact-data/)
  - UK: [ICO PECR email rules](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-direct-marketing-using-electronic-mail/how-do-we-comply-with-the-pecr-electronic-mail-marketing-rules/) · [ICO DUAA commencement](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2026/02/statement-on-the-commencement-of-the-data-use-and-access-act-duaa) · [ICO KRA Consultancy](https://ico.org.uk/action-weve-taken/enforcement/2026/05/kra-consultancy-ltd-mpn/) · [Mayer Brown](https://www.mayerbrown.com/en/insights/publications/2025/06/the-data-use-and-access-act-pecr-reform-rules-relating-to-electronic-marketing-and-cookies-in-the-uk) · [Addleshaw Goddard](https://www.addleshawgoddard.com/en/insights/insights-briefings/2025/data-protection/data-use-and-access-act-2025-top-7-changes/) · [DMA via Marketreach](https://www.marketreach.co.uk/blog/uk-data-act-2025-a-new-chapter-direct-marketing)
  - Australia: [ACMA](https://www.acma.gov.au/avoid-sending-spam) · [Legal 500 (Pointon Partners)](https://www.legal500.com/intelligence/australia/consumer-protection/spamming-and-the-spam-act) · [Lululemon fine](https://insideretail.com.au/business/regulatory/lululemon-responds-after-702k-fine-for-email-breaches-202603)
- **Mailbox providers:**
  - Google: [sender guidelines](https://support.google.com/mail/answer/81126?hl=en) · [sender FAQ](https://support.google.com/mail/answer/14229414?hl=en&ref_topic=7279058) · [Workspace sending limits](https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace)
  - Yahoo: [sender best practices](https://senders.yahooinc.com/best-practices/)
  - Microsoft: [Outlook high-volume senders](https://techcommunity.microsoft.com/blog/outlook/strengthening-email-ecosystem-outlook%E2%80%99s-new-requirements-for-high%E2%80%90volume-senders/4399730) · [Twilio summary](https://www.twilio.com/en-us/blog/insights/outlook-new-email-sender-requirements) · [Exchange Online limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits) · [MC787382 mirror](https://mc.merill.net/message/MC787382)
  - Standards and commentary: [RFC 8058](https://datatracker.ietf.org/doc/html/rfc8058) · [MailReach](https://www.mailreach.co/blog/gmail-sender-guidelines)
- **OAuth:**
  - Google: [API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy) · [Workspace API user data policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy) · [Workspace blog on AI protections](https://workspace.google.com/blog/ai-and-machine-learning/api-policy-protections?hl=en) · [Nylas verification guide](https://developer.nylas.com/docs/dev-guide/provider-guides/google/google-verification-security-assessment-guide)
  - Microsoft: [publisher verification](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview) · [app consent policies](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/manage-app-consent-policies) · [MC1163922 Q&A](https://learn.microsoft.com/en-us/answers/questions/5572742/clarification-on-mc1163922)
- **LinkedIn:**
  - LinkedIn's own pages: [User Agreement](https://www.linkedin.com/legal/user-agreement) · [API access](https://learn.microsoft.com/en-us/linkedin/shared/authentication/getting-access) · [Community Management review](https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review?view=li-lms-2026-06) · [restricted uses](https://learn.microsoft.com/en-us/linkedin/marketing/restricted-use-cases?view=li-lms-2026-06) · [member post statistics](https://learn.microsoft.com/en-us/linkedin/marketing/community-management/members/post-statistics?view=li-lms-2026-07)
  - Press and third parties: [Bloomberg Law](https://news.bloomberglaw.com/artificial-intelligence/linkedins-war-against-bot-scrapers-ramps-up-as-ai-gets-smarter) · [Social Media Today on Proxycurl](https://www.socialmediatoday.com/news/linkedin-wins-legal-case-data-scrapers-proxycurl/756101/) · [HeyReach](https://www.heyreach.io/blog/heyreach-ban) · [LeadGenius](https://www.leadgenius.com/resources/linkedins-b2b-data-crackdown-what-changed-by-2026) · [contentin.io (UA §8.2 quote)](https://contentin.io/blog/linkedin-mcp-terms-of-service/)
- **EU AI Act:**
  - Law firms: [Cuatrecasas](https://www.cuatrecasas.com/en/spain/intellectual-property/art/digital-omnibus-ai-has-been-published) · [Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/) · [Cooley](https://www.cooley.com/news/insight/2026/2026-08-03-eu-ai-act-transparency-obligations-take-effect-2-august-2026) · [HLC](https://www.hlc.com/en/publications/the-ai-acts-transparency-obligations-in-light-of-the-eu-commissions-final-version-of-the-guidelines) · [McCann FitzGerald (providers)](https://www.mccannfitzgerald.com/knowledge/data-privacy-and-cyber-risk/ai-transparency-european-commissions-guidelines-on-article-50-part-1-provider-obligations) · [McCann FitzGerald (deployers)](https://www.mccannfitzgerald.com/knowledge/data-privacy-and-cyber-risk/ai-transparency-european-commissions-guidelines-on-article-50-part-2-deployer-obligations)
  - Act text: [Art. 2](https://artificialintelligenceact.eu/article/2/) · [Art. 50 guide](https://artificialintelligenceact.eu/transparency-rules-article-50/) · [Art. 99](https://artificialintelligenceact.eu/article/99/) · [Art. 113](https://artificialintelligenceact.eu/article/113/)
- **Trust:**
  - Certification costs: [Drata SOC 2 cost](https://drata.com/learn/soc-2/cost) · [SOC 2 software pricing](https://soc2auditors.org/insights/soc-2-software-pricing-comparison/) · [ISO 27001 cost](https://consilien.com/news/iso-27001-certification-cost-timeline)
  - Buyer expectations: [Rework security checklist](https://resources.rework.com/guides/choosing-software/software-security-checklist-for-buyers) · [CSA CAIQ](https://cloudsecurityalliance.org/articles/what-is-caiq)
  - Data Privacy Framework: [WilmerHale on the DPF appeal](https://www.wilmerhale.com/en/insights/blogs/wilmerhale-privacy-and-cybersecurity-law/20251201-european-court-of-justice-to-review-challenge-to-eu-us-data-privacy-framework) · [ITdaily on Microsoft's intervention](https://itdaily.com/news/business/microsoft-latombe-eu-us-data-privacy-framework/)
- **Licensing:**
  - Licence text and policies: [GNU AGPL v3](https://www.gnu.org/licenses/agpl-3.0.en.html) · [Google AGPL policy](https://opensource.google/docs/using/agpl-policy/)
  - Vendor precedents: [Grafana relicensing Q&A](https://grafana.com/blog/2021/04/20/qa-with-our-ceo-on-relicensing/) · [Plausible Community Edition](https://ingest.plausible.io/blog/community-edition) · [Postiz repo](https://github.com/gitroomhq/postiz-app) · [Cal.com AGPL + EE](https://next.cal.com/blog/changing-to-agplv3-and-introducing-enterprise-edition) · [Twenty (OpenTechHub)](https://www.opentechhub.io/twenty/)
  - Contributor terms: [CERN OSPO on CLAs/DCOs](https://ospo.docs.cern.ch/recommendations/CLAs-and-DCOs) · [Open Core Ventures handbook](https://handbook.opencoreventures.com/startup-manual/fundamentals/licensing-and-distribution)
- **Buyer questions:** [Rework sales-engagement criteria](https://resources.rework.com/guides/choosing-software/sales-engagement-evaluation-criteria) · [Rework CRM migration guide](https://resources.rework.com/guides/choosing-software/crm-migration-guide) · [Inventive CRM RFI](https://www.inventive.ai/blog-posts/the-ultimate-guide-to-crafting-a-winning-crm-rfi-in-2026) · [Unify POC questions](https://unifygtm.com/explore/sales-engagement-platform-poc-questions) · [FirstSales AI SDR questions](https://firstsales.io/blog/ai-sdr-demo-questions/)

### A.5 New sources: competitive inventory (Section 21)

**Vendor pricing pages** (opened October 2026; some rendered without figures):

- **CRM:**
  - SMB and startup: [Pipedrive](https://www.pipedrive.com/en/pricing) · [Attio](https://attio.com/pricing) · [HubSpot Sales](https://www.hubspot.com/pricing/sales) · [Folk](https://www.folk.app/pricing) · [Close](https://www.close.com/pricing) · [Copper](https://www.copper.com/pricing) · [monday CRM](https://monday.com/crm/pricing) · [Salesflare](https://salesflare.com/pricing) · [Capsule](https://capsulecrm.com/pricing/) · [Less Annoying CRM](https://www.lessannoyingcrm.com/pricing) · [Streak](https://www.streak.com/pricing) · [Freshsales](https://www.freshworks.com/crm/pricing/) · [Nutshell](https://www.nutshell.com/pricing) · [Bigin](https://www.bigin.com/pricing.html) · [noCRM](https://www.nocrm.io/pricing) · [Zoho CRM](https://www.zoho.com/crm/zohocrm-pricing.html)
  - Relationship and open source: [Affinity](https://www.affinity.co/pricing) · [Twenty](https://twenty.com/pricing) · [Frappe CRM](https://frappe.io/crm/pricing)
- **Outbound:**
  - Cold email and sales engagement: [Instantly](https://instantly.ai/pricing) · [Smartlead](https://www.smartlead.ai/pricing) · [lemlist](https://www.lemlist.com/pricing) · [Reply.io](https://reply.io/pricing/) · [Woodpecker](https://www.woodpecker.co/pricing/) · [Saleshandy](https://www.saleshandy.com/pricing/) · [Mailshake](https://mailshake.com/pricing/) · [QuickMail](https://quickmail.com/pricing) · [Klenty](https://www.klenty.com/pricing/) · [Snov.io](https://snov.io/pricing) · [GMass](https://www.gmass.co/pricing) · [Mailmeteor](https://mailmeteor.com/pricing) · [Outreach](https://www.outreach.ai/pricing) · [Salesloft](https://www.salesloft.com/pricing) · [Amplemarket](https://www.amplemarket.com/pricing) · [La Growth Machine](https://lagrowthmachine.com/pricing/) · [Mixmax](https://www.mixmax.com/pricing) · [Yesware](https://www.yesware.com/pricing/)
  - AI SDRs: [AiSDR](https://aisdr.com/pricing/) · [Artisan](https://www.artisan.co/pricing) · [Relevance AI](https://relevanceai.com/pricing)
- **Data:**
  - Contact data and enrichment: [Apollo](https://www.apollo.io/pricing) · [Clay](https://www.clay.com/pricing) · [Hunter](https://hunter.io/pricing) · [Lusha](https://www.lusha.com/pricing/) · [Findymail](https://www.findymail.com/pricing) · [Prospeo](https://prospeo.io/pricing) · [FullEnrich](https://fullenrich.com/pricing) · [LeadMagic](https://www.leadmagic.io/pricing) · [Dropcontact](https://www.dropcontact.com/pricing) · [BetterContact](https://bettercontact.rocks/pricing/) · [UpLead](https://www.uplead.com/pricing/) · [People Data Labs](https://www.peopledatalabs.com/pricing) · [Wiza](https://wiza.co/pricing) · [Kaspr](https://www.kaspr.io/pricing) · [BuiltWith](https://builtwith.com/plans) · [Seamless.ai](https://seamless.ai/pricing) · [RocketReach](https://rocketreach.co/pricing) · [Crunchbase](https://www.crunchbase.com/buy/select-product) · [PhantomBuster](https://phantombuster.com/pricing)
  - Search APIs: [Exa](https://exa.ai/pricing) · [Tavily](https://www.tavily.com/pricing) · [Firecrawl](https://www.firecrawl.dev/pricing)
  - Verification: [ZeroBounce](https://www.zerobounce.net/email-validation-pricing) · [NeverBounce](https://neverbounce.com/pricing) · [Bouncer](https://www.usebouncer.com/pricing/) · [Reacher](https://reacher.email/pricing)
  - Signals: [Unify](https://www.unifygtm.com/pricing) · [Common Room](https://www.commonroom.io/pricing/) · [Warmly](https://www.warmly.ai/pricing) · [RB2B](https://www.rb2b.com/pricing) · [Leadfeeder/Dealfront](https://www.leadfeeder.com/pricing/) · [Snitcher](https://snitcher.com/pricing) · [Vector](https://www.vector.co/pricing) · [Trigify](https://www.trigify.io/pricing) · [UserGems](https://www.usergems.com/pricing)
- **Deliverability and LinkedIn automation:** [lemwarm](https://www.lemwarm.com/pricing) · [Warmy](https://www.warmy.io/pricing) · [MailReach](https://www.mailreach.co/pricing) · [GlockApps](https://glockapps.com/pricing/) · [Mailforge](https://www.mailforge.ai/pricing) · [Zapmail](https://zapmail.ai/pricing) · [HeyReach](https://www.heyreach.io/pricing) · [Expandi](https://expandi.io/pricing/) · [Waalaxy](https://waalaxy.com/pricing)
- **Inbox and scheduling:** [Front](https://front.com/pricing) · [Missive](https://missiveapp.com/pricing) · [Hiver](https://hiverhq.com/pricing) · [Calendly](https://calendly.com/pricing) · [Cal.com](https://cal.com/pricing) · [SavvyCal](https://savvycal.com/pricing) · [Chili Piper](https://www.chilipiper.com/pricing)
- **Email marketing:** [beehiiv](https://www.beehiiv.com/pricing) · [Substack](https://support.substack.com/hc/en-us/articles/360037607131-How-much-does-Substack-cost) · [Kit](https://kit.com/pricing) · [Mailchimp](https://mailchimp.com/pricing/marketing/) · [MailerLite](https://www.mailerlite.com/pricing) · [Brevo](https://www.brevo.com/pricing/) · [Buttondown](https://buttondown.com/pricing) · [Ghost](https://ghost.org/pricing/) · [Loops](https://loops.so/pricing) · [Customer.io](https://customer.io/pricing) · [ActiveCampaign](https://www.activecampaign.com/pricing) · [Klaviyo](https://www.klaviyo.com/pricing)
- **Forms and landing pages:** [Typeform](https://www.typeform.com/pricing/) · [Tally](https://tally.so/pricing) · [Jotform](https://www.jotform.com/pricing/) · [Fillout](https://www.fillout.com/pricing) · [Unbounce](https://unbounce.com/pricing/) · [Formbricks](https://formbricks.com/pricing)
- **Social:** [Buffer](https://buffer.com/pricing) · [Hootsuite](https://www.hootsuite.com/plans) · [Sprout Social](https://sproutsocial.com/pricing/) · [Later](https://later.com/pricing/) · [Postiz](https://postiz.com/pricing) · [Typefully](https://typefully.com/pricing) · [Taplio](https://taplio.com/pricing) · [Hypefury](https://hypefury.com/pricing/) · [AuthoredUp](https://authoredup.com/pricing) · [Supergrow](https://www.supergrow.ai/pricing)
- **Calling and conversation intelligence:** [Aircall](https://aircall.io/pricing/) · [JustCall](https://justcall.io/pricing/) · [Dialpad](https://www.dialpad.com/pricing/) · [Kixie](https://www.kixie.com/pricing/) · [CloudTalk](https://www.cloudtalk.io/pricing) · [Gong](https://www.gong.io/pricing/) · [Fathom](https://www.fathom.ai/pricing) · [Fireflies](https://fireflies.ai/pricing) · [Granola](https://www.granola.ai/pricing)
- **Automation:** [Zapier](https://zapier.com/pricing) · [Make](https://www.make.com/en/pricing) · [n8n](https://n8n.io/pricing/)
- **Agencies and all-in-ones:** [GoHighLevel](https://www.gohighlevel.com/pricing) · [Systeme.io](https://systeme.io/pricing) · [Keap](https://keap.com/pricing) · [Kartra](https://kartra.com/pricing)
- **Recruiting, fundraising and customer success:** [Gem](https://www.gem.com/pricing) · [Juicebox](https://juicebox.ai/pricing) · [Foundersuite](https://foundersuite.com/pricing) · [Visible](https://visible.vc/pricing/) · [Vitally](https://www.vitally.io/pricing)
- **Chat and support:** [Intercom](https://www.intercom.com/pricing) · [Crisp](https://crisp.chat/en/pricing/)

**Repos and licenses:** [Twenty license](https://github.com/twentyhq/twenty/blob/main/LICENSE) · [Twenty](https://github.com/twentyhq/twenty) · [Postiz](https://github.com/gitroomhq/postiz-app) · [n8n](https://github.com/n8n-io/n8n) · [Erxes](https://github.com/erxes/erxes) · [Huly](https://github.com/hcengineering/platform) · [GTM Skills](https://github.com/gtm-skills/gtm) · [openapps.pro outreach alternatives](https://openapps.pro/alternatives/outreach) · [OpenOutreach](https://alternativeto.net/software/openoutreach/about)

**News, status and third-party pages** (some seen in search results only):

- **Acquisitions and shutdowns:**
  - Roundups: [Cleanlist 2026 acquisitions and shutdowns](https://www.cleanlist.ai/blog/2026-08-02-b2b-data-tool-acquisitions-and-shutdowns-2026) · [AI graveyard 2026](https://tooldirectory.ai/ai-graveyard/2026)
  - HubSpot: [Warmly](https://www.cmswire.com/digital-experience/hubspot-acquires-warmly-to-boost-ai-sales-agents/) · [Trigify](https://www.trysignalbase.com/news/acquisitions/trigifyio-acquired-by-hubspot-acquisition)
  - Other buyers: [Salesforce–Qualified](https://www.trysignalbase.com/news/acquisitions/qualified-acquired-by-salesforce-acquisition) · [Zoom–Common Room](https://salesmotion.io/blog/zoom-acquires-common-room) · [Superhuman–Fathom](https://www.goodwinlaw.com/en/news-and-events/news/2026/09/announcements-otherindustries-goodwin-advises-fathom-on-acquisition-by-superhuman) · [Apollo–Pocus](https://thenextweb.com/news/apollo-acquires-pocus-revenue-intelligence-gtm) · [Rox–Persana](https://www.rox.com/articles/persana-ai-joins-forces-with-rox) · [Cursor–Koala](https://cednc.dealroom.co/news/feed/cursor-acquires-koala-15m-startup) · [Workday–Pipedream](https://siliconangle.com/2025/11/19/workday-acquire-pipedream-extend-ai-agent-integrations-across-enterprise-apps/) · [Fullcast–Copy.ai](https://www.usagepricing.com/blueprint/activity/copy-ai-2025-10-15-fullcast-acquisition) · [Nebius–Tavily](https://www.stocktitan.net/sec-filings/NBIS/6-k-nebius-group-n-v-current-report-foreign-issuer-d4c0da26ac8e.html)
  - Clari–Salesloft: [Weflow](https://www.weflow.ai/blog/clari-salesloft-merger-what-changed) · [Revenue.io](https://www.revenue.io/blog/the-salesloft-and-clari-merger-what-it-means-for-your-sales-team)
  - Shutdowns and incidents: [Drift offline](https://www.cxtoday.com/conversational-ai/the-salesloft-drift-chatbot-is-set-to-go-offline-after-customers-suffer-big-breaches/) · [Clearbit changelog](https://clearbit.com/changelog/2025-02-13) · [Proxycurl shutdown](https://www.startuphub.ai/ai-news/startup-news/2025/the-1-linkedin-scraping-startup-proxycurl-shuts-down)
- **Funding and launches:** [Lightfield (SaaStr)](https://www.saastr.com/saastr-ai-app-of-the-week-lightfield-the-ai-native-crm-that-killed-tomes-25-million-users-to-build-something-better/) · [Lightfield raise](https://unite.ai/lightfield-raises-47m-series-a-led-by-a16z-to-accelerate-growth/) · [Reevo](https://pulse2.com/reevo-80-million-closed-to-launch-ai-native-go-to-market-platform-unifying-marketing-sales-and-customer-success) · [Monaco](https://techcrunch.com/2026/02/11/former-founders-fund-vc-sam-blond-launches-ai-sales-startup-to-upend-salesforce/) · [Rox valuation](https://dealroom.co/news/126775-ai-sales-startup-rox-hits-1-2b-valuation-and-8m-arr-with-new-round/)
- **LinkedIn enforcement:** [Artisan restriction](https://techcrunch.com/2026/01/07/yes-linkedin-banned-ai-agent-startup-artisan-but-now-its-back) · [Apollo brand page](https://salesmotion.io/blog/linkedin-removed-apollo-brand-page-2025-alternatives) · [ProAPIs suit](https://securityaffairs.com/183001/security/linkedin-sues-proapis-for-15k-month-linkedin-data-scraping-scheme.html) · [Unipile](https://www.unipile.com/proxycurl-alternative/)
- **Company news:** [11x CEO](https://techcrunch.com/2025/05/05/11x-ceo-hasan-sukkar-steps-down/) · [11x claims](https://usagepricing.com/blueprint/activity/2025-03-24-11x-customer-claims-controversy) · [ZoomInfo ticker](https://pipeline.zoominfo.com/sales/zoominfo-ticker-change-from-zi-to-gtm)
- **Third-party pricing:** [Autobound AI SDR guide](https://autobound.ai/blog/ai-sdr-tools-guide) · [Capsule AI CRM pricing](https://capsulecrm.com/blog/ai-crm-pricing/) · [Breakcold on Day AI](https://www.breakcold.com/blog/best-crm-alternatives-to-day-ai) · [Coffee on Clarify](https://coffee.ai/articles/best-clarify-ai-crm-alternatives) · [Coffee on Day AI](https://coffee.ai/articles/day-ai-crm-pricing-2026) · [Regie (PricingSaaS)](https://pricingsaas.com/companies/regie) · [Explee (Shyft)](https://www.shyft.ai/tools/explee) · [hireEZ (GoPerfect)](https://www.goperfect.com/blog/hireez-pricing-in-2026-plans-costs-and-how-it-compares) · [CS platforms (Rework)](https://resources.rework.com/tools/customer-success/vitally-vs-gainsight-vs-churnzero)

### A.6 October 31 sources

- **Origami:** [homepage](https://origami.chat) · [pricing](https://origami.chat/pricing) (both opened October 31, 2026)
- **wepair.works:** [homepage](https://www.wepair.works/) (opened October 31, 2026)

### A.7 November 1 sources

- **Origami:** [changelog](https://origami.chat/changelog) and [pricing](https://origami.chat/pricing) (opened November 1, 2026) · earlier Starter prices: [Citeware listing](https://citeware.io/products/origami) ($29) · [Origami blog, October 5 note](https://origami.chat/blog/linkedin-outreach-mcp-developers-2026) ($49) · [Origami in Attio's app store](https://attio.com/apps/origami)
- **Composio:** [LinkedIn toolkit](https://composio.dev/toolkits/linkedin.md)
- **LinkedIn analytics:** [Member Post Analytics API launch](https://www.destinationcrm.com/Articles/CRM-News/CRM-Across-the-Wire/LinkedIn-Launches-Member-Post-Analytics-API-170402.aspx) · [metrics listed in a Postiz issue](https://github.com/gitroomhq/postiz-app/issues/1680) · [member follower counts endpoint](https://www.withone.ai/knowledge/linked-in/conn_mod_def%3A%3AGKRUZCjCAcI%3A%3AuSShbPGdQKulvsIpCPMrkw) · [company-page follower breakdowns](https://www.owox.com/connectors/linkedin-pages-insights-to-microsoft-teams)
- **LinkedIn connections:** [Member portability APIs (LinkedIn Help)](https://www.linkedin.com/help/linkedin/answer/a6214075) · [Member Data Portability (Microsoft Learn)](https://learn.microsoft.com/en-us/linkedin/dma/member-data-portability/member-data-portability-member) · [what the data download contains (LinkedIn Help)](https://www.linkedin.com/help/linkedin/answer/50191)
- **ICP-focused LinkedIn analytics:** [ConnectSafely](https://connectsafely.ai/articles/best-linkedin-analytics-tools-inbound-authority-metrics-2026) · [traxy](https://traxy.ai/blog/linkedin-analytics-reporting-playbook-b2b-pipeline-roi-2026) · [Taplio](https://taplio.com/linkedin-analytics-tool)

## Appendix B. Glossary

| Term | Meaning |
| --- | --- |
| Agency workspace / client workspace **[Nov 1]** | The parent workspace an agency's staff use, and the child workspace per client, with its own mailboxes, suppression list and data (13.16) |
| AGPL-3.0 | Copyleft license whose §13 extends source-sharing to users who interact with a *modified* program over a network |
| AL1 / AL2 | Google's CASA assurance levels (roughly the old Tier 2 / Tier 3) |
| BYOC | Bring your own cloud: the vendor operates the software in the customer's cloud account |
| BYOK | Bring your own keys: the customer's own API keys for LLMs, data providers or telephony; openlangen adds no markup |
| CASA | Cloud Application Security Assessment, required by Google for apps using restricted scopes; annual |
| Dedicated deployment | A separate Vercel project, Cloud Zero instance and PlanetScale database for one large customer **[Oct 29]** |
| CLA / DCO | Contributor License Agreement (grants relicensing rights) / Developer Certificate of Origin (per-commit sign-off) |
| Coverage **[Nov 1]** | People reached ÷ estimated market size, for one ICP profile (13.19) |
| CVR | Zero's client view records: which rows each client has, used to compute sync diffs |
| DMA portability API **[Nov 1]** | LinkedIn's official API, required by the EU Digital Markets Act, that lets EU, EEA and Swiss members share their own LinkedIn data, including connections, with apps they consent to (16.3) |
| Customer zero **[Oct 31]** | The first user of openlangen: wepair.works, which runs its outbound on openlangen to test the product end to end (Section 10) |
| Daily find loop **[Oct 31]** | The scheduled task that finds new people for a play once a day, applies the exclusion rules and hands them over for approval or enrollment (13.12) |
| Deal document **[Oct 31]** | A file stored on a deal (contract, proposal, invoice), with fields extracted by eve (13.13) |
| DMARC / SPF / DKIM | Email authentication standards; alignment means the From domain matches the authenticated domain |
| eve | The agent runtime from Vercel used for openlangen's AI agent; runs on Vercel World in both editions |
| ICP | Ideal customer profile |
| ICP reach page **[Nov 1]** | The page showing how much of the ideal market a workspace has reached across email and LinkedIn, how it's responding, and what Kyla suggests next (13.19) |
| ICP profile **[Nov 1]** | A workspace's saved answers to the ICP interview: audience, job titles, deal size, exclusions and countries. Plays inherit it (13.15) |
| Kyla **[Nov 1]** | The agent's name in the product. It runs on the eve runtime; sections written before November 1 say "eve" for both (13.8) |
| MCP | Model Context Protocol: a standard way for AI agents to call tools; openlangen exposes its API as an MCP server |
| oRPC | Typed RPC framework used for openlangen's API layer, with OpenAPI output |
| Play **[Oct 31]** | One repeatable way of finding and contacting customers: audience, signal, daily quota, sequence with variants, and autonomy. The main object of the product (13.12) |
| Play preview **[Nov 1]** | A dry run shown before a play starts: 20 sample people, people per week, provider spend and sending capacity (13.12) |
| RFC 8058 | One-click unsubscribe via `List-Unsubscribe-Post` |
| Role resolution **[Nov 1]** | Finding the right person at a company by job title, after a signal returns the company (13.7) |
| SES tenant | Amazon SES construct that isolates reputation and suppression per customer |
| Signal event **[Oct 31]** | A dated fact on a company record that gives a reason to reach out now, such as a funding round or a job posting, stored with its source (13.12) |
| Starter template **[Nov 1]** | A bundle that sets up a workspace for one kind of customer: settings, play templates, reply rules and default autonomy (13.15) |
| Suggestion **[Nov 1]** | A change Kyla proposes from the workspace's results, tracked until its effect is measured (13.17) |
| Unibox | A unified inbox of replies across all sending mailboxes, tied to CRM records |
| Variant **[Oct 31]** | One message angle tested inside a play; at most two are active at a time (13.12) |
| Workflow world | eve's durable-execution backend. openlangen uses Vercel World in both editions |
| zero-cache | Rocicorp Zero's server: replicates Postgres into SQLite and syncs queries to clients |
| ZQL | Zero's query language, used on client and server |

## Appendix C. What changed from the brief

| Brief section | In this document | Change |
| --- | --- | --- |
| 1. Executive summary | 1 | Kept; added the revisions' stack summary and the "What this blueprint adds" list |
| 2. Product scope | 2 | Kept; content engine and Instagram rows from the revisions; module mind map |
| 3.1 Final stack | 3.1 | **Revised**: App, API (new), Sync, Agent, Data, Hosting (new); architecture diagram |
| 3.2 PlanetScale | 3.2 | Kept; EU prices and the eve connection note added |
| 3.3 Six seams | 3.3 | Kept; seams 3–6 updated for the proxy, oRPC, Gmail scopes and Microsoft admin consent |
| 3.4 Email architecture | 3.4 | Kept; channel diagram; 2026 provider details and SES plan change |
| — | 3.5, 3.6 | **New from the revisions**: deployment portability, sync engine decision record (numbered 3.7 and 3.8 in the revisions doc) |
| 4–8 | 4–8 | Kept; facts refreshed and marked [Updated]; positioning map; new guardrails; proposed module additions |
| 9. Business engine | 9 | Kept; Internal-app note, Stripe fees; expanded in Section 15 |
| 10. Roadmap | 10 | Phase 0 exit criteria **revised**; footprint criterion proposed; dependency diagram |
| 11. Open questions | 11 | Seven rows from the revisions; new rows from this research |
| Appendix: sources | Appendix A | Kept, plus the revisions' and new sources |
| — | 12–21 | **New**: opportunities, engineering design, infrastructure, pricing and unit economics, compliance, buyer Q&A, build plan, risks, metrics, full competitive map |

**October 29 corrections:**

| Area | October 28 version | October 29 |
| --- | --- | --- |
| Deployment | Docker Compose canonical; must run with no vendor accounts; Vercel optional | Vercel + managed services for both editions; self-host = the customer's own accounts |
| Routing | Caddy/Traefik reverse proxy | None; Vercel serves the app and eve on one domain |
| eve | Postgres Workflow world off Vercel; pinned betas; Docker sandboxes | Vercel World |
| Jobs | Self-hosted Trigger.dev v4 (7 vCPU / 14 GB); a proposed Postgres jobs adapter | Trigger.dev Cloud on whoever's account |
| Sync | Self-run zero-cache on Fly in the cost baseline | Cloud Zero, Hobby then Professional |
| Hosting options | Fly.io, Railway, Render, Hetzner, Scaleway, OVH | Removed |
| Pricing | Starter $49 / Team $149 / Agency $399; prepaid wallet for pass-through | One $50 plan; a flat fee per 1,000 units of each meter; flat-fee modules; 75%+ margin on every line; spend caps |
| Mailbox auth | Own OAuth app; CASA in Phase 1 | Composio managed auth at launch (no CASA); own OAuth with CASA from about 20 paying accounts (15.9) |
| Cost baseline | $367.90/month | $614/month ($344 on Cloud Zero Hobby) |
| ICP | Included EU self-hosters | Technical teams that want to own the code; on-premises out of scope |

**Facts that changed since the brief:**

| Fact | Brief | Now |
| --- | --- | --- |
| Twenty GitHub stars | ~52–55K | ~58.5K |
| PlanetScale prices | Quoted for us-east-1 | eu-central-1 is higher: PS-10 HA $41 |
| Amazon SES | À la carte pricing | Bundled plans since July 21, 2026; new accounts default to Essentials ($0.16 per 1,000) |
| Microsoft 365 consent | — | `Mail.Read` now needs admin consent |
| Unify pricing | Growth at $700/mo annual (one review) | Self-serve since June 2026: Base $20, Pro $60 per seat |

**New this edition:**

- Cloud Zero list prices: $30 / $300 / $1,000+.
- Lightfield pricing: Free / $36 / $99.
- New AI-native entrants: Monaco and Rox.
- Clarify acquired Seam AI (third-party report).
- The Lusha and KASPR fines.
- CNIL's October 2026 guidance on guessed addresses.
- EU AI Act Art. 50 in force.

**October 31 additions:**

| Area | Before | October 31 |
| --- | --- | --- |
| Main object | Sequences and lists; no top-level campaign object | Plays (13.12). The home screen shows plays, unibox and deals; other modules stay hidden until switched on |
| Message testing | Not designed | Up to two angle variants per play, judged on positive replies after a minimum sample |
| Finding people | Brief search on demand; scheduled searches mentioned | A daily find loop per play, with explicit exclusion rules and a quota tied to sending capacity |
| Signals | Visitor signals in Phase 2 only | Hiring and funding signals in Phase 1, on the customer's keys, vetted per 13.7 |
| Attachments | A generic Phase 2 epic | Deal documents with eve extraction, e-signature and Stripe integrations, and a storage meter (13.13) |
| Agencies | Client workspaces and roll-up billing | Plus a read-only client results portal (13.14). Project-progress portals rejected |
| Competitors | Origami absent | Origami added (4.3, 5.5, 15.1, 21.6). Unlimited seats, usage pricing, at-cost data and an included sequencer reclassified as table stakes |
| Module decisions | The Section 8 table | Plus a three-question filter for every new module |
| Validation | ICP interviews | Plus customer zero: wepair.works runs its outbound on openlangen from Phase 1 exit (Section 10) |
| Competitive map | 226 rows | 229 rows: Origami, Documenso and DocuSign |

**November 1 changes:**

| Area | Before | November 1 |
| --- | --- | --- |
| First customers | Founder-led B2B teams, agencies and technical teams, with no plan | First 100: founder-led B2B teams (SaaS startups and services firms) and outbound agencies, with qualifying rules and design partners (7.2a). A 70/30 split is proposed, not decided |
| Recruiting | Avoided at launch | Still avoided. A staffing agency winning clients is a founder-led services firm; finding candidates is recruiting (7.2) |
| Finding people | Signals returned companies, with no step to find the right person | Role resolution by job title, the ICP interview and a play preview (13.7, 13.12, 13.15) |
| Onboarding | Website to draft plays | A seven-step first run with time targets, and three starter templates (13.15) |
| Content | Drafting and publishing in Phase 2 | Drafts in Phase 1, built last; publishing unchanged (13.18) |
| Agencies | Client workspaces and a portal in Phase 2 | Access model in Phase 0; agency home, caps, cloning, client roles, usage statements and white-label levels in Phase 2 (13.16). Rebilling undecided |
| Agent | Approval rate and edit distance only | Suggestions tracked to measured results, outbound suggestions run as tests (13.17), and a seventh pillar (7.1) |
| Self-hosting | A 30-minute target | `setup` through vendor APIs, `doctor`, `upgrade`, a staged install and mailbox reconnects (14.9) |
| Why openlangen | Spread across the pillars | A plain-language answer at the start of Section 1 |
| Origami | An October 31 snapshot; MCP unchecked | Updated with its changes to October 28: MCP, own AI keys, post drafting, automatic replies, LinkedIn-based audiences, price history; a plan to win (5.5) |
| ICP reach | Not designed | A page showing reach across the ICP over email and LinkedIn, with Kyla's suggestions (13.19) |
