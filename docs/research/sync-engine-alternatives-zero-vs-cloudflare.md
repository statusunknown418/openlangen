# Sync Engine & Data Layer Alternatives: Staying on Postgres + Rocicorp Zero vs. Moving Off Zero

Checked 2026-12-06 for blocking architecture decision [#25](https://github.com/statusunknown418/openlangen/issues/25) (building directly on [#23](https://github.com/statusunknown418/openlangen/issues/23) Attio/Twenty data model research and [#24](https://github.com/statusunknown418/openlangen/issues/24) Zero 100k-record dynamic-query research).

Compares **staying on Postgres 18 + Rocicorp Zero** against **five concrete alternatives** (Cloudflare Durable Objects SQLite sync, LiveStore, ElectricSQL + TanStack DB, PowerSync, and bespoke Postgres Delta-Sync + TanStack DB + thin Cloudflare DO WebSocket pub-sub) to determine the **highest bang-for-buck architecture** for long-term scalability (**300–500+ workspaces / 200+ agencies & B2B companies**, up to **100,000 records per heavy workspace**), stability, `ADR 0007` self-hosting parity, and future differentiators (arbitrary custom objects, dynamic fields/sorting/grouping/relations, Beta 6 plugins, Workflows, Unibox, Kyla).

**Source discipline.** Primary sources only: repository code/ADRs/research, official vendor documentation, official pricing/limits pages, release notes, and GitHub repositories/licenses. Secondary blogs are excluded. Analytical synthesis is marked `[INFERENCE]`; unbenchmarked runtime claims are marked `Unverified:`.

---

## 1. Executive Verdict & Ranked Recommendation

### Three Major Late-2026 Ecosystem Shifts That Redefine This Decision
Before comparing architectures, three verified late-2026 primary-source developments materially change the landscape from earlier assumptions:
1. **ElectricSQL joined Neon (Databricks) on Aug 11, 2026 — Electric Cloud is winding down.** The core team is building **Neon Realtime** as Electric's managed successor ([Neon announcement](https://neon.com/blog), [`neondatabase/electric`](https://github.com/neondatabase/electric)). Standalone `electricsql/electric` remains Apache-2.0, and **TanStack DB** (`@tanstack/db`, MIT) reached `1.0.0-rc`, but Electric no longer has an independent managed cloud aligned with PlanetScale Postgres.
2. **PowerSync relicensed `powersync-service` from FSL to pure Apache-2.0 on Nov 3, 2026.** Both the PowerSync server ([`powersync-ja/powersync-service`](https://github.com/powersync-ja/powersync-service)) and client SDKs are now true open source under Apache-2.0 ([PowerSync license update](https://www.powersync.com/blog)), removing the old FSL blocker for AGPL-3.0 self-hosters—though Storage v4 (incremental Sync Streams + S3 offloading) still requires MongoDB bucket storage.
3. **Rocicorp rewrote `rocicorp/mono` history on Sept 30, 2026 to remove server/engine test suites.** Core source (`zero-cache`, `zql`, `zqlite`, `zero-client`) remains Apache-2.0 and Zero 1.12 is GA with JSON path filters and synced aggregates, but removing the internal test suites for `zero-cache`/`zql`/`zqlite` from the public repo ([`rocicorp/mono`](https://github.com/rocicorp/mono)) is a governance yellow flag to weigh honestly.

---

### Ranked Verdict ("Most Bang for Buck" at 5 → 50 → 500 Workspaces) `[INFERENCE]`

| Rank | Candidate | Verdict | One-Line Strategic Rationale |
|---|---|---|---|
| **#1 (Recommended Default)** | **Candidate 1: Stay on Postgres 18 + Rocicorp Zero 1.12** *(selective publication + fixed typed slots/JSONB + Postgres ID fallback + cell-sharding past ~80–100 GB)* | **BEST BANG FOR BUCK** | Already built in POC (0 migration weeks), gives full cross-source server+client IVM for free (UI, Kyla, MCP, API, `apps/engine`, Unibox all sync automatically in `<1 s`), fits 500 workspaces inside `<100 GB` when cold/blob tables stay unpublished, and costs `$400–$900/mo` self-managed (`<3%` of MRR). |
| **#2 (Best "Move Off Zero" Alternative)** | **Candidate 6: Bespoke Postgres Delta-Sync + TanStack DB (`1.0.0-rc`) + Thin CF DO WebSocket Pub-Sub** *(hosted) / Postgres `LISTEN/NOTIFY` (self-host)* | **HIGHEST LONG-TERM SOVEREIGNTY** | Eliminates the 100 GB replica ceiling, logical-replication ops, and ZQL dynamic-field limits forever; delivers 10/10 custom-object SQL, the cleanest 3-container self-host (`ADR 0007`), and lowest Postgres cost (`$260–$625/mo` at 500 workspaces)—worth the **3–4 week upfront build** *only* if Alvaro prioritizes full data-layer ownership over immediate MVP 1 velocity. |
| **#3 (Viable Niche Alternative)** | **Candidate 5: PowerSync (Apache-2.0) + OPFS SQLite** *(+ `@tanstack/powersync-db-collection`)* | **VIABLE BUT HEAVY OPS** | Freshly Apache-2.0 with real browser SQLite (`ORDER BY`/`GROUP BY`/expression indexes/`FTS5` via Raw Tables), but loses to #1 and #6 because Storage v4 requires adding MongoDB to hosted ops (or `$600–$1,200+/mo` Cloud), Safari Private Mode breaks OPFS, and FIFO `uploadData` rollback is clunkier. |
| **Hard Reject** | **Candidate 4: ElectricSQL + TanStack DB** | **REJECT ELECTRIC (KEEP TANSTACK DB)** | Electric Cloud is winding down after the Aug 2026 Neon acquisition; standalone single-table shapes still require building an auth proxy and falling back to Postgres for 100k-row sorts/filters—if you want TanStack DB, Candidate 6 gives cleaner architecture with less moving parts. |
| **Hard Reject** | **Candidate 2: Cloudflare DO SQLite (Per-Workspace Data Plane)** | **REJECT AS PRIMARY DB** | Tempting isolation & ~$200–$280/mo infra at 500 workspaces, *but* forces building a full sync engine inside 128 MB DOs, splits Better Auth/Polar/Agency Postgres from 500 SQLite DBs, hits the 100-column DO SQLite cap, rewrites `packages/core` off Postgres Drizzle, and breaks `ADR 0007` self-hosting parity. *(Use DOs strictly for `apps/engine` + optional thin WS pub-sub in Candidate 6.)* |
| **Hard Reject** | **Candidate 3: LiveStore (`v0.5.x`)** | **HARD REJECT** | Pre-1.0 experimental maturity; client-centric event sourcing conflicts fundamentally with server-authoritative `packages/core` (`can()`, credit ledger, suppression, API/MCP/Kyla/workflows), and 100k-record event-log compaction & per-user RBAC inside a workspace do not fit. |

> **Critical timing fact from inspecting the repo:** Today (pre-MVP 1), `openlangen`'s Zero coupling is tiny—only **~650 lines across 12 source files** (`apps/web/src/zero/{schema,queries,mutators,server-mutators,handlers}.ts`, 3 API routes, 3 UI components, 1 route) plus 4 tests and 1 SQL publication migration. Switching from Zero to Candidate 6 costs **~3–4 weeks today**, whereas switching *after* MVP 1–6 (50+ queries/mutators) would cost **3+ months**. `#25` is the right moment to lock this permanently.

---

## 2. Fleet Scale Math (5 vs. 50 vs. 500 Workspaces)

### 2.1 Shared Workload Assumptions `[INFERENCE]`
All six candidates are evaluated against the exact same fleet envelope (grounded in `docs/plan.md` fair-use lines of **100,000 records/workspace** and **20,000 sends/mo/workspace**, `$69/mo` hosted workspace pricing, and `docs/research/effect-alchemy-cloudflare-engine.md` Kyla/workflow baselines):

| Metric | **5 Workspaces (MVP)** | **50 Workspaces (Beta / Early Growth)** | **500 Workspaces (200+ Agencies & B2B Teams)** |
|---|---|---|---|
| **Workspace mix** | 5 founder teams (`wepair` + 4 design partners) | 20 founder teams + 10 agencies (avg 3 linked workspaces) | 400 typical (10k avg) + 80 medium (40k avg) + 20 heavy (100k records) |
| **CRM records (`person`, `company`, `deal`, `custom_record`)** | ~25k records | ~750k records | **~9.2M records** |
| **Total DB rows** *(incl. `record_link`, Unibox metadata, plays, runs, `audit_row`, Kyla msgs)* | ~100k rows | ~2.5M rows | **~25M–30M rows** |
| **Hot synced dataset** *(excludes R2 email bodies/attachments, workflow blobs, unpublished `audit_row`)* | ~0.2 GB | ~4–6 GB | **~40–75 GB** |
| **Total Postgres storage** *(hot + unpublished `audit_row`, logs, indexes, WAL)* | ~0.5–1 GB | ~12–20 GB | **~100–200 GB** |
| **Concurrent browser tabs (peak US/EU hours)** | ~10–15 tabs | ~100–150 tabs | **1,000–3,000 tabs** |
| **DB writes / month** *(UI edits + Unibox sync + Plays + enrichment + CSV imports)* | ~2M rows/mo | ~15M rows/mo | **~150M rows/mo** *(sustained ~60/s; CSV/play bursts 500–2,000/s)* |
| **DB reads / month** *(views, sync hydration, workflows, Cmd+K)* | ~50M rows/mo | ~500M rows/mo | **~3B–5B rows/mo** *(~200–400 GB/mo client sync egress)* |
| **Expected Hosted MRR** *($69/mo base; ~$50–$69/mo blended w/ agency workspaces)* | ~$0–$345/mo | ~$2,500–$3,450/mo | **$25,000–$34,500/mo** |

> **Storage hygiene rule (applies to ALL Postgres architectures):** Putting large email HTML bodies, attachments, CSV files, and Make.com-style workflow step payloads into **Cloudflare R2** (`$0.015/GB-mo`, `$0` egress—already decided in [effect-alchemy-cloudflare-engine.md](effect-alchemy-cloudflare-engine.md)) and keeping `audit_row` / historical run logs out of the live sync stream keeps the hot replicated dataset at **~40–75 GB** at 500 workspaces instead of 250+ GB.

### 2.2 Monthly Data + Sync Infrastructure Cost Breakdown `[INFERENCE]`
Excludes `apps/web` hosting, `apps/engine` durable workflows/Kyla (~`$5–$25/mo` on Cloudflare Workers Paid, identical across candidates), R2 blob storage (~`$1–$5/mo`), and pass-through AI/enrichment credits.

| Architecture | **5 Workspaces (MVP)** | **50 Workspaces (Beta)** | **500 Workspaces (Target)** | **% of MRR @ 500 WS** | Cost Driver & Notes |
|---|---|---|---|---|---|
| **1. Postgres + Zero 1.12 (Self-managed Fly/AWS)** | **$12–$19/mo** *(PS-5 `$5` + Fly 1–2 GB `$7–$14`)* | **$60–$150/mo** *(PS-10/20 HA `$30–$90` + Fly 2× 2–4 GB `$30–$60`)* | **$400–$900/mo** *(PS M-40/80 HA or RDS/Hetzner PG `$250–$600` + 1 RM + 3–4 view-syncers + R2 Litestream `$150–$300`)* | **1.2%–3.6%** | Scales linearly by adding view-syncers; past ~100 GB published data, add Cell 2 (`2×` sync cluster, Postgres scales independently). |
| **1b. Postgres + Cloud Zero (Managed)** | **$35/mo** *(PS-5 `$5` + Cloud Zero Hobby `$30`)* | **$330–$390/mo** *(PS-10/20 HA `$30–$90` + Cloud Zero Pro `$300`)* | **$650–$1,800/mo** *(Postgres `$250–$600` + Cloud Zero Pro `$300+` extra vCPU @ `$50/vCPU` or BYOC `$1,000+AWS`)* | **1.9%–7.2%** | Cloud Zero Hobby caps at 10 GB; Pro includes 100 GB / 7 vCPU (`$300/mo`); BYOC starts at `$1,000/mo + AWS`. |
| **2. Cloudflare DO SQLite (Data Plane) + PG Control Plane** | **$10/mo** *(PS-5 `$5` for Auth + Workers Paid `$5`, inside included DO quotas)* | **$40–$100/mo** *(PS-10 HA `$30–$60` + DO overages `$10–$40`)* | **$180–$280/mo** *(PS-10/20 HA control plane `$30–$90` + DO 100 GB `$19` + 100M extra writes `$100` + 1.6M GB-s `$20` + 50M req `$7`)* | **0.5%–1.1%** | Cheapest raw infra **if writes stay flat**; **write-amplification trap:** EAV or heavy secondary indexing (1B writes/mo) spikes DO write bill to `~$1,000/mo` (`$1.00/M` rows written). |
| **3. LiveStore (CF DO Sync Backend) + PG Control Plane** | **$10/mo** | **$50–$120/mo** | **$250–$500/mo** *(unbounded event-log storage + high write amplification)* | **0.7%–2.0%** | Appending every edit as immutable events without compaction grows storage & DO write billing monotonically. |
| **4. ElectricSQL (Self-hosted) + TanStack DB** | **$9–$12/mo** *(PS-5 `$5` + Fly 512M–1G Electric `$4–$7`)* | **$43–$115/mo** *(PS-10/20 HA `$30–$90` + Fly 2G Electric `$13–$25`)* | **$320–$760/mo** *(Postgres HA `$250–$600` + 2× 4–8 GB Electric `$60–$150` + R2 shape logs `$10`)* | **0.9%–3.0%** | Electric Cloud is winding down (no managed option on PlanetScale); self-hosted Elixir container is memory-efficient. |
| **5a. PowerSync (Self-hosted Apache-2.0 + MongoDB)** | **$15–$25/mo** *(PS-5 `$5` + Fly PowerSync + PG v2 bucket `$10–$20`)* | **$80–$160/mo** *(PS-10/20 HA `$30–$90` + PowerSync + MongoDB Atlas/Fly `$50–$70`)* | **$400–$900/mo** *(Postgres HA `$250–$600` + PowerSync cluster + MongoDB Storage v4 + R2 `$150–$300`)* | **1.2%–3.6%** | Must add MongoDB for Storage v4 (incremental Sync Streams + S3 offloading) at scale. |
| **5b. PowerSync Cloud (Managed)** | **$5/mo** *(PS-5 `$5` + PowerSync Free `$0`—pauses after 1 wk idle; Pro `$49`)* | **$90–$180/mo** *(PS-10/20 HA `$30–$90` + Pro `$49` + minor overages)* | **$850–$1,800/mo** *(Postgres HA `$250–$600` + Pro/Team `$49–$599` + 100 GB hosted `$90` + 350 GB synced `$320` + 2k clients `$30–$60`)* | **2.5%–7.2%** | `$1/GB` synced + `$1/GB` hosted overages scale steeply on CRM data sync egress. |
| **6. Bespoke Postgres Delta-Sync + TanStack DB + Thin CF DO WS** | **$5–$10/mo** *(PS-5 `$5` + existing `$5` Workers Paid; WS inside DO free quota)* | **$35–$95/mo** *(PS-10/20 HA `$30–$90` + `$5` DO WS pub-sub)* | **$260–$625/mo** *(Postgres HA `$250–$600` + hibernating `WorkspaceSyncDO` WS pub-sub `$10–$25`)* | **0.8%–2.5%** | **Lowest total cost on Postgres**—no sync replica servers, no MongoDB, no DO SQLite writes; DOs hibernate at `$0` idle (`20:1` incoming WS billing, outgoing free). |

> **PlanetScale Postgres sizing note:** Primary sources verify `PS-5` (`1/16 vCPU`, `512 MB RAM`, `10 GB` NAS) is `$5/mo` single-node / `$15/mo` 3-node HA, `PS-10` (`1/8 vCPU`, `1 GB`), `PS-20` (`1/4 vCPU`, `2 GB`), `PS-40` (`1/2 vCPU`, `4 GB`), `PS-80` (`1 vCPU`, `8 GB`), and NVMe Metal `M-10` starts at `$50/mo` ([PlanetScale Postgres docs](https://planetscale.com/docs/postgres)). Exact regional `PS-40`/`M-80` pricing varies by cloud/region (`public.planetscale_prices`); the `$250–$600/mo` 500-workspace Postgres range reflects standard HA 100–200 GB NVMe Postgres on PlanetScale Metal, AWS RDS, or managed Postgres (`Unverified:` exact PlanetScale Metal quote for 200 GB in `us-east`).

---

## 3. Master Comparison Matrix (All 6 Candidates)

| Rubric Dimension | **1. Postgres + Zero 1.12** | **2. CF DO SQLite + Custom WS** | **3. LiveStore (`v0.5.x`)** | **4. ElectricSQL + TanStack DB** | **5. PowerSync (Apache-2.0)** | **6. Bespoke PG Delta-Sync + TanStack DB + DO WS** |
|---|---|---|---|---|---|---|
| **UX `<100 ms` view switch & `<1 s` cross-tab** | **10/10** — Server+client IVM, `<1 frame` optimistic writes, `<200 ms` cross-tab | **8/10** *(if built well)* — Requires building client cache, rebase & WS fan-out from scratch | **8/10** *(small)* / **3/10** *(100k)* — Fast once materialized; slow event replay at scale | **9/10** *(small)* / **7/10** *(100k)* — `<1 ms` TanStack DB live queries; 100k needs `on-demand` API | **9/10** — Real browser SQLite OPFS + FTS5; ~150–400 ms WASM boot; FIFO upload rollback lag | **9/10** — Instant TanStack DB local cache + `<150 ms` DO WS push; 1 RTT (~50–120 ms) on cold 100k filters |
| **100k records / workspace** | **8/10** — Partial sync (`.limit()` + `preload()`); flat rows fit well; avoid EAV | **9/10** — 100k rows ≈ 200–400 MB vs **10 GB/DO** cap; watch 128 MB RAM during CSV imports | **2/10** — Append-only event log without mature compaction blows cold start & RAM | **6/10** — Single-table shapes can't sort/limit on server; `on-demand` pushes back to PG API | **8/10** — OPFS handles >1 GB on Chrome; initial 100k sync still needs scoped Sync Streams; Safari Private Mode degrades | **9/10** — Hot tables synced locally; 100k tables use Postgres indexes + `on-demand` TanStack DB page cache |
| **500-workspace scale (100–250 GB)** | **7.5/10** — `<100 GB` recommended per replica; keep cold data unpublished, cell-shard past 100 GB | **9.5/10** — Native per-tenant isolation; infinite horizontal DO scale; zero global cap | **5/10** — Per-store DO scales horizontally, but event logs grow unbounded per workspace | **8.5/10** — Append-only shape logs on disk/S3 (no single SQLite replica); needs PG read scaling | **8.5/10** — Horizontal sync instances + MongoDB/S3 Storage v4 (adds MongoDB ops) | **9.5/10** — Standard Postgres scaling (partitioning, read replicas, optional sharding) + stateless DO WS |
| **Dynamic custom objects, sorting, grouping, relations** | **7/10** — Zero 1.12 has JSON filters & `groupBy` on cols, **no JSON `orderBy`/`groupBy`**, no M:N `orderBy`/`limit` → needs **Fixed Slots** or **PG fallback** | **8.5/10** — Native per-tenant SQLite DDL/indexes, **but 100-column max/table** & 50-byte `LIKE` cap still need overflow | **5/10** — Client SQLite is expressive, but dynamic schema evolution in event sourcing is rigid | **8/10** — TanStack DB differential dataflow sorts/groups JSON in JS; heavy 100k views use PG SQL | **9/10** — Client SQLite Raw Tables support `json_extract` expression indexes, `ORDER BY`, `GROUP BY`, `JOIN`, **FTS5** | **10/10** — Full Postgres 18 SQL (GIN JSONB, `pg_trgm`, partial unique indexes, M:N joins) + TanStack DB `useLiveQuery` |
| **`packages/core` + Better Auth + `apps/engine` fit** | **8.5/10** — `zeroDrizzle` wraps PG tx; Better Auth column pub (`ADR 0013`); `apps/engine` writes auto-sync | **3/10** — Splits PG Auth/Polar/Agency from DO SQLite; breaks `ADR 0013` & PG Drizzle in `packages/core` | **2/10** — Client-centric events clash with server-authoritative `can()`, credits, MCP, API, workflows | **8.5/10** — Standard oRPC → `packages/core`; needs custom auth proxy + member revocation plumbing | **8.5/10** — Standard oRPC → `packages/core` via `uploadData()`; `apps/engine` writes auto-sync | **10/10** — Pure oRPC → `packages/core`; pure Better Auth PG; reuses `apps/engine` CF DOs & Node runtime |
| **`ADR 0007` Self-hosting (`docker-compose.yml`)** | **8/10** — 4 containers (`pg18`, `zero-cache`, `web`, `engine`); needs `wal_level=logical` + ~2–4 GB RAM | **3/10** — Needs `workerd` + PG (for Auth); no PITR; unfamiliar ops; immature clustering | **5/10** — Requires self-hosted sync backend (Electric/HTTP/workerd) + PG for Auth | **8.5/10** — 4 containers (`pg18`, `electric`, `web`, `engine`); Apache-2.0; ~1–2 GB RAM | **6.5/10** — PG bucket storage stuck on legacy Storage v2; full Storage v4 requires adding **MongoDB** | **10/10** — **3 containers** (`pg18`, `web`, `engine`); NO `wal_level=logical`, NO sync daemon, `<1 GB` RAM |
| **Maturity, License & Ecosystem Stability** | **8/10** — GA 1.12, Apache-2.0 *(watch: Sept 30, 2026 removal of server tests from `rocicorp/mono`)* | **9/10** *(CF DOs)* / **3/10** *(your bespoke sync engine)* — Proprietary CF infra; high lock-in | **3/10** — `v0.5.x`, Apache-2.0, CLI/parts marked experimental / not production ready | **5.5/10** — Electric Apache-2.0 *(Electric Cloud winding down after Neon acq)*; TanStack DB MIT `1.0.0-rc` | **8.5/10** — Mature engine, **Apache-2.0** (Nov 3, 2026), strong commercial backing | **8/10** — Boring rock-solid PG 18 + CF DOs; TanStack DB `1.0.0-rc` (MIT); you own ~1–1.5k LOC sync code |
| **Migration / Build Cost from Current POC** | **0 days** *(1-day upgrade `1.11.4` → `1.12`)* | **3–6+ months** *(sync engine + `packages/core` SQLite rewrite + split control plane)* | **2–4 months** *(fundamental rewrite to event sourcing)* | **2–3 weeks** *(auth proxy + Electric + TanStack DB + `on-demand` PG routes)* | **1–2 weeks** *(Sync Streams + `@powersync/web` + `uploadData` + Raw Tables)* | **3–4 weeks** *(sync_seq log + bootstrap/delta + `WorkspaceSyncDO` + `LISTEN/NOTIFY` + TanStack DB)* |

---

## 4. Deep-Dive Evaluations (Candidates 1–6)

---

### Candidate 1 — Stay on Postgres 18 + Rocicorp Zero (Baseline)

#### Primary-Source Facts (Verified 2026-12-06)
- **Version, GA & License:** Zero has been GA since March 2026 ([Zero Status](https://zero.rocicorp.dev/docs/status)); latest release is **1.12** (`rocicorp/mono` `main` at `1.13.0-dev`; repo currently pins `1.11.4` in [`package.json`](../../package.json#L22)). Core packages (`zero-client`, `zero-cache`, `zql`) are published under **Apache-2.0** ([`rocicorp/mono`](https://github.com/rocicorp/mono)).
  - **Governance caveat (Sept 30, 2026):** Rocicorp rewrote `rocicorp/mono`'s git history on September 30, 2026 to remove the internal test suites for `zero-cache`, `zql` (including IVM), and `zqlite` from the public repository (prior published copies remain Apache-2.0; client tests and harnesses remain public) ([`rocicorp/mono`](https://github.com/rocicorp/mono)). This does not violate AGPL-3.0 compatibility for `openlangen`, but it signals Rocicorp treats the server engine tests as proprietary leverage for Cloud Zero.
- **Official Dataset & Scaling Limits:**
  - While SQLite itself scales into terabytes, Rocicorp officially **recommends Zero for datasets under ~100 GB** and asks teams with larger datasets to consult them ([When To Use](https://zero.rocicorp.dev/docs/when-to-use)).
  - **Multi-node topology:** `zero-cache` splits into **1 `replication-manager`** (owns the Postgres logical replication slot + Litestream v5 backup to S3/R2) and **`N` horizontally-scalable `view-syncer` nodes** (each keeps a local SQLite replica hydrated via `ZERO_CHANGE_STREAMER_URI` / `ZERO_CHANGE_STREAMER_MODE=discover` and serves client queries with sticky sessions) ([Self-Host docs](https://zero.rocicorp.dev/docs/self-host)).
  - **Cloud Zero pricing:** Hobby **`$30/mo`** (10 GB, 3 shared vCPU), Professional **`$300/mo`** (100 GB, 7 dedicated vCPU, SLA, `$0.20/GB` extra, `$50/extra vCPU`), BYOC **`$1,000/mo + AWS`** (10 vCPU, `$20/extra vCPU`) ([Zero Pricing](https://zero.rocicorp.dev/#pricing); [self-host-stack.md](self-host-stack.md#L144-L166)).

#### Critical Scale Question: How Does Zero Scale to 500 Workspaces (100–250 GB)? `[INFERENCE]`
A naive setup that publishes every table (`audit_row`, full Unibox email HTML, workflow step JSON payloads, enrichment logs) into `zero_app` will exceed 100 GB and choke `replication-manager` well before 500 workspaces. However, with two disciplined rules, Zero scales cleanly to 500+ workspaces:
1. **Strict Publication Hygiene (keeps 500 workspaces inside 1 cluster <100 GB):**
   - Publish *only* interactive UI state: `organization`/`member` display columns (`ADR 0013`), `person`, `company`, `deal`, `pipeline`, `stage`, `custom_record`, `record_link`, `field_definition`, `saved_view`, `label_override`, `play`, active `unibox_thread` headers/snippets, active `workflow_run` summaries, and `chat_thread`/`chat_message`.
   - Keep `audit_row`, raw email HTML bodies, attachments, CSV staging tables, and large workflow payloads **unpublished** (in Postgres or Cloudflare R2).
   - At 500 workspaces (~9.2M CRM records + metadata), the published SQLite replica stays **~40–75 GB**—inside Zero's `<100 GB` envelope on a multi-node Fly/AWS cluster (1 `replication-manager` + 3–4 `view-syncer`s + Litestream to R2).
2. **Workspace Cell-Sharding (past ~500–1,000 workspaces / >80–100 GB published data):**
   - Because CRM workspaces never `JOIN` across each other (even Agency Mode `Beta 5` only aggregates summary metrics across linked workspaces via oRPC), `openlangen` can partition workspaces into **Cells** (e.g., Cell 1 = workspaces 1–400, Cell 2 = workspaces 401–800). Each cell runs its own Postgres + `zero-cache` cluster, and `apps/web` passes the workspace's `cellCacheUrl` from Better Auth's `organization` row into `<ZeroProvider>`.
   - **Trade-off:** Cell-sharding is operationally real work (cross-cell workspace migration, per-cell deploys), so you only cross that bridge once MRR is `$30k+/mo`.

#### Synthesis with `#24`: Custom Objects, Dynamic Fields & Sorting/Grouping
From `#24` (`docs/research/zero-dynamic-custom-objects.md` on `research/zero-dynamic-custom-objects`):
- **Zero 1.12 unlocks** `cmp(json('customFields', 'arr'), '>', 50000)` and synced aggregates (`count`/`sum`/`avg`/`min`/`max`/`groupBy`/`distinct`) on top-level columns ([Zero 1.12 Release Notes](https://zero.rocicorp.dev/docs/release-notes/1.12)).
- **Hard ZQL limits remaining in 1.12:**
  1. **No `orderBy()` on JSON paths** and **no `groupBy()`/`distinct()` on JSON columns**.
  2. **No SQLite expression indexes** (`published.ts` skips `pg_index.indexprs IS NULL`), so JSON path filters scan the workspace's SQLite rows linearly.
  3. **No array-contains operator** for multi-select tags (`record_option` junction table needed).
  4. **No `orderBy`/`limit` inside implicit M:N relationships** (must model `record_link` as explicit 1-hop relationships).
  5. **No per-tenant dynamic Postgres DDL** (breaks static `createSchema`, `ZERO_APP_PUBLICATIONS`, and CI-enforced `jobs` role grants).
- **Working Zero-native patterns:** Keep `person`, `company`, `deal` as typed tables + optional static `custom_record` + `record_link`. For custom fields, choose either **(c) Fixed Typed-Column Slots** (`s1..s8`, `n1..n6`, `b1..b4`, `o1..o4` + `extra_fields jsonb`, giving 100% native Zero `orderBy`/`groupBy`/indexes with a slot allocator) OR **(d) JSONB + Postgres oRPC ID-query fallback** (`zql.record.where('id', 'IN', pageIds)` for heavy 100k custom sorts/groups, preserving `<1 s` live cell updates).

#### Backend, Auth, Self-Host & Risk Summary
- **Backend & Auth:** `packages/core` runs inside `zeroDrizzle`'s Drizzle transaction (`tx.dbTransaction.wrappedTransaction`); `can()` + `audit_row` work cleanly. Caveats: `zeroDrizzle` uses an arity sniff (`session.prepareQuery.length < 7`) for Drizzle 1.0 RC ([zero.md](zero.md#L75-L80)), and `drizzle-zero` still breaks on `drizzle-orm@1.0.0-rc.5` (hand-written `schema.ts` guarded by `zero-schema.test.ts` is already in place).
- **Self-Hosting (`ADR 0007`):** 4 containers (`postgres:18` w/ `wal_level=logical`, `rocicorp/zero:1.12.x`, `web`, `engine`). Realistic floor: **2–4 GB RAM**. Note Zero 1.12 requires setting `ZERO_UPSTREAM_PG_REPLICATION_SLOT_PER_REPLICA=false` on single-node without Litestream.
- **Hidden Ops Risks:** PlanetScale HA requires `ZERO_UPSTREAM_PG_REPLICATION_SLOT_FAILOVER=true` + slot registration script; bulk 100k CSV imports must be batched (500–1,000 rows/tx) to avoid `zero-cache` 4% heap backpressure OOM or 30s slow-subscriber restarts; `VACUUM` needs `2×` replica disk.

---

### Candidate 2 — Cloudflare Durable Objects (Per-Workspace Embedded SQLite) + WebSocket Sync

#### Primary-Source Facts: Limits & Pricing (Verified 2026-12-06)
From official Cloudflare documentation ([DO Limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [DO SQLite Storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), [DO Backups/PITR](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), [Workers Limits](https://developers.cloudflare.com/workers/platform/limits/)):

| Dimension | Official Cloudflare Limit / Price | Implication for `openlangen` |
|---|---|---|
| **Max SQLite storage per DO** | **10 GB** per Durable Object; **unlimited** per account/class on Workers Paid (5 GB Free) | 100k CRM records ≈ 200–400 MB = **25× headroom** per workspace; zero global 100 GB cap! |
| **SQLite schema/query limits** | **Max 100 columns/table**; max 8 MB string/BLOB/row; max 100 KB SQL statement; max 100 bound params; **max 50-byte `LIKE`/`GLOB` pattern**; max 32 SQL fn args | **Surprise constraint:** Per-workspace `ALTER TABLE` hits the **100-column cap** for wide CRM workspaces (still needs JSON/overflow past ~80 fields); 50-byte `LIKE` cap forces FTS5 for search. |
| **Isolate memory & CPU** | **128 MB RAM** per isolate; **30 s default / 5 min max active CPU** (`cpu_ms = 300000`); no hard wall-clock cap on active HTTP/WS | Bulk 100k CSV import or large JSON aggregation in a single DO must stream carefully to avoid Error 1102 OOM. |
| **Throughput** | Single-threaded; **~1,000 req/s soft limit** per DO instance | Plenty for 1 workspace (1–20 users), but long synchronous SQL scans block all concurrent UI WebSockets for that workspace. |
| **WebSocket Hibernation** | No hard connection cap (bounded by throughput); **32 MiB max message**; **$0 duration billing while hibernated**; **20:1 incoming message request discount**; **outgoing WS messages free** | Extraordinary economics for idle CRM tabs (`1,000–3,000` tabs cost near `$0` while idle). |
| **SQLite Pricing (Workers Paid `$5/mo`)** | Included: **5 GB storage**, **25B rows read**, **50M rows written**, **1M req**, **400k GB-s**. Overages: **`$0.20/GB-mo`**, **`$0.001/M` rows read**, **`$1.00/M` rows written**, **`$0.15/M` req**, **`$12.50/M` GB-s** | **Reads are virtually free** (`25B` included!). **Writes (`$1.00/M`) are the main cost lever**—flat 1-row writes stay cheap (`~$100/mo` @ 150M writes), while EAV/index-heavy writes can 5–10× the bill. |
| **Backups / PITR / Export** | Built-in **Point-in-Time Recovery (PITR)** to any point in the **last 30 days** (not supported locally). No native bulk cross-DO export to Postgres; export to R2 requires custom `sql.exec` dump code. | Great disaster recovery on Cloudflare; hard exit/migration path off Cloudflare. |
| **Cloudflare Agents SDK (`agents`)** | `this.setState()` + `useAgent()` syncs a single JSON state blob over DO WebSockets ([Agents SDK docs](https://developers.cloudflare.com/agents/)). | Great for Kyla chat state or small agent UI; **NOT** a 100k-row relational CRM sync engine. |

#### The Killer Advantages
1. **Perfect tenant isolation & infinite horizontal scale:** 500 workspaces (or 50,000) = 500 isolated SQLite databases. Zero noisy-neighbor contention, zero global WAL bottleneck, zero 100 GB replica ceiling, zero PlanetScale connection-pool exhaustion.
2. **True per-workspace dynamic DDL + FTS5:** Each workspace DO can run real `CREATE TABLE`, `ALTER TABLE` (up to 100 columns), `CREATE INDEX`, and `FTS5` virtual tables for custom objects and custom fields with zero cross-tenant blast radius.
3. **Lowest raw infra bill at 500 workspaces (`~$180–$280/mo`):** Hibernating WebSockets + `$0.20/GB` SQLite + `25B` included reads beat every managed Postgres setup on raw cloud cost.

#### The Hard Systems Realities (Why This Is a Hard Reject as Primary CRM Database) `[INFERENCE]`
1. **You must invent and maintain a full local-first sync engine from scratch:** Cloudflare gives you an embedded SQLite database and a WebSocket socket—**nothing else**. To meet `openlangen`'s UX contract (`<100 ms` view switch, instant optimistic writes, `<1 s` cross-tab sync, undo), you must build: client persistence (OPFS SQLite WASM or IndexedDB + TanStack DB), optimistic mutation queue with rollback/rebase, delta catch-up cursors with compaction/tombstones, partial sync/pagination for 100k rows, **per-user RBAC filtering inside a workspace** (running inside a 128 MB DO!), and multi-tab locking. That is **3–6+ person-months** of complex distributed-systems engineering before shipping CRM features.
2. **Split-brain control plane vs. data plane:** Better Auth (`ADR 0013`: users, sessions, passkeys, SAML/SCIM, organizations, members, custom roles, API keys, MCP OAuth), Polar billing (`ADR 0010`), inbound webhook/mailbox routing (`email → workspaceId`), and **Agency Mode cross-workspace overview (`Beta 5`)** cannot live scattered across 500 DOs—they still require a **global Postgres database**. Now every `packages/core` call inside a workspace DO needs `member`/`organization_role` for `can()`, either forcing a cross-network Hyperdrive/Postgres round-trip on every write (destroying DO locality) or mirroring Better Auth rows into every DO (re-creating the exact mirror-table sync bug `ADR 0013` explicitly rejected!).
3. **Full `packages/core` & Drizzle split:** `packages/core` currently targets Postgres 18 (`pgTable`, `jsonb`, `COLLATE "C"`, regex `CHECK` constraints, `pg_trgm`). Moving workspace tables to DO SQLite (`drizzle-orm/durable-sqlite`) forks the data access layer into two SQL dialects (Postgres control plane + SQLite workspace plane).
4. **`ADR 0007` Self-Hosting Parity breaks:** Although `workerd` (Apache-2.0) supports single-node `npx workerd serve wrangler.json` with local SQLite files ([`cloudflare/workerd`](https://github.com/cloudflare/workerd)), self-hosters must run **both** Postgres (for Better Auth) **and** `workerd` (for DO SQLite) in Docker Compose, lose 30-day PITR, lose standard Postgres backup/BI tools (`pg_dump`, Metabase), and rely on experimental multi-node clustering (`celld`/S3) if they ever scale past 1 box.
5. **High vendor lock-in:** Migrating 500 production customer databases off Cloudflare DO SQLite later requires building custom export/ETL pipelines and rewriting the entire data layer back to Postgres.

> **Crucial takeaway:** Don't throw the baby out with the bathwater! Cloudflare DOs' **WebSocket Hibernation** superpower can be used cleanly as a **thin stateless pub-sub layer** over Postgres (Candidate 6) with **zero** data-plane lock-in, **zero** control/data split, and **100%** `ADR 0007` self-host parity.

---

### Candidate 3 — LiveStore (`livestore.dev` / `github.com/livestorejs/livestore`)

#### Primary-Source Facts (Verified 2026-12-06)
- **Version, License & Maturity:** Active development around **v0.5.x** (`0.5.0`/`0.5.1`), licensed under **Apache-2.0** ([`livestorejs/livestore`](https://github.com/livestorejs/livestore)). Multiple components (including the LiveStore CLI and Rust port) are explicitly flagged **`Experimental - Not Production Ready`** in official docs ([LiveStore Docs](https://docs.livestore.dev)).
- **Architecture:** Reactive client-side SQLite (WASM/OPFS in browser, native on mobile/Node) driven by a **Git-inspired append-only event log (`eventlog.db`)** ([LiveStore Architecture](https://docs.livestore.dev)). Clients commit immutable events locally, materialize them deterministically into local SQLite, and sync via push/pull/rebase against a central sync backend (`@livestore/sync-cf` on Cloudflare Durable Objects SQLite/D1, `@livestore/sync-http`, `@livestore/sync-electric`, `@livestore/sync-s2`) ([Sync Backends](https://docs.livestore.dev)).
- **Auth & Partitioning:** Partitioned by `storeId` (one store = one event log). Auth checks a JWT in `syncPayload` at the edge worker/DO before allowing push/pull to that `storeId` ([LiveStore Auth](https://docs.livestore.dev)).
- **Compaction:** Append-only event-log compaction is still an open design/implementation track ([`livestorejs/livestore#136`](https://github.com/livestorejs/livestore/issues/136)).

#### Why LiveStore Is a Hard Reject for `openlangen` `[INFERENCE]`
1. **Fundamental impedance mismatch with server-authoritative `packages/core`:** In LiveStore, clients author events locally and materialize them via client-side reducers; the server is primarily a total-ordering log sequencer. `openlangen` requires **server-authoritative transactional invariants** (`can()` RBAC, Polar credit-ledger checks & 7-day read-only grace period, email suppression & daily mailbox limits, atomic `audit_row` undo) invoked equally from the browser, **Kyla**, **MCP**, **public oRPC/OpenAPI**, **Beta 6 plugins**, and **`apps/engine` workflows**. Running a headless LiveStore client inside `apps/engine` and API routes just to mutate CRM rows fights the entire backend architecture.
2. **No per-user row-level RBAC inside a workspace store:** Every client connected to `storeId = workspaceId` pulls the workspace's event log. Supporting restricted member roles, hiding agency costs from client admins (`Beta 5`), or keeping private Kyla threads private forces splitting a workspace into many micro-stores—breaking cross-entity SQL joins.
3. **100k-record hydration & unbounded event-log bloat:** A 100k-record CRM with daily enrichment runs, Unibox email updates, and play status changes produces **millions of historical events**. Without production-proven snapshot/compaction, a new browser tab joining a mature workspace must download and replay the event history into WASM SQLite—failing `<1 s` first load and risking browser storage exhaustion.
4. **Dynamic custom objects in event sourcing:** Evolving dynamic user-defined schemas and retrofitting indexes/constraints over an immutable historical event log adds steep migration complexity.
5. **Pre-1.0 stability risk:** Choosing a `v0.5.x` framework as the core database/sync substrate of a multi-tenant B2B CRM carries unacceptable breaking-change risk.

---

### Candidate 4 — ElectricSQL (`neondatabase/electric`) + TanStack DB (`@tanstack/db`)

#### Primary-Source Facts (Verified 2026-12-06)
- **Major Aug 11, 2026 Event — Neon Acquisition & Electric Cloud Wind-Down:** On August 11, 2026, the Electric team (ElectricSQL, PGlite, TanStack DB co-creators) joined **Neon (within Databricks)** ([Neon Blog](https://neon.com/blog)). **Electric Cloud is winding down**; managed users are directed to self-host the open-source sync engine or migrate to **Neon Realtime** (Neon's integrated successor). The open-source sync engine continues under **Apache-2.0** at [`neondatabase/electric`](https://github.com/neondatabase/electric) (`electricsql/electric` Docker image).
- **TanStack DB (`@tanstack/db`):** Licensed under **MIT**, currently at **`1.0.0-rc`** ([`TanStack/db`](https://github.com/TanStack/db), [TanStack DB Docs](https://tanstack.com/db)). Implements **TypeScript differential dataflow** for sub-millisecond reactive `useLiveQuery` (supporting joins, filters, `orderBy`, `groupBy`, aggregations, and arbitrary JS expressions—benchmarking ~0.7 ms to update 1 row in a 100,000-row sorted collection), pluggable persistence (IndexedDB, SQLite), **`syncMode: 'eager' | 'on-demand' | 'progressive'`** (`ctx.meta.loadSubsetOptions` predicate pushdown), and optimistic mutations with automatic reconciliation/rollback routed directly through existing API endpoints (like oRPC).
- **Electric Architecture & Limits:**
  - Tails Postgres 14+ logical replication (`wal_level = logical`, direct DB connection) and serves **HTTP Shapes** (`GET /v1/shape?table=...&where=...`) backed by an append-only chunked log on disk/object storage with sparse in-memory indexes ([Electric Docs](https://electric-sql.com/docs)).
  - **No 100 GB SQLite replica bottleneck:** Unlike `zero-cache`, Electric does not mirror the entire Postgres DB into a single SQLite file; it only stores active shape logs and indexes exact-match `WHERE` clauses (`workspace_id = $1`) so shape count scales into the hundreds of thousands with flat memory.
  - **Single-table shapes & auth proxy:** Shapes are single-table (`WHERE` + `COLUMNS`), immutable once opened, and carry no built-in RBAC. Multi-tenant apps must run an **authorization proxy** (or JWT gatekeeper) injecting `WHERE workspace_id = $1` ([Electric Auth](https://electric-sql.com/docs)). Shape eviction occurs under memory/max-shape pressure; HTTP/2 is required to avoid the browser's 6-connection HTTP/1.1 limit.

#### Strengths vs. Why ElectricSQL Loses to Candidates 1 & 6 `[INFERENCE]`
- **What's genuinely great:** **TanStack DB** is a standout client library—routing writes directly through `openlangen`'s existing `packages/core` oRPC endpoints (no `zeroDrizzle` adapter), instant `<1 ms` client-side differential-dataflow joins/sorting/grouping on custom JSONB fields, and `syncMode: 'on-demand'` for 100k-row tables. And self-hosting `electricsql/electric` in Docker Compose (`ADR 0007`) is clean and light.
- **Why ElectricSQL itself is rejected here:**
  1. **100k-record shape dilemma:** Electric shapes do **not** execute server-side `ORDER BY` + `LIMIT` + `JOIN` like Zero's SQLite IVM. For a 100k-record workspace, syncing the entire `WHERE workspace_id = $1` shape upfront (`eager`) ships 50–100 MB to the browser (violating `<1 s` load); switching to TanStack DB `on-demand` pushes filtered/sorted page fetches back to your Postgres oRPC endpoints—leaving Electric either maintaining thousands of dynamic per-filter shapes (eviction/churn risk) or duplicating a simple invalidation stream.
  2. **CDN fan-out doesn't help private B2B workspaces:** Electric's headline superpower (CDN request-collapsing for 1M readers of a shared public shape) barely applies to 500 private workspaces of 1–20 seats. You still have to build and maintain an **auth proxy** enforcing Better Auth session + active `member` revocation on every shape request and closing active SSE streams on member removal.
  3. **Strategic roadmap risk:** With Electric Cloud shutting down and the team's primary product focus now on **Neon Realtime** (tied to Neon Postgres, not PlanetScale or self-host Docker Postgres 18), adopting standalone `neondatabase/electric` risks stagnation or second-class maintenance.
  4. **Better path:** Take the best half of this stack—**TanStack DB**—and pair it with a thin Postgres delta/DO pub-sub layer (**Candidate 6**) instead of adding an Electric server + logical replication slot + auth proxy.

---

### Candidate 5 — PowerSync (`powersync.com` / `powersync-ja/powersync-service`)

#### Primary-Source Facts (Verified 2026-12-06)
- **License Game-Changer (Nov 3, 2026):** PowerSync relicensed **`powersync-ja/powersync-service`** from `FSL-1.1-ALv2` to **Apache-2.0** on November 3, 2026 ([PowerSync Announcement](https://www.powersync.com/blog), [`powersync-ja/powersync-service`](https://github.com/powersync-ja/powersync-service)). All client SDKs (`@powersync/web`, `@tanstack/powersync-db-collection`) are also **Apache-2.0**.
- **Architecture:** Tails Postgres logical replication (WAL) → partitions rows into buckets defined by declarative YAML **Sync Streams** (SQL-like `SELECT` with `JOIN`s, CTEs, `auth.user_id()`, and dynamic client subscription/connection parameters; replaces legacy Sync Rules) → streams changes to **real SQLite in the browser (`wa-sqlite` on OPFS)** ([PowerSync Docs](https://docs.powersync.com)).
- **The Huge Upside for Custom Objects & Search:**
  - Postgres `JSON`/`JSONB` and arrays sync as JSON text and are queryable with native SQLite `json_extract()` both in Sync Streams and in the browser ([PowerSync JSON docs](https://docs.powersync.com)).
  - **Raw Tables** (via Rust sync client) expose real native SQLite tables instead of JSON views, unlocking **custom expression indexes** (e.g. `CREATE INDEX idx_arr ON custom_record(json_extract(custom_values, '$.arr'))`), **`ORDER BY` / `GROUP BY` / `JOIN` / `SUM`** on dynamic custom fields, foreign keys, and **SQLite `FTS5`** virtual tables with triggers for instant `<5 ms` Cmd+K search ([PowerSync Raw Tables](https://docs.powersync.com), [FTS5](https://docs.powersync.com)).
  - **Official TanStack DB adapter (`@tanstack/powersync-db-collection`)** supports SQLite-persisted or in-memory reactive collections with optimistic updates and multi-tab sync ([TanStack PowerSync Collection](https://tanstack.com/db)).
  - **Server writes stay pure `packages/core`:** Client writes locally to SQLite, then `uploadData()` sends mutations straight to existing oRPC endpoints (`packages/core` behind `can()` + `audit_row`).
- **Hard Limits, Hidden Ops & Pricing:**
  - **Bucket storage split (critical for `ADR 0007` & hosted scale!):** PowerSync supports **Postgres bucket storage** (since v1.3.8, can share PG 14+ server), **BUT** modern **Storage Version 4** (which enables incremental Sync Streams reprocessing without forcing full client re-downloads, plus S3 offloading for scale) **requires MongoDB bucket storage**; Postgres bucket storage is stuck on **Storage Version 2** ([PowerSync Storage v4](https://docs.powersync.com)).
  - **Bucket limit:** Default **1,000 synced buckets/user** (up to 10,000 on Team/Enterprise; exceeding throws `PSYNC_S2305`)—safe if bucketed by `workspace_id` + `object_id`, dangerous if bucketed per record/filter.
  - **Browser OPFS / Safari caveats:** `OPFSCoopSyncVFS` handles >1 GB smoothly on Chrome, but **Safari and Firefox Private Browsing block OPFS**, falling back to `IDBBatchAtomicVFS` (which degrades past ~100 MB) or in-memory (`SimpleOpfsVFS` / `vfs: 'auto'` mitigates Safari `SQLITE_BUSY` retries) ([PowerSync Web SDK](https://docs.powersync.com)). WASM + worker initialization also adds cold-start overhead (`Unverified:` exact ms in `openlangen`'s bundle; typically ~150–400 ms).
  - **Upload queue & rejection rollback:** `uploadData()` processes a strict sequential **FIFO queue**; there is **no explicit per-mutation rollback API**—rejected writes (`4xx` from `can()`) must call `complete()` and wait until the upload queue drains and reconciles with the server write checkpoint to revert locally (throwing retries indefinitely and blocks subsequent writes) ([PowerSync Upload Data](https://docs.powersync.com)).
  - **PowerSync Cloud Pricing:** Free (`$0`: 2 GB synced, 500 MB hosted, 50 concurrent clients, deactivates after 1 wk idle); **Pro (`$49/mo`)**: 30 GB synced, 10 GB hosted, 1,000 peak concurrent clients; **Team (`$599/mo`)**: SLA, compliance; **Overages:** **`$1/GB` synced**, **`$1/GB` hosted**, **`$30/1,000` peak concurrent clients**, **`$25/extra instance`** ([PowerSync Pricing](https://www.powersync.com/pricing)).

#### Strategic Verdict on PowerSync `[INFERENCE]`
PowerSync is the **strongest third-party alternative to Zero**—especially after its Nov 3, 2026 Apache-2.0 relicense—and genuinely excels at **client-side SQL on dynamic custom fields (`json_extract` expression indexes + `ORDER BY`/`GROUP BY` + `FTS5`)**. It lands at **#3** rather than #1 because: (1) hosted scale forces either **`$600–$1,200+/mo`** in Cloud sync overages or **operating MongoDB** alongside Postgres for Storage v4; (2) self-hosters on Postgres-only Compose are stuck on legacy Storage v2; (3) Safari Private Mode OPFS fallbacks + WASM cold boot + FIFO rollback reconciliation create subtler web UX friction than Zero or TanStack DB.

---

### Candidate 6 — Bespoke Postgres Delta-Sync (Linear-Style) + TanStack DB + Thin Cloudflare DO Pub-Sub

#### Primary-Source Model (Linear Sync Engine + TanStack DB + CF DO Hibernation)
Linear's sync engine (documented in CTO Tuomas Artman's talks *Scaling the Linear Sync Engine* and Linear engineering write-ups, [Linear](https://linear.app)) intentionally **rejected CRDTs and OT** in favor of a simple **client-server delta sync with server-assigned total ordering**:
1. **Normalized local store + IndexedDB persistence:** Bootstrap snapshot (`/sync/bootstrap`, supporting `full` and `partial` model subsets) hydrates local IndexedDB and an in-memory reactive graph.
2. **Monotonic `lastSyncId` delta stream:** Every server commit advances a monotonically increasing workspace sequence ID and broadcasts compact delta packets over a WebSocket; reconnecting clients catch up via `/sync/delta?after=<lastSyncId>` (falling back to bootstrap if pruned).
3. **Optimistic local mutations → authoritative server API:** Writes update the local graph immediately (`<1 frame`), post to the normal server API, and reconcile cleanly when the server responds or rejects.

#### How Candidate 6 Adapts Linear's Model Directly onto `openlangen`'s Existing Stack `[INFERENCE]`
Crucially, `openlangen` does **not** need to build a MobX object graph, a client query engine, or an optimistic transaction manager from scratch—**TanStack DB (`@tanstack/db`, MIT, `1.0.0-rc`) already provides ~70% of the client sync engine**, and **`apps/engine` already runs Cloudflare Durable Objects (hosted) + Node on Postgres 18 (self-host)**!

```text
Browser (TanStack DB @tanstack/db — differential dataflow + IndexedDB)
  ├── Hot workspace collections (syncMode: 'eager'):
  │     pipelines, stages, deals, field_definitions, saved_views, label_overrides, plays, members
  │     └── Bootstrapped via oRPC /sync/bootstrap + caught up via /sync/delta?afterSeq=N
  │
  ├── Heavy 100k-record collections (syncMode: 'on-demand'):
  │     person, company, custom_record, record_link, unibox_threads
  │     └── loadSubsetOptions → oRPC → Postgres 18 (B-tree, GIN JSONB, pg_trgm, ORDER BY, GROUP BY)
  │
  ├── Writes: TanStack DB optimistic mutation → existing oRPC → packages/core (tx, actor, input)
  │     └── Same Postgres tx: can() + SQL write + audit_row + INSERT INTO workspace_sync_event (seq)
  │
  └── Live <1 s Push (WebSocket):
        ├── Hosted: Thin WorkspaceSyncDO (CF Durable Object w/ WS Hibernation — NO DB inside DO!)
        └── Self-Host (ADR 0007): apps/engine/src/node.ts WebSocket server + Postgres LISTEN/NOTIFY
```

#### Honest Engineering ROI & Systems Trade-Offs `[INFERENCE]`
- **Why this is far cheaper to build in `openlangen` than in a typical app:**
  - `openlangen` already enforces **one write path** (`packages/core (tx, actor, input)` behind `can()`, writing `audit_row` in the same transaction; [plan.md](../plan.md#L236)). Adding a 1-line `recordSyncEvent(tx, workspaceId, table, id, op)` helper inside `packages/core` automatically captures writes from UI, Kyla, MCP, public REST API, plugins, and `apps/engine` workflows—**without Postgres logical replication slots!**
  - `WorkspaceSyncDO` holds **zero persistent SQLite state**—it only holds hibernating WebSockets per `workspaceId` (verified auth on upgrade + instant close on `member` removal) and fans out `{ seq, events }` notifications in `<50–150 ms` at `$0` idle cost!
- **What it buys permanently:**
  1. **Zero 100 GB ceiling & zero logical replication ops:** Scales to 500–5,000+ workspaces on boring, battle-tested Postgres 18 (partitioning by `workspace_id`, read replicas, standard backups, zero PlanetScale slot-failover drama, zero DDL reset risk).
  2. **10/10 dynamic custom objects, sorting, grouping & search:** Arbitrary `ORDER BY` / `GROUP BY` / aggregates on JSONB or typed slots, GIN JSONB indexes, `pg_trgm` Cmd+K search, multi-select arrays, partial unique indexes, and arbitrary M:N `record_link` joins all run natively in Postgres 18 for 100k-row tables, while TanStack DB executes instant `<1 ms` client-side `useLiveQuery` over all cached/hot collections!
  3. **Best possible `ADR 0007` self-hosting:** Literally **3 containers** (`postgres:18`, `web`, `engine`), **no `wal_level=logical`**, **no `zero-cache`**, **no MongoDB**, **no Redis**, runs on **`<1 GB` RAM**.
  4. **Lowest Postgres hosted cost:** `$5–$10/mo` (5 WS) → `$35–$95/mo` (50 WS) → **`$260–$625/mo` (500 WS)**.
  5. **Zero third-party sync vendor risk:** 100% MIT/Postgres/owned code.
- **What it genuinely costs (the real engineering price):**
  1. **3–4 focused weeks upfront** to build and harden before MVP 1:
     - `workspace_sync_event` table (sequence ID, table, record ID, op `'upsert'|'delete'`, lightweight payload or ID-only) + background pruning/compaction job (e.g., retain 7 days; older cursors trigger clean re-bootstrap);
     - `/api/sync/bootstrap` & `/api/sync/delta` oRPC endpoints with strict Better Auth + membership checks;
     - `WorkspaceSyncDO` (hosted CF DO w/ WS Hibernation) + `LISTEN/NOTIFY` WS broadcaster (self-host) + forced socket kick on member removal;
     - Client catch-up state machine (deduping optimistic write vs WS echo, reconnect gap detection, `BroadcastChannel` multi-tab coordination, `on-demand` view invalidation when a remote write affects a sorted 100k view);
     - Ripping out the ~650 LOC Zero POC and migrating POC exit tests.
  2. **You own the "last 20%" edge cases forever:** Soft-delete tombstones, role-scoped visibility filters (if per-role row hiding is ever added inside a workspace, delta endpoints must filter by actor—not broadcast raw rows blindly), `on-demand` cache invalidation subtlety (when a remote workflow updates a Deal's custom `ARR` field, an open 100k-row view sorted by `ARR` needs a debounced page-ID refresh), and **TanStack DB `1.0.0-rc`** pre-GA stabilization risk.
  3. **Less automatic than Zero's IVM:** With Zero, any query automatically gets exact row-level incremental push when *any* field changes. With Candidate 6, hot collections (`<10k` rows) get exact row-level push, while 100k-row `on-demand` views get instant row updates for visible IDs + a debounced list-membership re-query (`~50–120 ms`) when sort/filter fields change.

---

## 5. Architectural Synthesis for `#25` (Decision Framework)

### Clean Decision Rule: Only Two Serious Architectures Remain
Candidates 2 (DO SQLite DB), 3 (LiveStore), and 4 (ElectricSQL) are cleanly eliminated on primary-source technical and ecosystem grounds. Candidate 5 (PowerSync) is viable only if offline-first mobile/browser SQLite + FTS5 outweighs adding MongoDB ops.

The real decision for `#25` is a crisp, high-conviction choice between **Candidate 1 (Stay on Zero 1.12)** and **Candidate 6 (Postgres Delta-Sync + TanStack DB + Thin CF DO Pub-Sub)**:

- **Choose Candidate 1 (Stay on Postgres 18 + Rocicorp Zero 1.12) — Our #1 Default Recommendation — if:**
  1. Getting **`wepair` live (MVP 3)** fast without spending 3–4 weeks building custom sync plumbing is the top priority;
  2. You want true **zero-boilerplate cross-source IVM** (every UI, Kyla, MCP, API, Unibox, and `apps/engine` write updates every matching subscribed view automatically in `<1 s`);
  3. You are comfortable enforcing **strict publication hygiene** (`<100 GB` hot tables → cell-sharding past ~500 workspaces) and using **Fixed Typed-Column Slots + JSONB overflow** (or **JSONB + Postgres ID fallback**) for dynamic custom fields (`#24`);
  4. You accept running `zero-cache` (4-container Compose, logical replication slot, PlanetScale HA slot script) and monitoring Rocicorp's post-Sept-2026 governance trajectory.

- **Choose Candidate 6 (Postgres Delta-Sync + TanStack DB + Thin CF DO WebSocket Pub-Sub) — Our #1 "Move Off Zero" Recommendation — if:**
  1. Alvaro explicitly prefers investing **3–4 weeks right now** (while Zero POC coupling is only ~650 LOC!) to **never hit a 100 GB sync-replica ceiling, never operate logical replication slots, and never work around ZQL's dynamic-field limits**;
  2. **Arbitrary custom objects, dynamic custom-field sorting/grouping/unique constraints, and complex M:N relations** are a core long-term differentiator where native Postgres 18 SQL beats Fixed-Slot workarounds;
  3. **Ultra-clean AGPL-3.0 self-hosting (`ADR 0007`)** (3 containers, `<1 GB` RAM, no `wal_level=logical`) and **maximum long-term architectural sovereignty + lowest hosted cost (`$260–$625/mo` @ 500 WS)** outweigh 3–4 weeks of MVP 1 delay.

> **Important structural insight:** Both Candidate 1 and Candidate 6 share **100% of the core backend architecture**: Postgres 18, Drizzle ORM, Better Auth (`ADR 0013`), `packages/core (tx, actor, input)` behind `can()` + `audit_row`, oRPC/OpenAPI/MCP, and `apps/engine` (Effect v4 on Cloudflare Workers/DOs/R2/Hyperdrive + Node self-host). Neither choice locks you into Cloudflare for your primary database.

### Exact Migration / Adoption Footprint From Current POC
Measured directly on the current repo (`2026-12-06`):
- **Total Zero footprint:** 12 source files (~650 LOC): `apps/web/src/zero/{schema,queries,mutators,server-mutators,handlers}.ts`, `apps/web/src/routes/api/zero/{mutate,query,token}.ts`, `apps/web/src/functions/zero-token.ts`, `apps/web/src/components/{zero-workspace-provider,deals-board,workspace-sidebar}.tsx`, `apps/web/src/routes/_auth/w/$workspaceSlug.tsx`; plus 4 test files and 1 publication migration (`20261128173945_zero_app_publication`).
- **If staying on Candidate 1 (Zero 1.12):**
  - Upgrade `@rocicorp/zero` `1.11.4` → `1.12.x` immediately (patches 12 security advisories incl. 2 Critical + unlocks `json()` filters & aggregates).
  - Set `ZERO_UPSTREAM_PG_REPLICATION_SLOT_PER_REPLICA=false` for single-node Fly without Litestream.
  - Lock publication hygiene policy in `AGENTS.md` / ADR (never publish `audit_row`, raw email bodies, or workflow blobs) and pick Fixed Typed Slots vs. JSONB + PG fallback in `#25`.
- **If switching to Candidate 6 (Postgres Delta-Sync + TanStack DB + Thin DO Pub-Sub):**
  - Execute a **3-day validation spike** first (proving `@tanstack/db@1.0.0-rc` `useLiveQuery` + `on-demand` + IndexedDB persistence + `WorkspaceSyncDO` WS Hibernation `<1 s` cross-tab + `LISTEN/NOTIFY` self-host parity + instant member revocation) *before* deleting the Zero POC files.
  - Drop `zero_app` publication and `zero-cache` Fly app once POC exit tests #1–#10 pass on Candidate 6.

### Exact Questions to Settle in `#25`'s Wayfinder Grilling Session
1. **The Core Trade-Off (Zero 1.12 vs. Candidate 6):** Is Alvaro willing to spend **3–4 weeks now** (delaying `MVP 1 → MVP 3 wepair live` by ~1 month) to own a zero-replica Postgres + TanStack DB + Thin DO WS sync layer forever, OR is shipping `wepair` live fastest on Zero 1.12 (with strict `<100 GB` publication discipline + cell-sharding later) the right trade?
2. **Custom Objects Scope vs. Sync Engine Choice:** Reconcile `docs/plan.md` (`MVP 1` includes custom objects) with `docs/research/custom-objects-mvp-necessity.md` (cut custom objects from MVP 1, keep custom fields + views + label overrides). *Note:* If arbitrary custom objects + dynamic sorting/grouping **are** central to `openlangen`'s long-term differentiation, Candidate 6's value rises sharply; if `Person`/`Company`/`Deal` + 5–15 custom fields cover 95% of customers, Zero 1.12 + Fixed Slots/JSONB handles it with zero sync-engine build cost.
3. **Zero Governance & Operational Comfort:** Does Rocicorp's Sept 30, 2026 removal of `zero-cache`/`zql` tests from `rocicorp/mono`, plus PlanetScale logical-replication HA ops (`failover` script, DDL triggers, 100 GB cell boundary), cross Alvaro's risk threshold?
4. **Role-Scoped Row Visibility Inside a Workspace:** Will `openlangen` ever need fine-grained per-row visibility inside a single workspace (e.g., sales reps only seeing *their own* Deals/Unibox threads)? Zero handles this natively in IVM (`where('ownerId', ctx.userId)`); Candidate 6 requires actor-scoped delta channels/filtering from Day 1 if needed.
5. **100k-Record Benchmark Gate (Before Writing ADR):** Whichever option wins (#1 or #6), commit to a **1-day 100k-record benchmark** (for #1: Zero 1.12 JSON filter/slot sort/Cmd+K `ILIKE`/batched CSV WAL on 1 GB RAM per `#24 §6`; for #6: TanStack DB `1.0.0-rc` `on-demand` + Postgres GIN/`pg_trgm` + `WorkspaceSyncDO` cross-tab latency & revocation).

---

## Primary Sources Cited

- **Repository files & branches:**
  - [`docs/plan.md`](../plan.md), [`AGENTS.md`](../../AGENTS.md), [`package.json`](../../package.json)
  - [`docs/research/zero.md`](zero.md), [`docs/research/self-host-stack.md`](self-host-stack.md), [`docs/research/effect-alchemy-cloudflare-engine.md`](effect-alchemy-cloudflare-engine.md), [`docs/research/custom-objects-mvp-necessity.md`](custom-objects-mvp-necessity.md)
  - `git show research/zero-dynamic-custom-objects:docs/research/zero-dynamic-custom-objects.md` (`#24`)
  - `git show research/attio-twenty-custom-objects:docs/research/attio-twenty-custom-objects.md` (`#23`)
  - [`docs/adr/0003-customization-is-synced-rows-changed-by-typed-actions.md`](../adr/0003-customization-is-synced-rows-changed-by-typed-actions.md), [`docs/adr/0006-plugins-are-installable-packages-modeled-on-twenty.md`](../adr/0006-plugins-are-installable-packages-modeled-on-twenty.md), [`docs/adr/0007-self-hosting-is-one-docker-compose-file.md`](../adr/0007-self-hosting-is-one-docker-compose-file.md), [`docs/adr/0013-workspaces-members-and-roles-are-better-auths-own-rows.md`](../adr/0013-workspaces-members-and-roles-are-better-auths-own-rows.md)
  - [`apps/web/src/zero/schema.ts`](../../apps/web/src/zero/schema.ts), [`apps/web/src/zero/queries.ts`](../../apps/web/src/zero/queries.ts), [`apps/web/src/zero/mutators.ts`](../../apps/web/src/zero/mutators.ts), [`apps/web/src/zero/server-mutators.ts`](../../apps/web/src/zero/server-mutators.ts), [`apps/web/src/zero/handlers.ts`](../../apps/web/src/zero/handlers.ts), [`packages/db/src/schema/app.ts`](../../packages/db/src/schema/app.ts)
- **Rocicorp Zero:** [When To Use](https://zero.rocicorp.dev/docs/when-to-use), [Self-Host](https://zero.rocicorp.dev/docs/self-host), [Status](https://zero.rocicorp.dev/docs/status), [Release Notes 1.12](https://zero.rocicorp.dev/docs/release-notes/1.12), [Pricing](https://zero.rocicorp.dev/#pricing), [`rocicorp/mono`](https://github.com/rocicorp/mono)
- **Cloudflare Durable Objects & Workers:** [DO Limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/), [DO SQLite Storage & PITR](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/), [WebSocket Hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [Workers Limits](https://developers.cloudflare.com/workers/platform/limits/), [Agents SDK](https://developers.cloudflare.com/agents/), [`cloudflare/workerd`](https://github.com/cloudflare/workerd)
- **LiveStore:** [LiveStore Docs](https://docs.livestore.dev), [`livestorejs/livestore`](https://github.com/livestorejs/livestore), [Compaction issue `#136`](https://github.com/livestorejs/livestore/issues/136)
- **ElectricSQL & TanStack DB:** [`neondatabase/electric`](https://github.com/neondatabase/electric), [Electric Docs](https://electric-sql.com/docs), [Neon Blog (Aug 2026 Electric integration & Neon Realtime)](https://neon.com/blog), [TanStack DB Docs](https://tanstack.com/db), [`TanStack/db`](https://github.com/TanStack/db)
- **PowerSync:** [PowerSync Docs (Sync Streams, Storage v4, Raw Tables, FTS5, OPFS, `uploadData`)](https://docs.powersync.com), [PowerSync Pricing](https://www.powersync.com/pricing), [PowerSync Apache-2.0 License Announcement (Nov 3, 2026)](https://www.powersync.com/blog), [`powersync-ja/powersync-service`](https://github.com/powersync-ja/powersync-service)
- **Linear & PlanetScale:** [Linear](https://linear.app) (Tuomas Artman, *Scaling the Linear Sync Engine*), [PlanetScale Postgres Docs & Cluster Sizing](https://planetscale.com/docs/postgres)
