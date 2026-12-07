# Custom objects in openlangen: MVP necessity, market reality, and Zero architecture

Checked 2026-12-05. Evaluates whether user-created custom objects are a core need or a differentiator for `openlangen`'s MVP—or whether shipping fixed, opinionated standard objects (`Person`, `Company`, `Deal`) plus custom fields, views/lists, and label overrides is the better product and technical strategy on Rocicorp Zero.

**Source discipline.** Primary sources only: repository specs, code, ADRs, and research notes; official vendor documentation, pricing pages, changelogs, engineering blogs, and GitHub repositories. Secondary blogs and aggregators are excluded. Unverified details are marked **Unverified:**; analytical synthesis is marked `[INFERENCE]`.

---

## Executive verdict

1. **Are user-created custom objects a core need for MVP? No.** Across the CRM market, custom objects are consistently packaged as an **upmarket expansion feature**, not an entry-tier table stake:
   - **HubSpot** restricts Custom Objects strictly to **Enterprise** ($150/seat/mo on Sales Hub) ([HubSpot Knowledge Base](https://knowledge.hubspot.com/object-settings/use-custom-objects)).
   - **Close** (an outbound-first SMB CRM) restricts Custom Objects to its top **Scale** tier ($139/user/mo annual) ([Close Pricing](https://www.close.com/pricing), [Close Help Center](https://help.close.com/docs/custom-objects)).
   - **Attio**—the benchmark for modern flexible CRMs—launched publicly in **March 2023** and did **not** ship Custom Objects until **June 2024** (15 months post-GA), and still caps Free/Plus at 3/5 total objects while unlocking 12 objects on **Pro** ($79–$100/user/mo) ([Attio Blog](https://attio.com/blog/introducing-attio-objects), [Attio Pricing](https://attio.com/pricing)).
   - **Pipedrive** has **zero native custom objects** to this day and powers a massive SMB sales base using fixed entities + 16 custom field types + pipelines ([Pipedrive Support](https://support.pipedrive.com/en/article/custom-fields)).
   - **Folk** gates Custom Objects & Deals to **Premium** ($48/user/mo annual) and scopes them inside Groups ([Folk Pricing](https://www.folk.app/pricing), [Folk Help](https://help.folk.app/en/articles/9552463-custom-objects)).
2. **Are custom objects a differentiator for openlangen? No—for an outbound-first CRM, they are a distraction from the real wedge.** `[INFERENCE]` Attio, Twenty, and Clarify already own the "build your own schema" narrative. Even in Attio, custom objects get **no native email sync and no automatic enrichment** ([Attio Help Center](https://attio.com/help/reference/objects-lists-records/objects/custom-objects)). Meanwhile, `openlangen`'s actual wedge is **<100 ms local-first outbound CRM (`Plays + Unibox + Deals`) at $69/mo flat + $1 pass-through credits + AGPL-3.0** ([product-validation-linear-vs-jira.md](product-validation-linear-vs-jira.md)). Spending MVP engineering weeks on generic custom-object DDL, dynamic relations, arbitrary layouts, and generic importers delays `wepair` going live (MVP 3) without improving reply rates or meetings booked.
3. **Custom fields + views/pipelines + label overrides ARE a core need—and they already cover openlangen's own planned "customization" demo.** Notice that `Beta 7`'s flagship *"make this fit us"* demo in [plan.md](../plan.md) (*"a dev agency: Deals become Projects, with Discovery → Proposal → Negotiation → Signed, Budget and Start date fields, and a 'Proposals due this week' view"*) requires **zero custom objects**—only a label override (`label_override`, already built in POC), custom fields on `Deal`, custom pipeline stages, and a saved filtered view.
4. **Do NOT add `Candidate` as a built-in MVP object.** `[INFERENCE]` The question floated `candidate` alongside `person`, `company`, and `deal`. However, [plan.md](../plan.md) explicitly rules: *"Recruiting is out of scope. Customer zero: wepair... uses openlangen to win clients, not to source candidates."* Start MVP with **only the three standard objects (`Person`, `Company`, `Deal`)** plus **Lists/Views** and **Custom Fields**; add optional toggled built-in objects (HubSpot Object Library / UX contract Rule #5 style) only when real paying teams demand a specific domain object.
5. **Architectural verdict on Rocicorp Zero:** Keep `person`, `company`, and `deal` as **first-class typed Postgres tables** synced statically through Zero (`apps/web/src/zero/schema.ts`), attach user-defined **custom fields** via synced metadata + `custom_values jsonb` (upgrading `@rocicorp/zero` from `1.11.4` to `1.12.x` to unlock native ZQL `json()` path filtering), and **never** adopt Twenty-style per-tenant dynamic Postgres DDL. If user-created custom objects are ever added post-MVP, they slot cleanly alongside core tables as static generic tables (`object_definition`, `field_definition`, `custom_record`, `record_link`) without rewriting `person`, `company`, or `deal`.

---

## 1. Decomposing "customization": it is not binary

Asking "custom objects: yes or no?" conflates four distinct layers of CRM customization that have very different user urgency and engineering cost:

| Layer | What it includes | Who expects it on Day 1? | Engineering cost on Zero | Verdict for openlangen MVP |
|---|---|---|---|---|
| **1. Custom fields + Label overrides** | User-defined attributes on `Person`, `Company`, `Deal` (text, number/currency, date, select, multi-select, boolean, URL) + renaming modules (`Deals` → `Projects`) | **Almost everyone.** Every B2B team and agency tracks 5–15 bespoke fields (ICP tier, LinkedIn URL, funding stage, retainer value, start date) | **Low.** Already started (`label_override` in [app.ts](../../packages/db/src/schema/app.ts)); add `field_definition` table + `custom_values jsonb` column | **Ship in MVP 1 (Core need)** `[INFERENCE]` |
| **2. Views, saved filters, pipelines & Lists** | Multiple Deal pipelines/stages, table & Kanban views, saved filters/sorts, and lightweight **Lists** (curated subsets of People/Companies with list-local status/notes, like Attio Lists) | **High.** Solves "Target Accounts", "Partner List", "Proposals due this week", "Client A prospects" without inventing new database tables | **Low–Medium.** Fits [ADR 0003](../adr/0003-customization-is-synced-rows-changed-by-typed-actions.md) directly: synced customization rows with typed mutators & undo | **Ship in MVP 1 (Core need)** `[INFERENCE]` |
| **3. Curated optional built-in objects (Modules)** | First-party typed tables hidden by default and toggled on per workspace (e.g., `Project`, `Subscription`, `Client`), like HubSpot's Object Library or Attio's `Workspaces`/`Users` | **Low at MVP; medium in Beta/Post-MVP** for specific verticals. Aligns natively with UX Contract Rule #5 ([AGENTS.md](../../AGENTS.md)) | **Low per object** (normal Drizzle migration + Zero table), but **adds UI/maintenance surface** if added speculatively | **Defer until design partners pull for one; do NOT build `Candidate`** `[INFERENCE]` |
| **4. User-defined Custom Objects + custom M:N relations** | Arbitrary user-created tables, custom record pages, arbitrary bi-directional record links, generic API/MCP/importer/Kyla support for unknown schemas | **Enterprise / RevOps / multi-motion teams** (typically 20–500+ employees) and non-standard verticals (real estate, marketplaces, fleets) | **Very high.** Touches storage, ZQL querying/sorting/grouping, Cmd+K search, CSV import, REST/OpenAPI, MCP, Kyla tools, RBAC, and undo | **Cut from MVP 1; defer to Post-MVP / Post-Launch** `[INFERENCE]` |

> **Key insight `[INFERENCE]`:** Layers 1 + 2 satisfy ~85–90% of what founder-led B2B teams (1–20 people) and outbound agencies actually mean when they say "I need the CRM to fit my workflow"—while preserving Zero's <100 ms UX and avoiding schema-admin busywork.

---

## 2. Market reality: How modern CRMs actually package Custom Objects

Primary-source review of 9 direct and adjacent competitors shows a clear split between **data-platform/enterprise CRMs** (where custom objects are an upmarket monetization gate or core architectural thesis) and **workflow/speed-first SMB & outbound CRMs** (which win without custom objects at entry tiers, or without them altogether).

### Primary-source comparison matrix

| Product | Target & Motion | Ships user-created Custom Objects? | Plan / Gate for Custom Objects | How entry/SMB tiers customize without them | Primary Sources |
|---|---|---|---|---|---|
| **HubSpot** | Broad SMB → Enterprise CRM suite | **Yes** | **Enterprise only** (any qualifying Enterprise hub; Sales Hub Enterprise is **$150/seat/mo**; excluded from Free, Starter, Pro) | Custom properties on standard objects (Free+); multiple custom pipelines (Starter+); **Object Library** predefined activatable objects (*Appointments, Courses, Listings, Services*) | [Custom objects KB](https://knowledge.hubspot.com/object-settings/use-custom-objects), [Sales pricing](https://www.hubspot.com/pricing/sales), [Custom properties KB](https://knowledge.hubspot.com/properties/create-and-edit-properties), [Activate objects KB](https://knowledge.hubspot.com/object-settings/activate-or-deactivate-objects) |
| **Attio** | Modern GTM / PLG CRM | **Yes** (shipped **June 2024**, 15 months after March 2023 GA) | Total object caps: Free **3**, Plus **$35–$40/seat** **5** (= 5 standard objects), **Pro ($79–$100/seat) 12** (unlocks custom objects), Ultra/Ent **Unlimited** | 5 Standard Objects (*People, Companies, Deals, Workspaces, Users*) + **Lists** (process-specific collections with list-local attributes & views) + custom attributes | [Attio Pricing](https://attio.com/pricing), [Introducing Attio Objects](https://attio.com/blog/introducing-attio-objects), [Custom objects help](https://attio.com/help/reference/objects-lists-records/objects/custom-objects), [Lists vs Objects](https://attio.com/help/reference/objects-lists-records/lists/lists-overview) |
| **Pipedrive** | SMB B2B sales CRM | **No** (none natively) | N/A — does not exist on any plan | Fixed entities (*Leads, Deals, Persons, Organizations, Products, Activities, Projects*) + **16 custom field types** (incl. formulas & entity links) + custom pipelines | [Pipedrive Custom Fields](https://support.pipedrive.com/en/article/custom-fields) |
| **Close** | Outbound-first SMB/mid-market sales CRM | **Yes** | **Scale plan only** (**$139/user/mo** annual / $149 monthly; excluded from Solo $9, Essentials $35, Growth $99) | Standard *Leads, Contacts, Opportunities* + Custom Fields + **Custom Activities** (Growth $99+: 5 types; Scale: 250) | [Close Pricing](https://www.close.com/pricing), [Custom Objects Help](https://help.close.com/docs/custom-objects), [Custom Activities Help](https://help.close.com/docs/custom-activities) |
| **Folk** | Lightweight collaborative CRM | **Yes** (group-scoped, bundled with Deals) | **Premium ($48/user/mo annual)** and Enterprise ($80+); excluded from Standard ($24/user/mo) | *People & Companies* organized into **Groups**, where each Group carries its own group-specific Custom Fields + table/Kanban views | [Folk Pricing](https://www.folk.app/pricing), [Folk Custom Objects](https://help.folk.app/en/articles/9552463-custom-objects), [Folk Groups & Fields](https://help.folk.app/en/articles/6270987-manage-custom-fields) |
| **Clarify** | AI-native CRM (unlimited seats) | **Yes** (manual or natural-language via "Rep" AI) | Free: 3 objects; **Starter ($40/mo): up to 2 custom objects**; Growth ($1,000+/mo): 10; Enterprise: Unlimited | Standard objects + AI-enriched fields + formula fields + AI-generated custom objects (tightly capped at 2 on Starter) | [Clarify Pricing](https://www.clarify.ai/pricing), [Clarify Custom Objects](https://www.clarify.ai/docs) |
| **Day.ai** | AI-native CRM / context graph | **No (intentionally rejects rigid custom object setup)** | N/A | AI-maintained **context graph** linking people, companies, deals, and unstructured interactions (emails, transcripts) without manual schema maintenance | [Day.ai](https://day.ai/), [Materialize × Day.ai case study](https://materialize.com/) |
| **Twenty** | Open-source CRM (AGPL-3.0) | **Yes (core product pillar)** | Included on all plans (self-hosted & Cloud) | First-class runtime Metadata API + per-workspace Postgres schemas (`workspace_<id>`) + `twenty-sdk` | [Twenty Docs](https://docs.twenty.com/), [twentyhq/twenty](https://github.com/twentyhq/twenty) |
| **Linear** *(UX benchmark)* | Issue tracking / product dev | **No** (also rejects workspace custom fields) | N/A | Opinionated schema (*Issues, Projects, Cycles, Initiatives, Customer Requests*) + Labels/Label Groups + Form Templates + Views | [Linear Method](https://linear.app/method), [Linear Docs](https://linear.app/docs) |

### Three market patterns that directly answer the question

1. **Even "flexible CRM" winners didn't need custom objects for MVP.**
   Attio is the clearest counterexample to the belief that "every new CRM must ship custom objects on Day 1." Attio launched publicly with its Series A in **March 2023** ([Attio Blog](https://attio.com/blog/introducing-attio-objects)) and gained its "Linear of CRM" reputation using **People, Companies, and Lists**—not shipping Custom Objects (or even its native `Deals`, `Workspaces`, and `Users` objects) until **June 2024**, 15 months later. Meanwhile, **Close** (the closest historical incumbent to an outbound-first sales CRM) gates custom objects at **$139/user/mo**, and **HubSpot** gates them at **$150/user/mo Enterprise**—confirming that SMB buyers rarely require custom objects at adoption time, and treat them as an upmarket scaling feature.

2. **Two opposing 2026 AI-CRM philosophies are emerging—and neither demands heavy custom-object admin in MVP.**
   - **Clarify** lets its AI ("Rep") generate custom objects from plain English—making schema creation look effortless in demos—yet even Clarify's **$40/mo Starter** plan caps workspaces at **2 custom objects** ([Clarify Pricing](https://www.clarify.ai/pricing)).
   - **Day.ai** goes the opposite way, arguing that forcing teams to design and maintain custom database tables is the legacy CRM disease AI should eliminate ([Day.ai](https://day.ai/)).
   - **HubSpot** validated the middle ground with its **Object Library**—predefined optional standard objects (*Appointments, Courses, Listings, Services*) that Super Admins toggle on with one click ([HubSpot KB](https://knowledge.hubspot.com/object-settings/activate-or-deactivate-objects)). That maps 1:1 to `openlangen`'s existing UX Contract Rule #5 (*"Modules: A new workspace shows only Plays, Unibox and Deals. Other modules stay hidden until someone switches them on"*, [AGENTS.md](../../AGENTS.md)).

3. **Custom objects don't participate in the core outbound loop.**
   Attio's own documentation highlights the exact functional boundary: **People** and **Companies** get automatic enrichment and native email/calendar sync, whereas **Custom Objects** have **no native email sync and no automatic enrichment** ([Attio Help Center](https://attio.com/help/reference/objects-lists-records/objects/custom-objects)). For `openlangen`, every critical MVP workflow—finding prospects, verifying email addresses, sending cold sequences, matching replies in Unibox, detecting Google Calendar meetings, and calculating cost per positive reply / meeting—runs exclusively on **Person**, **Company**, and **Deal** ([plan.md](../plan.md)).

---

## 3. Technical reality: Custom objects on Rocicorp Zero (vs. Twenty)

### What openlangen runs today
Direct inspection of the repository shows:
- `openlangen` pins `@rocicorp/zero@1.11.4` ([package.json](../../package.json#L22)).
- `apps/web/src/zero/schema.ts` defines a **static, hand-written TypeScript Zero schema** (`createSchema`) mirroring 6 tables (`organization`, `member`, `pipeline`, `stage`, `deal`, `labelOverride`) published via Postgres logical replication (`zero_app` publication).
- Queries in `apps/web/src/zero/queries.ts` rely on typed ZQL builders (`zql.pipeline`, `zql.deal`), workspace-membership `whereExists` checks evaluated inside Zero's Incremental View Maintenance (IVM), and indexed `orderBy("position", "asc")` sorting using `COLLATE "C"` lexicographic keys ([ADR 0012](../adr/0012-ordered-rows-use-lexicographic-position-keys.md)).
- Every write goes through one typed `packages/core` path behind `can()` (shared by UI mutators, Kyla, MCP, REST API, Hatchet jobs, and plugins) ([plan.md](../plan.md)).

### Zero's concrete technical constraints (primary sources)

1. **Static schema + static publication:**
   Zero expects tables and columns to be declared statically in TypeScript (`createSchema`, [Zero Schema docs](https://zero.rocicorp.dev/docs/schema)). While Zero supports syncing tables from named Postgres schemas via `.from('analytics.event')` ([Zero Postgres Support](https://zero.rocicorp.dev/docs/postgres-support)), client schemas must be a compile-time subset of the server schema, and `ZERO_APP_PUBLICATIONS` replicates an explicit `FOR TABLE ...` list on PlanetScale (where `postgres` is `NOSUPERUSER`, [zero.md](zero.md#L121-L125)). Changing the set of publications forces a full replica reset; DDL changes without event triggers reset the entire replica ([zero.md](zero.md#L121-L135)).

2. **JSON / JSONB querying in Zero 1.11 vs. Zero 1.12:**
   - In `openlangen`'s currently pinned **Zero 1.11.4**, ZQL has **no JSON path filtering** ([zero.md](zero.md#L114)).
   - In **Zero 1.12**, Rocicorp shipped **JSON path filtering** via `cmp(json('col', 'path'), op, value)` executing consistently across the browser client, SQLite replica, and Postgres ([Zero 1.12 Release Notes](https://zero.rocicorp.dev/docs/release-notes/1.12), [Zero Reading Data](https://zero.rocicorp.dev/docs/reading-data)).
   - **Documented limitations in Zero 1.12** ([Zero Reading Data](https://zero.rocicorp.dev/docs/reading-data)):
     - `json()` is only valid as the first argument to `cmp()` and only compares scalar values (strings, numbers, booleans, `IS NULL` / `IS NOT NULL`); you cannot compare whole objects or arrays.
     - Neither `groupBy()` nor `distinct()` can group by a JSON column.
     - `orderBy()` operates on top-level declared columns (backed by SQLite/Postgres indexes copied from published columns, [zero.md](zero.md#L124)), not arbitrary JSON paths.
     - `orderBy()` and `limit()` are **not supported inside many-to-many junction-table relationships** (throws a runtime error)—which directly constrains arbitrary custom object-to-object M:N relation queries in ZQL.

### Comparing the three architectural paths on Zero

| Dimension | Path A: Typed core tables (`person`, `company`, `deal`) + Custom Fields (`field_definition` + `custom_values jsonb`) | Path B: Generic EAV / JSONB `custom_record` table synced via Zero | Path C: Per-tenant dynamic Postgres DDL (`workspace_<id>` schemas, Twenty model) |
|---|---|---|---|
| **How it works** | `person`, `company`, `deal` remain normal Drizzle + Zero tables with SQL constraints, FKs, and indexes. Custom fields live in `field_definition` rows + `custom_values jsonb` on each core table (filtered via Zero 1.12 `json()`). | Fixed Zero tables: `object_definition`, `field_definition`, `custom_record (id, workspace_id, object_id, name, position, data jsonb)`, `record_link`. | Each workspace gets a Postgres schema (`workspace_<id>`) with `CREATE TABLE`/`ALTER TABLE` DDL executed via a workspace migration builder + runtime GraphQL/REST schema factory ([Twenty Docs](https://docs.twenty.com/), [twentyhq/twenty](https://github.com/twentyhq/twenty)). |
| **Compatibility with Zero** | **Native (10/10).** Full static typing, indexed `orderBy`/`groupBy`, fast IVM, clean publication, zero DDL surprises. Requires bumping Zero `1.11.4` → `1.12.x` for ZQL `json()` filtering. | **Compatible (7/10) — ONLY for secondary custom objects.** Works in static `createSchema`, but loses SQL FKs/checks/unique constraints, cannot `groupBy` or index-`orderBy` JSON paths in ZQL, and hits Zero's M:N `orderBy`/`limit` restriction on `record_link`. | **Incompatible (1/10).** Breaks Zero's static `createSchema`, explodes `ZERO_APP_PUBLICATIONS`, risks frequent DDL replica resets on PlanetScale, and creates massive multi-tenant migration overhead. |
| **Impact on <100 ms UX & outbound invariants** | **Optimal.** Email uniqueness, suppression checks, Calendar attendee matching, Unibox joins, deal currency/amount checks, and `COLLATE "C"` board ordering stay native SQL + indexed Zero columns. | **Degrades core outbound if used for `person`/`company`/`deal`.** Putting Deals or People into a generic JSONB bag breaks typed Drizzle queries, `deal_safe_amount`/`deal_currency_format` checks, and indexed deal rollups. | **Severe latency & ops risk.** Twenty itself does not run a local-first sync engine; building dynamic schema compilation + workspace migration engines absorbs months of core engineering. |
| **Surface area across API / MCP / Kyla / Importer** | **Compact & strongly typed.** Fixed oRPC schemas, deterministic MCP tools, clean CSV column mapper (standard columns + workspace custom fields). | **High.** Requires dynamic JSON Schema generation for REST/OpenAPI, dynamic Kyla tool schemas, generic record-page layout engine, dynamic CSV mapping, and custom relation UIs. | **Extreme.** Requires dual `/core` + `/metadata` APIs, runtime schema factory, DDL migration runner, and per-tenant schema lifecycle management. |
| **Verdict** | **Build this for MVP 1.** | **Keep in reserve ONLY as an additive Post-MVP extension alongside Path A** (never replace core tables with it). | **Hard reject.** Fundamentally conflicts with Zero's architecture. |

> **Why Twenty's architecture should not be copied here `[INFERENCE]`:** `openlangen` already adopted Twenty's **plugin package model** ([ADR 0006](../adr/0006-plugins-are-installable-packages-modeled-on-twenty.md)), not Twenty's **database architecture**. Twenty built per-workspace Postgres schemas + a runtime metadata/DDL engine because "build-your-own-CRM data model" *is* Twenty's primary differentiator, and Twenty uses standard request/response GraphQL instead of a local-first sync engine. On Zero, copying Twenty's dynamic DDL would fight the sync engine at every layer while solving a problem `openlangen`'s target ICP doesn't have at MVP.

---

## 4. Alignment with openlangen's existing plan & ADRs

Checking this recommendation against the repo's existing decisions reveals **two conflicts to resolve** and **three strong alignments**:

1. **Conflict 1 — `MVP 1 · Records` in [plan.md](../plan.md#L80):**
   `plan.md` currently puts *"custom objects and fields"* in MVP 1 with the demo: *"wepair's data imported; a custom object with five field types filtered live in two tabs; a deletion undone; Cmd+K finds any record."*
   - **Recommended revision `[INFERENCE]`:** Narrow `MVP 1 · Records` to **Standard Objects (`Person`, `Company`, `Deal`) + Custom Fields (5+ field types on standard objects) + Lists/Saved Views + Label Overrides**. Change the MVP 1 demo to: *"wepair's data imported; five custom field types added to People/Deals and filtered live in two tabs; a deletion undone; Cmd+K finds any record."* This trims significant speculative scope from MVP 1 and accelerates reaching **MVP 3 (`wepair` live)**—directly addressing the build-scope risk identified in [product-validation-linear-vs-jira.md](product-validation-linear-vs-jira.md#L197).
2. **Conflict 2 — `Candidate` object vs. explicit product scope:**
   `plan.md` explicitly states: *"Recruiting is out of scope. Customer zero: wepair... uses openlangen to win clients, not to source candidates"* ([plan.md](../plan.md#L14-L17)). Do **not** include `Candidate` as a built-in MVP object unless intentionally changing `openlangen`'s target ICP.
3. **Strong alignment — `Beta 7` *"make this fit us"* demo ([plan.md](../plan.md#L111)):**
   The planned demo reshapes a workspace for a dev agency: *"Deals become Projects, with Discovery → Proposal → Negotiation → Signed, Budget and Start date fields, and a 'Proposals due this week' view."* Every single piece of that demo is **Layer 1 (label override + custom fields on Deal) + Layer 2 (custom pipeline stages + saved filtered view)**—zero custom objects required.
4. **Strong alignment — [ADR 0003](../adr/0003-customization-is-synced-rows-changed-by-typed-actions.md) & [ADR 0006](../adr/0006-plugins-are-installable-packages-modeled-on-twenty.md):**
   - ADR 0003 already models UI customization (sidebar items, views, page blocks, record-page sections, label overrides) as ordinary Zero-synced rows changed by typed actions—no revision needed; `field_definition` and `saved_view` / `list` follow the exact same pattern.
   - ADR 0006 already limits plugin schema extensions to *"the fields it adds"* (custom fields, not custom object tables)—which matches Path A directly.
5. **Strong alignment — UX Contract Rule #5 ([AGENTS.md](../../AGENTS.md)):**
   *"Modules: A new workspace shows only Plays, Unibox and Deals. Other modules stay hidden until someone switches them on."* Keeping the initial workspace focused on `Plays`, `Unibox`, and `Deals` (with `People` and `Companies` as underlying/toggleable record views) and adding optional curated modules later only when pulled by customers fulfills the progressive-disclosure contract without turning onboarding into a database-design exercise.

---

## 5. Concrete recommendation: MVP vs. Post-MVP roadmap

### Ship in MVP 1 (Path A — high leverage, <100 ms on Zero)
1. **Three strongly typed core objects:** `person`, `company`, `deal` (plus existing `pipeline`, `stage`, `label_override`, `audit_row`).
2. **Custom fields on standard objects (Layer 1):**
   - A synced `field_definition` table (`id`, `workspace_id`, `object_key` in `'person' | 'company' | 'deal'`, `key`, `label`, `type`, `options jsonb`, `position`, `required`) managed via typed `packages/core` mutators with undo (ADR 0003).
   - A `custom_values jsonb` column (default `{}`) on `person`, `company`, and `deal`—giving instant optimistic updates and one-row writes on Zero.
   - **Upgrade `@rocicorp/zero` from `1.11.4` to `1.12.x`** so ZQL filters custom fields natively via `cmp(json('customValues', fieldKey), op, value)` across client, SQLite, and Postgres ([Zero 1.12](https://zero.rocicorp.dev/docs/release-notes/1.12)).
   - For sorting/grouping on custom fields in list/board views (where Zero 1.12 doesn't yet support `groupBy` or indexed `orderBy` on JSON paths): sort/group the synced workspace slice client-side for MVP scales (under the 100k fair-use record line, filtered views are typically hundreds to low thousands of rows); if profiling later shows a bottleneck on large custom-field sorts, add a selective typed `custom_field_index` table without changing the public API `[INFERENCE]`.
3. **Label overrides + Views + Lists (Layer 1 & 2):**
   - Keep `label_override` so Kyla or admins can rename `Deals` → `Projects` / `Clients` live.
   - Ship saved filtered views (table & board) and multiple pipelines on `Deal`.
   - Consider lightweight **Lists** (Attio's pre-custom-object superpower: `list` + `list_entry(list_id, record_kind, record_id, stage/custom_values)`) if design partners need workflow-specific pipelines on `People` or `Companies` (e.g., Target Accounts, Partners) without creating new objects `[INFERENCE]`.

### Do NOT build in MVP
- Arbitrary user-defined custom objects (`CREATE OBJECT` UI, dynamic object-to-object M:N relation builder, generic dynamic OpenAPI/MCP schema compilers).
- Speculative vertical objects (`Candidate`, `Invoice`, `Property`, `Ticket`, `Course`).
- Twenty-style per-workspace Postgres schemas or runtime DDL.

### Keep the door cleanly open for Post-MVP (zero architectural lock-in)
Design two small seams in MVP 1 so adding either **curated optional objects** (Layer 3) or **user-created custom objects** (Layer 4) later requires no migration of `person`, `company`, or `deal`:
1. **Use `object_key: text` (not a rigid Postgres enum)** on `field_definition`, `saved_view`, `label_override`, and `audit_row` (`record_id` already uses prefixed IDs like `per_`, `cmp_`, `del_`). Adding a new built-in object (e.g., `prj_`) or a generic `rec_` custom record later reuses the exact same metadata, views, labels, and audit plumbing.
2. **Treat future user-created custom objects as additive Path B tables (`object_definition` + `custom_record` + `record_link`)**—never force `person`, `company`, or `deal` into the generic table. That preserves Zero's sub-100 ms indexed performance on the hot outbound path forever while allowing Enterprise/Post-MVP workspaces to spin up secondary custom objects (like *Contracts*, *Subscriptions*, or *Assets*) linked to `Company`, `Person`, or `Deal`.

---

## Primary sources cited

- **Repository files:**
  - [docs/plan.md](../plan.md)
  - [AGENTS.md](../../AGENTS.md)
  - [GLOSSARY.md](../../GLOSSARY.md)
  - [package.json](../../package.json)
  - [packages/db/src/schema/app.ts](../../packages/db/src/schema/app.ts)
  - [apps/web/src/zero/schema.ts](../../apps/web/src/zero/schema.ts)
  - [apps/web/src/zero/queries.ts](../../apps/web/src/zero/queries.ts)
  - [docs/adr/0003-customization-is-synced-rows-changed-by-typed-actions.md](../adr/0003-customization-is-synced-rows-changed-by-typed-actions.md)
  - [docs/adr/0006-plugins-are-installable-packages-modeled-on-twenty.md](../adr/0006-plugins-are-installable-packages-modeled-on-twenty.md)
  - [docs/adr/0012-ordered-rows-use-lexicographic-position-keys.md](../adr/0012-ordered-rows-use-lexicographic-position-keys.md)
  - [docs/research/zero.md](zero.md)
  - [docs/research/product-validation-linear-vs-jira.md](product-validation-linear-vs-jira.md)
  - [docs/research/plugin-models-linear-attio.md](plugin-models-linear-attio.md)
- **External primary sources:**
  - **HubSpot:** [Use custom objects](https://knowledge.hubspot.com/object-settings/use-custom-objects), [Sales Hub pricing](https://www.hubspot.com/pricing/sales), [Create and edit properties](https://knowledge.hubspot.com/properties/create-and-edit-properties), [Activate or deactivate objects (Object Library)](https://knowledge.hubspot.com/object-settings/activate-or-deactivate-objects)
  - **Attio:** [Pricing](https://attio.com/pricing), [Introducing Attio Objects (June 2024)](https://attio.com/blog/introducing-attio-objects), [Custom objects help](https://attio.com/help/reference/objects-lists-records/objects/custom-objects), [Lists overview](https://attio.com/help/reference/objects-lists-records/lists/lists-overview)
  - **Pipedrive:** [Custom fields](https://support.pipedrive.com/en/article/custom-fields)
  - **Close:** [Pricing](https://www.close.com/pricing), [Custom objects](https://help.close.com/docs/custom-objects), [Custom activities](https://help.close.com/docs/custom-activities)
  - **Folk:** [Pricing](https://www.folk.app/pricing), [Custom objects](https://help.folk.app/en/articles/9552463-custom-objects), [Manage custom fields](https://help.folk.app/en/articles/6270987-manage-custom-fields)
  - **Clarify:** [Pricing](https://www.clarify.ai/pricing), [Docs](https://www.clarify.ai/docs)
  - **Day.ai:** [Day.ai](https://day.ai/)
  - **Twenty:** [Docs](https://docs.twenty.com/), [GitHub (`twentyhq/twenty`)](https://github.com/twentyhq/twenty)
  - **Linear:** [The Linear Method](https://linear.app/method), [Linear Docs](https://linear.app/docs)
  - **Rocicorp Zero:** [Zero 1.12 Release Notes](https://zero.rocicorp.dev/docs/release-notes/1.12), [Reading Data (ZQL)](https://zero.rocicorp.dev/docs/reading-data), [Schema](https://zero.rocicorp.dev/docs/schema), [Postgres Support](https://zero.rocicorp.dev/docs/postgres-support), [GitHub (`rocicorp/mono`)](https://github.com/rocicorp/mono)
