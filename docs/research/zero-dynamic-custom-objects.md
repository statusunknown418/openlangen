# Zero Dynamic Querying, Filtering, Sorting, and Scale at 100k Records

Checked 2026-12-05 for GitHub issue [#24](https://github.com/statusunknown418/openlangen/issues/24) (parent map [#22](https://github.com/statusunknown418/openlangen/issues/22), blocking decision [#25](https://github.com/statusunknown418/openlangen/issues/25)). Investigates what openlangen's `@rocicorp/zero` + `drizzle-orm` + Postgres 18 + PlanetScale PS-5 + Hyperdrive stack can actually do for dynamic custom objects, custom fields, and arbitrary record links at up to **100,000 records per workspace** while preserving Linear-grade UX (`<100 ms` view/record switching, `<1 s` cross-tab sync, live Cmd+K `ILIKE` search; see [`AGENTS.md`](../../AGENTS.md)).

`[INFERENCE]` marks engineering reasoning derived from primary sources, and `Unverified:` marks runtime/benchmark claims not yet tested against live Postgres 18 + `zero-cache`.

---

## Primary Sources

- **Local `@rocicorp/zero@1.11.4`** (`package.json` catalog): compiled sources in `apps/web/node_modules/@rocicorp/zero/out/` (cited as `Z11:<path>:L`).
- **Rocicorp Zero upstream (`rocicorp/mono` `main`, v1.13.0-dev as of 2026-12-04)**: `https://github.com/rocicorp/mono/blob/main/<path>` (cited as `M:<path>:L`), plus commit [`0a1a0f3d4`](https://github.com/rocicorp/mono/commit/0a1a0f3d4) and PRs [#6641](https://github.com/rocicorp/mono/pull/6641) (JSON path filters), [#6680](https://github.com/rocicorp/mono/pull/6680) (Tier-2 run-buffering for secondary indexes), and [#6708](https://github.com/rocicorp/mono/pull/6708) (in-memory `JoinIndexTap`).
- **Rocicorp Zero official docs (`rocicorp/zero-docs`, `zero.rocicorp.dev`)**: `https://github.com/rocicorp/zero-docs/blob/main/contents/docs/<page>.mdx` (cited as `D:<page>:L`): `zql.mdx`, `postgres-support.mdx`, `queries.mdx`, `schema.mdx`, `status.mdx`, `when-to-use.mdx`, `connection.mdx`, `zero-cache-config.mdx`, `connecting-to-postgres.mdx`, `release-notes/1.10.mdx`, `release-notes/1.11.mdx`, `release-notes/1.12.mdx`.
- **`rocicorp/drizzle-zero`**: `https://github.com/rocicorp/drizzle-zero` (`beta` branch tip `77c3369`, `main` branch tip `955d72f`).
- **PostgreSQL 18 docs**: `https://www.postgresql.org/docs/18/sql-createpublication.html`, `https://www.postgresql.org/docs/18/logical-replication-col-lists.html`, `https://www.postgresql.org/docs/18/runtime-config-replication.html`.
- **PlanetScale Postgres docs**: `https://planetscale.com/docs/postgres/` (`PS-5` cluster sizing, PgBouncer transaction pooling, storage & WAL) and repo verification notes [`docs/research/zero-planetscale-verification.md`](zero-planetscale-verification.md) & [`docs/research/zero.md`](zero.md).
- **Repo files**: [`package.json`](../../package.json), [`apps/web/src/zero/schema.ts`](../../apps/web/src/zero/schema.ts), [`packages/db/src/schema/app.ts`](../../packages/db/src/schema/app.ts), [`packages/db/src/migrations/20261128173945_zero_app_publication/migration.sql`](../../packages/db/src/migrations/20261128173945_zero_app_publication/migration.sql), [`packages/testing/test/jobs-role.test.ts`](../../packages/testing/test/jobs-role.test.ts), [`docs/plan.md`](../plan.md), [`docs/adr/0003-customization-is-synced-rows-changed-by-typed-actions.md`](../adr/0003-customization-is-synced-rows-changed-by-typed-actions.md).

---

## Executive Summary

1. **Zero 1.12 shipped JSON path filters and synced aggregates (`count`/`sum`/`avg`/`min`/`max`/`groupBy`/`distinct`), which our installed `1.11.4` lacks** (`D:release-notes/1.12:29,62-64`, `M:packages/zql/src/query/query.ts:795-900`). Upgrading from `1.11.4` to `1.12` is also strongly recommended for 12 security fixes (two Critical) and 1.2×–1.8× faster server hydration/updates (`D:release-notes/1.12:31-36,73-140`).
2. **Even in Zero 1.12, JSONB and arrays still have four hard ZQL limits:**
   - **No `orderBy()` on a JSON path** (`M:packages/zql/src/query/query.ts:788-791`, PR [#6641](https://github.com/rocicorp/mono/pull/6641): Phase 3 not implemented), and `groupBy()`/`distinct()` reject JSON columns (`D:zql:508`).
   - **No SQLite index acceleration for JSON path filters on `zero-cache`:** SQLite compiles them as a non-sargable `CASE WHEN json_type(...) THEN json_extract(...) END` expression (`M:packages/zqlite/src/query-builder.ts:473-526`), and `zero-cache` skips all Postgres expression indexes (`AND pg_index.indexprs IS NULL`, `M:packages/zero-cache/src/services/change-source/pg/schema/published.ts:199`).
   - **No array-contains / multi-select membership operators** (`D:postgres-support:132-135`, `D:zql:359-378`).
   - **No JSON paths in relationships** (PR [#6641](https://github.com/rocicorp/mono/pull/6641): Phase 2 not implemented).
   - **GIN footgun:** `published.ts` does not filter out non-B-tree Postgres access methods (`pg_am.amname`), so a plain `USING gin (fields jsonb_path_ops)` index on a published table is replicated into SQLite as a useless B-tree index on raw JSON text (`[INFERENCE]` from `published.ts:176-211` and `create.ts:29-35`).
3. **Pure EAV (`record` + `record_field_value`) fails at 100k records on Zero** `[INFERENCE]`:
   - **Hard functional blocker:** ZQL cannot `orderBy()` a related table's column (`Z11:zero-protocol/src/ast.d.ts:91-95`, `M:packages/zql/src/query/query.ts:788-791`). Inverting the query to start from `record_field_value` drops records with missing/NULL field values unless 100k empty rows are materialized per field, breaks multi-column sorts, and turns multi-field filters into 2-hop `whereExists` chains.
   - **10–15× row explosion:** 100k records × 10–15 fields = **1.0M–1.5M rows** per workspace, overloading client `MemorySource` (which loads all synced IndexedDB rows into JS `BTreeSet`s in RAM), Postgres `cvr.rows` on 10 GB PS-5, bulk import WAL, and Cmd+K `ILIKE` scans.
4. **Dynamic DDL (Twenty-style per-object Postgres tables) is incompatible** with Zero's static `schema.ts`, explicit `ZERO_APP_PUBLICATIONS` (`FOR TABLE ...`), and CI-enforced explicit per-table `jobs` role grants (`AGENTS.md`, `packages/testing/test/jobs-role.test.ts:209-296`).
5. **Viable Zero-native architectures for decision #25 `[INFERENCE]`:**
   - **Keep built-ins (`person`, `company`, `deal`) as first-class typed tables**, plus a single static `record_link` table (explicit junction for arbitrary linking) and a small `record_option` (or `record_tag`) junction table for multi-select values.
   - For **custom fields** (on built-ins and optionally on a single static `custom_record` table for custom objects), two architectures actually meet Linear-grade UX up to 100k records:
     1. **Option (b)+(c) — Hybrid Built-ins + Fixed Typed-Column Slots + JSONB Overflow:** e.g. `s1..s8` (text), `n1..n6` (number/currency/date), `b1..b4` (bool), `o1..o4` (single-select) + `extra_fields jsonb`, mapped by synced `field_definition` metadata. Keeps **1 row per record**, unlocks **native Zero `orderBy`, `where`, `groupBy`, `sum/avg/min/max`, and SQLite B-tree indexes** on slotted custom fields with zero DDL, and falls back to Postgres only for overflow/unindexed slots at large scale.
     2. **Option (b)+(d) — Hybrid Built-ins + `custom_fields jsonb` + Server Postgres ID-Query Fallback:** Simplest schema (1 row per record, `jsonb_set` key-level merge in server mutators, Zero 1.12 JSON filters for small/medium workspaces `<2k–5k` records), paired with an oRPC Postgres query returning sorted/filtered record IDs at high scale or on custom-field sorts, hydrated live via `zql.<table>.where('id', 'IN', pageIds)` (preserving `<1 s` live cell edits while paying 1 RTT for heavy sorts/filters).
   - **Option (e) (Extensible built-ins only)** remains a clean scope-reduction gate if custom objects are cut, but note that custom fields on `person`/`company`/`deal` *still* require choosing between (c) and (d).

---

## 1. Installed vs Latest Zero (`1.11.4` vs `1.12`) & `drizzle-zero`

| Component | Installed in Repo | Latest Upstream (checked 2026-12-05) | Impact on Custom Objects / Fields |
|---|---|---|---|
| `@rocicorp/zero` | `1.11.4` (`package.json:22`) | **`1.12`** released (`D:release-notes/1.12:12`); `mono` `main` at `1.13.0` dev (`M:packages/zero/package.json:3`) | **1.12 is required** for JSON path filters (`cmp(json(...))`), synced aggregates (`count`/`sum`/`avg`/`min`/`max`), `groupBy()`, `distinct()`, Tier-2 run-buffering (`#6680`), `JoinIndexTap` (`#6708`), and 12 security fixes (`1.11.5`/`1.12`). |
| `drizzle-orm` | `1.0.0-rc.5` (`package.json:25`) | `1.0.0-rc.5` | Compatible with Zero Drizzle adapter (`zeroDrizzle`) via arity sniff (`docs/research/zero.md:75-80`). |
| `drizzle-zero` | Not used (hand-written [`apps/web/src/zero/schema.ts`](../../apps/web/src/zero/schema.ts)) | `main` `955d72f` (Zero 1.12, Drizzle 0.45.x); `beta` `77c3369` (2026-10-16, Drizzle beta) | `drizzle-zero@1.0.0-beta.1` still crashes on `drizzle-orm@1.0.0-rc.5` (`apps/web/src/zero/schema.ts:15-18`). Keep hand-written `schema.ts` guarded by `zero-schema.test.ts` regardless of storage option. |

**Security & Upgrade Note:** Zero `1.11.5` and `1.12` patch 12 advisories including two Critical issues (`GHSA-jqpm-w35c-vp2w`, `GHSA-5mv3-647j-j599`) (`D:release-notes/1.11:29-42`, `D:release-notes/1.12:31-36`). Upgrading `zero-cache` first (then clients) is required (`D:release-notes/1.12:15-25`).

---

## 2. JSONB & Arrays in ZQL

### 2.1 Installed `@rocicorp/zero@1.11.4`
- **No JSON or array filtering.** `NoCompoundTypeSelector<T>` explicitly excludes `JsonSelectors<T> | ArraySelectors<T>` (`Z11:zql/src/query/query.d.ts:11-19`), `ExpressionBuilder` has no `json()` helper (`Z11:zql/src/query/expression.d.ts:26-37`), and the wire AST `ValuePosition` has no `'json'` node (`Z11:zero-protocol/src/ast.d.ts:125`).

### 2.2 Latest `@rocicorp/zero@1.12` (Commit `0a1a0f3d4` / PR `#6641`)
Zero 1.12 shipped **Phase 1 of JSON path filters** (`D:release-notes/1.12:64`, `D:zql:339-399`, PR [#6641](https://github.com/rocicorp/mono/pull/6641)):
- **What works:**
  - `zql.record.where(({cmp, json}) => cmp(json('customFields', 'arr'), '>', 50000))`
  - Works across all three execution engines: client in-memory IVM (`M:packages/zql/src/builder/filter.ts:20-37`), server SQLite replica (`M:packages/zqlite/src/query-builder.ts:473-526`), and Postgres `z2s` (PR `#6641`).
  - Supports all comparison operators (`=`, `!=`, `<`, `<=`, `>`, `>=`, `LIKE`, `NOT LIKE`, `ILIKE`, `NOT ILIKE`, `IN`, `NOT IN`, `IS`, `IS NOT`), type-strict semantics (`42 = '42'` is `false`, `true = 1` is `false`), and scalar leaves (`string | number | boolean | null`) (`D:zql:366-399`).
  - Supports `sum()`, `avg()`, `min()`, `max()` over JSON paths (`M:packages/zql/src/query/query.ts:817-898`).

- **What is STILL unsupported in Zero 1.12 / 1.13-dev (verified in source):**
  1. **No `orderBy()` on JSON paths:** `Query.orderBy` only accepts top-level table column names (`M:packages/zql/src/query/query.ts:788-791`), wire AST `Ordering` is `readonly [string, 'asc' | 'desc'][]` (`M:packages/zero-protocol/src/ast.ts:21-29`), and SQLite `orderByToSQL` emits `sql.ident(s[0])` (`M:packages/zqlite/src/query-builder.ts:307-326`). PR `#6641` explicitly states: *"Phases 2 (JSON paths in declared relationships) and 3 (JSON paths in `orderBy`) are proposed ... but not implemented."*
  2. **No `groupBy()` or `distinct()` on JSON columns/paths:** *"neither can group by a JSON column"* (`D:zql:508`). You cannot build a live Kanban board grouped by a JSON custom `select` field using ZQL `groupBy`.
  3. **No SQLite index acceleration on `zero-cache`:**
     - `zqlite` compiles every JSON comparison into a type-gated expression (`M:packages/zqlite/src/query-builder.ts:508-525`):
       ```sql
       (CASE WHEN json_type("custom_fields", '$."arr"') IN ('integer', 'real')
             THEN json_extract("custom_fields", '$."arr"') END) > 50000
       ```
     - Furthermore, `zero-cache` explicitly skips **all Postgres expression indexes** when replicating schema to SQLite: `AND pg_index.indexprs IS NULL` (`M:packages/zero-cache/src/services/change-source/pg/schema/published.ts:199`).
     - Therefore, **no SQLite index can ever accelerate a JSON path filter on `zero-cache`**. Every JSON path filter scans all rows matching the non-JSON B-tree prefix (e.g., all 100,000 rows for `(workspace_id, object_id)`), running `json_type()` + `json_extract()` per row on SQLite.
  4. **No array membership / contains operators:**
     - `D:postgres-support:132-135`: *"⚠️ No ZQL operators for arrays yet: Zero will sync arrays to the client, but there is no support for filtering or joining on array elements yet in ZQL."*
     - Numeric segments in `json('col', 'tags', 0)` only address a **fixed non-negative array index** (`0..2^31-1`, `M:packages/zero-protocol/src/ast.ts:64-78`), and *"You can't compare a whole object or array"* (`D:zql:378`, `M:packages/zql/src/query/query.ts:251-256`). Multi-select fields / tag arrays (`["saas", "enterprise"]`) cannot be filtered with "contains `'enterprise'`" in ZQL.
  5. **No JSON paths in relationships:** Foreign-key links stored inside a JSONB array cannot be joined via `.related()` or `.whereExists()` (PR `#6641`).
  6. **Postgres GIN index footgun on published tables `[INFERENCE]`:**
     - `published.ts:176-211` queries `pg_indexes` + `pg_index` with `pg_index.indexprs IS NULL` and **does not check `pg_am.amname = 'btree'`**. Every matched index is emitted to SQLite via `createLiteIndexStatement` (`Z11:zero-cache/src/db/create.js:29-35`) as `CREATE INDEX ... ON "table" ("col" ASC)`.
     - Creating `CREATE INDEX record_fields_gin ON record USING gin (custom_fields jsonb_path_ops)` on a published table will therefore cause `zero-cache` to create and maintain a **plain SQLite B-tree index on the raw JSON text blob**, wasting replica disk and write CPU while speeding up zero SQLite queries (`Unverified:` exact runtime behavior on PG 18 + `zero-cache` 1.12; if a Postgres-only GIN index is needed for server fallback queries, verify whether an expression form `USING gin ((custom_fields) jsonb_path_ops)` sets `indexprs IS NOT NULL` so `zero-cache` skips it, or place GIN on an unpublished mirror table).

---

## 3. EAV / Typed-Value Tables under Zero IVM & Client IndexedDB at 100k Records

Consider a classic normalized EAV schema: `record` (100k rows) + `record_field_value` (1 row per populated record×field, with typed columns `text_val`, `num_val`, `date_val`, `bool_val`, `option_id`) + `record_link` (arbitrary record-to-record edges).

### 3.1 Row Explosion, Client Memory (`MemorySource`), IndexedDB, and CVR

At 100,000 records with 10–15 populated custom fields each, `record_field_value` holds **1,000,000–1,500,000 rows per workspace** (10–15× amplification).

- **Client-side RAM & Cold Start:**
  - `zero-client` loads **all synced rows from IndexedDB into JS RAM** inside `MemorySource` as `BTreeSet`s via `IVMSourceBranch.applyDiffs` (`Z11:zero-client/src/client/ivm-branch.js:39-46,111-131`, `Z11:zql/src/ivm/memory-source.js:23-42,224-233`).
  - Every distinct client sort/constraint combination lazily builds and retains a **full duplicate `BTreeSet` secondary index in JS RAM** over every synced row of that table (`MemorySource.#getOrCreateIndex`, `Z11:zql/src/ivm/memory-source.js:111-123,244-264`).
  - Official benchmarks:
    - Web cold start (`D:release-notes/1.11:103-124`): **30,255 rows**, 13 queries = **50.5 ms** (M5 Pro).
    - Mobile cold start (`D:release-notes/1.12:144-171`): **180,000 rows**, 21 queries = **678–738 ms** (M5 Pro emulator).
  - `[INFERENCE]` **Unbounded syncing of 100k records (and especially 1.5M EAV rows) to the browser is strictly non-viable.** Even on M5 Pro, 1.5M rows is ~8× the 180k benchmark (~5+ s cold start, hundreds of MB of JS heap, and risk of browser IndexedDB quota failure triggering `onStorageFailure` → RAM-only fallback, `D:connection:256-270`). **Partial sync via `.limit()` + targeted `zero.preload()` (e.g., top 200–1,000 rows per active view/sort) is mandatory for ALL architectures at 100k records** (`D:when-to-use:10-14`, `D:queries:596-613,698-718`).
- **Server-side CVR (`cvr.rows`) on Postgres:**
  - `zero-cache` persists **one Postgres row in `cvr.rows` (with JSONB `rowKey` and `refCounts`) per synced row per active client group** (`Z11:zero-cache/src/services/view-syncer/schema/cvr.js:168-176`).
  - With EAV, even a modest preloaded view of 1,000 records × 15 fields = **16,000 CVR rows per user** (vs 1,000 rows for a flat table) — **16× larger CVR writes, reads, and storage** on PlanetScale PS-5 (10 GB disk).
- **Server-side IVM Memory (`JoinIndexTap`):**
  - Since PR [#6708](https://github.com/rocicorp/mono/pull/6708), `Join` and `FlippedJoin` (`whereExists` / `related`) keep an in-memory parent `JoinIndex` costing **`~180–240 B` per emitted parent row** (`~15–40 MB` per 100k rows), strictly bounded to downstream `limit(N)`. Without `limit(N)`, 3–5 `whereExists` filters over 100k rows on a 1 GB Fly `zero-cache` would burn hundreds of MB per connected client group `[INFERENCE]`.

### 3.2 Multi-Field Filtering (`whereExists` Chains)
- Zero 1.12 cut planning time for 3–5 `whereExists` by **2×–10×** (**0.14–0.36 ms** on M5 Pro, `D:release-notes/1.12:173-215`) and cut hydration CPU for `whereExists` by **1.8×** (`1.035 ms` for top 20 rows, `D:release-notes/1.12:75-102`).
- With composite B-tree indexes on `record_field_value (workspace_id, field_id, num_val, record_id)` (and equivalents for `text_val`, `date_val`, `bool_val`, `option_id`), Zero's planner can flip a selective `whereExists` (`FlippedJoin`, `D:zql:555-591`) to drive from the selective value rows and batch parent lookups with `IN (...)` (`M:packages/zqlite/src/query-builder.ts:251-305`).
- **Weakness:** Low-selectivity filters (e.g., `status != 'archived' AND country = 'US'`, matching 60k of 100k records) combined across 3–5 `whereExists` clauses still probe SQLite repeatedly per candidate row until `limit(N)` is filled. If a hydration exceeds `HydrationCircuitBreaker.timeoutMs`, `zero-cache` aborts the query and rejects it for a 5-minute cooldown (`M:packages/zero-cache/src/services/view-syncer/hydration-circuit-breaker.ts:11-31`).

### 3.3 Sorting by a Custom Field — HARD BLOCKER for EAV
- **ZQL cannot `orderBy()` a related table's column.**
  - `Z11:zero-protocol/src/ast.d.ts:91-95`: *"We don't currently support ordering on anything other than the root query."*
  - Verified still unchanged in `M:packages/zql/src/query/query.ts:788-791` and `M:packages/zero-protocol/src/ast.ts:21-29`.
- **Why inverting the query (`zql.recordFieldValue.where('fieldId', X).orderBy('numVal', 'desc').related('record')`) breaks in production `[INFERENCE]`:**
  1. **Missing / NULL values vanish:** Any record without a row in `record_field_value` for field `X` is silently omitted from the view. Materializing 100,000 empty `NULL` rows every time an admin adds a new custom field creates catastrophic write amplification (100k inserts + 100k WAL events per new field).
  2. **Multi-column sort is impossible:** Sorting by `custom_field_A DESC, custom_field_B ASC` cannot be expressed in ZQL because `A` and `B` live in different rows of `record_field_value`.
  3. **Combining sort + filter on other custom fields degrades severely:** Filtering on custom field `B` while sorting on `A` requires `record_field_value (A) → whereExists('record', r => r.whereExists('fieldValues', B))` (a 2-hop correlated subquery), defeating selectivity and increasing SQLite scan cost.

### 3.4 Relation Traversal (`record_link`)
- Arbitrary record-to-record linking (`record_link (id, workspace_id, link_type_id, source_record_id, target_record_id, created_at)`) is **well-suited to Zero** because link counts are much sparser than EAV field values (typically 1–5 links per record, not 15).
- **Important ZQL caveat:** *"Using `orderBy` or `limit` in a relationship that goes through a junction table (i.e., a many-to-many relationship) is not currently supported and will throw a runtime error. See bug 3527. You can sometimes work around this by making the junction relationship explicit"* (`D:zql:180-189`).
- **Rule for openlangen:** Always model `record_link` as an **explicit** relationship (`record.related('outgoingLinks', l => l.orderBy('createdAt', 'desc').limit(50).related('targetRecord'))`), never an implicit 2-hop junction relationship.

### 3.5 Cmd+K `ILIKE` Search
- `zqlite` compiles `ILIKE` to `lower(col) LIKE lower(?) ESCAPE '\'` using ICU `lower()` (`M:packages/zqlite/src/query-builder.ts:409-432`); client IVM runs JS `toLowerCase()` (`D:zql:230-238`).
- Leading-wildcard `ILIKE '%acme%'` **cannot use a B-tree index in SQLite** (`[INFERENCE]` from SQLite B-tree semantics and `query-builder.ts:428-430`).
- Zero docs explicitly warn against registering a server query on every keystroke (`D:queries:648-660`): use **local-only ZQL** (`useQuery(zql.record.where(...))`) against preloaded rows for instant 0 ms keystroke results, paired with a debounced server query (or oRPC search) for the remaining workspace rows.
- Scanning a flat `record` table's `title` / `search_text` column across ≤100k rows in local NVMe SQLite is a single sequential scan (bounded to the workspace's B-tree range), whereas scanning 1.5M `record_field_value` rows via `whereExists` multiplies scan I/O by 10–15× `[INFERENCE]`.

### 3.6 Optimistic Client-Side Mutators & Bulk Imports
- Custom mutators run atomically on a forked client `IVMSourceBranch` (`Z11:zero-client/src/client/ivm-branch.js:72-91`) and in a single Drizzle `db.transaction` on the server (`docs/research/zero.md:62-96`), so editing 1 EAV row or inserting 10 EAV rows on record creation works optimistically.
- **Hidden cost:** Creating 1 record with 12 custom fields writes **13 Postgres rows, 13 WAL records, 13 SQLite writes, and 13 poke entries**. Importing 10,000 CSV records (MVP 1 requirement) writes **130,000 rows** instead of 10,000 — 13× more WAL volume, 13× more replication stream pressure against `zero-cache`'s 4% heap backpressure buffer (`D:zero-cache-config:166-178`), and 13× higher risk of hitting the 30-second slow-subscriber restart grace period (`D:zero-cache-config:192-203`).

---

## 4. Architecture Options Compared on Zero

All options assume **static Postgres tables** (no per-workspace DDL — see §5.3) and **partial sync** (`limit` + `preload`, never syncing 100k rows unbounded to IndexedDB).

| Criterion (at up to 100k records / workspace) | (a) Unified EAV (`record` + `record_field_value`) | (b) Hybrid Built-ins + EAV Custom Objects/Fields | (c) Fixed Typed-Column Slots (+ JSONB overflow) | (d) JSONB Payload + Zero 1.12 Filters + Postgres Fallback | (e) Extensible Built-ins Only (No Custom Objects) |
|---|---|---|---|---|---|
| **Row count @ 100k records (12 custom fields)** | 1.3M rows (13×) | 100k built-in + 1.2M value rows | **100k rows (1×)** | **100k rows (1×)** | **100k rows (1×)** (with (c) or (d) for custom fields) |
| **Multi-field custom filter in Zero** | `whereExists` chains (works if selective; slow on low-selectivity) | Same as (a) for custom fields; fast for built-in columns | **Flat `AND`/`OR` on 1 table** (indexed for hot slots) | Zero 1.12 `json()` scan (<5k rows); Postgres GIN fallback (100k) | Same as (c) or (d) |
| **Custom-field `orderBy` in Zero** | **BROKEN** (no related `orderBy`; NULLs vanish if inverted) | **BROKEN** for custom fields; native for built-ins | **NATIVE `orderBy` + SQLite B-tree** for all slotted fields | **NO in Zero 1.12** → requires Postgres fallback | Same as (c) or (d) |
| **Custom-field `groupBy` / `sum` / Kanban board** | No (`groupBy` can't cross tables) | Built-ins only | **NATIVE Zero 1.12 `groupBy` / `sum` / `count`** on slots | `sum`/`avg`/`min`/`max` OK; **`groupBy`/`distinct` NO** | Same as (c) or (d) |
| **Multi-select / tag arrays (`CONTAINS`)** | `record_field_value` rows (multiple rows/field) | Same | Small `record_option` junction table (only for multi-selects) | Small `record_option` table OR Postgres GIN fallback | Same |
| **Arbitrary record links** | `record_link` (explicit junction) | `record_link` (polymorphic target or unified ID) | `record_link` (explicit junction) | `record_link` (explicit junction) | `record_link` (explicit junction) |
| **Cmd+K `ILIKE` search** | Poor (1.3M EAV rows) | Good on built-in cols; poor on custom fields | **Fast** (100k rows on `title` + `search_text`) | **Fast** (100k rows on `title` + `search_text`) | **Fast** (100k rows) |
| **Optimistic edit / concurrent field edits** | Field-level (1 row per field), 13× write/WAL fan-out on create | Built-ins 1 row; custom fields N rows | **Field-level (1 column update on 1 row)**; no JSON merge conflict | Full `jsonb` column rewritten in WAL; **needs `jsonb_set` merge on server** | Depends on (c) vs (d) |
| **View switch `<100 ms` & live `<1 s` cross-tab** | Fails on custom sorts & 100k EAV load | Built-ins yes; custom fields fail sort | **YES everywhere** (slotted fields stay 100% inside Zero IVM) | **<5k rows: YES**; **100k custom-sort: 1 RTT (~50–150 ms) for IDs + live Zero cells** | Depends on (c) vs (d) |
| **PS-5 (10 GB, 512 MB) & 1 GB `zero-cache` fit** | **FAILS** (EAV + CVR + WAL bloat) | Strained by EAV custom fields | **STRONG** (1× rows, bounded slot indexes) | **STRONG** (1× rows, minimal SQLite indexes) | **STRONG** |
| **Implementation complexity** | High (complex EAV query builder) | High (two data models + EAV) | Medium (slot allocator + field-to-slot mapper + slot cleanup) | **Low–Medium** (clean JSONB + one oRPC fallback endpoint) | **Lowest** (cuts custom object UI/CRUD, requires amending `docs/plan.md`) |

### Deep-Dive Notes on Each Option `[INFERENCE]`

- **(a) Unified EAV:** Ruled out for 100k scale on Zero. Even ignoring PS-5 disk and `zero-cache` RAM, **ZQL's inability to `orderBy()` a related table** makes custom-field table sorting unworkable without ugly workarounds.
- **(b) Hybrid Typed Built-ins (`person`, `company`, `deal`) + Generic Custom Objects:** Strongly desirable for the **object-table split** — keeping `person`, `company`, `deal` as typed tables preserves clean foreign keys and fast queries for Plays, Unibox, Calendar meetings, and the Deals board (`packages/db/src/schema/app.ts`) — **but (b) must pair with (c) or (d), not EAV**, for custom fields and custom objects.
- **(c) Fixed Typed-Column Slots (e.g., on `person`, `company`, `deal`, and `custom_record`):**
  - Example per table: `s1..s8` (`text`), `n1..n6` (`bigint` or `double precision` for numbers/currency/epoch-ms dates), `b1..b4` (`boolean`), `o1..o4` (`text` option IDs for single-select / status), plus `extra_fields jsonb` for overflow beyond slot limits and `record_option` for multi-select tags.
  - **Postgres storage advantage:** NULL columns occupy only 1 bit in the Postgres tuple NULL bitmap (virtually zero disk/WAL overhead for unused slots).
  - **Index budget discipline (critical for PS-5 & SQLite replica):** Do **not** index all 22 slots blindly — 22 composite B-tree indexes × 100k rows would triple disk and write IOPS. Index only a small hot subset (e.g. `(workspace_id, object_id, n1)`, `(workspace_id, object_id, o1)`, `(workspace_id, object_id, s1)`, or let admins mark up to ~3–5 custom fields as "indexed/sortable" which allocate from the indexed slot pool, while unindexed slots still sort/filter inside Zero via SQLite scan over the `(workspace_id, object_id)` prefix — fast at <10k rows, and optionally routed to Postgres at 100k).
  - **Slot reclamation:** Deleting a custom field marks its slot `draining`, clears the column in a batched background job (`apps/engine`), and returns the slot to the free pool.
- **(d) JSONB Payload (`custom_fields jsonb`) + Zero 1.12 Filters + Server Postgres Fallback:**
  - **Concurrency safety:** A naive `tx.mutate.deal.update({ id, customFields: { ...old, [k]: v } })` overwrites concurrent edits to *different* custom fields from another tab or Kyla/workflow. Server mutators **must** apply key-level updates in Postgres (`jsonb_set` / `custom_fields || $patch::jsonb`) inside `packages/core`, while the client mutator merges optimistically against its local row.
  - **Hybrid "Postgres IDs + Live Zero Rows" pattern for 100k views:** When a view sorts by a custom field (or filters a >5k-row object on JSON/multi-select), an oRPC endpoint queries Postgres (which can use expression/GIN indexes or fast sequential scans) and returns `pageIds: string[]` + `totalCount`. The client immediately binds `useQuery(zql.customRecord.where('id', 'IN', pageIds))`, so **every visible row still updates live in `<1 s` across tabs** and clicking any row opens instantly from Zero! Only list membership/re-ordering on that heavy view refetches on mutation/invalidation.
  - **Zero 1.12 sweet spot:** For 90%+ of founder-led B2B teams (1–20 people, `<5,000` records per object), Zero 1.12's native `cmp(json(...))` filtering works entirely inside Zero with zero fallback needed, and small lists (`<2,000` rows) can even be sorted in JS memory on the client without hitting Postgres!
- **(e) Extensible Built-ins Only (Fallback Gate):**
  - Eliminates the generic `custom_record` table, custom object builder UI, and polymorphic linking complexity. Paired with `label_override` (already built in POC, `packages/db/src/schema/app.ts:79-92`), "Deals → Projects" + custom fields on Deals/People/Companies still delivers Beta milestone 7's *"make this fit us"* demo (`docs/plan.md:111`).
  - However, `docs/plan.md:80` currently commits MVP 1 to *"custom objects and fields"* and demo *"a custom object with five field types filtered live in two tabs"*. Selecting (e) requires explicitly amending `docs/plan.md` in decision #25.

---

## 5. Operational Constraints

### 5.1 PlanetScale PS-5 (`1/16 vCPU`, `512 MB RAM`, `10 GB` EBS, `max_connections = 70`)
- **Hardware envelope:** PS-5 provides `1/16 vCPU`, `512 MB RAM`, and `10 GB` network-attached EBS storage (`$5/mo` single node; `$15/mo` HA 3-node in Beta; PlanetScale Postgres cluster sizing docs, checked 2026-12-05).
- **Disk & RAM ceiling `[INFERENCE]`:**
  - Flat 1-row-per-record tables ((c) or (d)): 100k records × ~1 KB row + indexes ≈ **200–400 MB/workspace** in Postgres + minimal CVR rows. Fits multiple large workspaces comfortably inside 10 GB.
  - EAV ((a)): 1.5M rows + composite B-tree indexes + `cvr.rows` (1 row per synced EAV row per active client group) easily exceeds **1–2+ GB per workspace** and thrashes PS-5's 512 MB RAM page cache.
- **Connection budget (`max_connections = 70`):** Already at **40/70** (`docs/research/zero-planetscale-verification.md:92-107`, `docs/research/zero.md:157`).
  - Note: Zero 1.10+ notes ChangeDB uses at least 5 connections plus 1 per view-syncer (`D:release-notes/1.10:56`), all multiplexed through PlanetScale's `postgres` PgBouncer pool (`default_pool_size = 10`).
  - Any server-side Postgres fallback queries in Option (d) share the app PgBouncer pool (`default_pool_size = 10`). They must be paginated (`LIMIT 100`), indexed, and triggered only when Zero cannot serve the query (e.g., custom-field `orderBy` or large JSON filter), so they don't starve PS-5's `1/16 vCPU`.

### 5.2 Fly `zero-cache` (1 GB RAM Start, 1 vCPU, NVMe `/data/replica.db`)
- **Replica disk & total dataset limit:** Zero recommends total replicated backend datasets `<100 GB` (`D:when-to-use:55-65`). A 10-workspace database at 100k flat records each (~1M rows total, ~1–2 GB SQLite replica) is well within Zero's sweet spot; EAV inflates that to 15M SQLite rows (~10–20 GB replica) and slows initial sync / backups 10–15× `[INFERENCE]`.
- **Memory & backpressure:**
  - Replication backpressure buffer is 4% of `--max-old-space-size` (`D:zero-cache-config:166-178`).
  - Bulk CSV imports (10k–100k rows) **must be batched** (e.g., 500–1,000 records/transaction) in `apps/engine` so WAL spikes do not OOM `zero-cache` or trigger the 30-second slow-subscriber restart (`D:zero-cache-config:192-203`) `[INFERENCE]`.
- **Zero 1.12 RMv2 slot default:** Zero 1.12 turns on `ZERO_UPSTREAM_PG_REPLICATION_SLOT_PER_REPLICA=true` by default, which requires Litestream v5 backups and holds one Postgres slot per running replication-manager (`D:release-notes/1.12:48-58,289`). On single-node Fly without Litestream, set `ZERO_UPSTREAM_PG_REPLICATION_SLOT_PER_REPLICA=false` (does not require a resync).

### 5.3 Postgres 18, `ZERO_APP_PUBLICATIONS`, and `jobs` Role Grants
- **Why per-object / per-workspace dynamic DDL is ruled out:**
  1. Zero requires a static TypeScript `schema.ts` deployed in lockstep with API and clients (`D:schema:545-560`).
  2. PlanetScale's `postgres` role is `NOSUPERUSER`, so `zero_app` is an explicit `CREATE PUBLICATION zero_app FOR TABLE ...` (`packages/db/src/migrations/20261128173945_zero_app_publication/migration.sql`, `docs/research/zero.md:121-125`). Adding tables/columns dynamically requires `ALTER PUBLICATION` + waiting for background backfill (`D:schema:599-621`).
  3. **`jobs` role security contract (`AGENTS.md`, `packages/testing/test/jobs-role.test.ts:209-296`):** Never use `ALTER DEFAULT PRIVILEGES` or `ON ALL TABLES IN SCHEMA`. Every app table must receive explicit `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE ... TO "jobs"` in its migration, enforced by CI. Static tables satisfy this cleanly; dynamic runtime DDL breaks it.
- **Postgres 18 `GENERATED` columns:**
  - Postgres 18 makes `VIRTUAL` the default for `GENERATED ALWAYS AS (...)`, and **virtual generated columns do NOT replicate logically** (`postgresql.org/docs/18`). Only `GENERATED ALWAYS AS (...) STORED` columns replicate in PG 18+ (when `publish_generated_columns = stored` or listed in the publication column list, `D:postgres-support:18`).
  - Because adding a generated column is still a DDL migration, it cannot be used for user-created dynamic fields per workspace — only for fixed app-level columns (e.g., a computed `search_text` column if desired).

### 5.4 Hyperdrive (`apps/engine`) & Self-Host Parity
- All static-table options ((b)+(c), (b)+(d), (e)) use 100% standard Postgres 18 tables + standard Zero 1.12 + standard Drizzle queries — full **self-host parity** in a single `docker-compose.yml` (`ADR 0007`) and full compatibility with `apps/engine` connecting over **Cloudflare Hyperdrive** (`jobs` role) (`docs/research/effect-alchemy-cloudflare-engine.md`).
- Flat 1-row-per-record designs ((c) and (d)) also minimize SQL statements per record in `apps/engine` workflows, enrichment runs, and CSV imports over Hyperdrive.

---

## 6. Unverified Items to Benchmark Before Locking the ADR (Decision #25)

Before finalizing the MVP 1 storage ADR in [#25](https://github.com/statusunknown418/openlangen/issues/25), run a focused benchmark against local Postgres 18 + `zero-cache@1.12` seeded with **100,000 records** (1 workspace) to verify:

1. `Unverified:` **SQLite JSON filter latency at 100k rows on `zero-cache@1.12`:** Measure `cmp(json('customFields', 'arr'), '>', 50000).orderBy('createdAt', 'desc').limit(100)` on a 1 vCPU / 1 GB container — does scanning 100k rows with `json_type()`/`json_extract()` stay under `100 ms`, or at what row threshold (e.g., 5k vs 20k vs 100k) must it switch to Postgres fallback?
2. `Unverified:` **Cmd+K `ILIKE '%foo%'` latency at 100k rows on `zero-cache@1.12`:** Measure `zql.customRecord.where('workspaceId', w).where('title', 'ILIKE', '%acme%').limit(20)` on local SQLite replica vs Postgres trigram (`pg_trgm`) fallback.
3. `Unverified:` **Postgres GIN index replication in `zero-cache@1.12`:** Verify whether `CREATE INDEX ... USING gin (custom_fields jsonb_path_ops)` on a published table creates a useless SQLite B-tree index as `published.ts:176-211` indicates, and whether `USING gin ((custom_fields) jsonb_path_ops)` (expression form) causes `zero-cache` to skip it cleanly via `indexprs IS NOT NULL`.
4. `Unverified:` **Fixed-slot B-tree sort/filter latency & replica disk size at 100k rows:** Measure `custom_record` with ~20 nullable typed slots + 4–6 composite indexes (`workspace_id, object_id, slot_k`) in Postgres 18 (PS-5 disk budget) and SQLite replica (`zero-cache` 1.12 Tier-2 run-buffering, PR `#6680`).
5. `Unverified:` **Batched CSV import WAL throughput:** Measure importing 10,000 flat records in 500-row batches through `zero-cache@1.12` on 1 GB RAM (confirm no OOM, no slow-subscriber restart, and steady replication lag).
