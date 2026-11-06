## Answers (2026-11-05)

Scope: Rocicorp Zero **1.11.4**, `latest` on npm, published 2026-11-04. The `canary` tag is `1.12.0-canary.12` (N). The Docker image is `rocicorp/zero:1.11.4` (D:self-host L26-31). Zero has been GA since March 2026 (D:status L3). Zero isn't in this repo yet: no `@rocicorp/zero` or `drizzle-zero` in any `package.json`.

Sources (fetched 2026-11-05, GET only):
- **D**: Zero docs as markdown, `https://zero.rocicorp.dev/docs/<page>.md`. Line numbers refer to those files; HTML lives at the same path without `.md`. `D:postgres-support` lost its column-type table in the markdown, so that table is cited from the HTML page.
- **Z**: the published `@rocicorp/zero@1.11.4` tarball (`registry.npmjs.org/@rocicorp/zero/-/zero-1.11.4.tgz`). Paths are `out/<pkg>/src/<file>.js:L`, the compiled form of `https://github.com/rocicorp/mono/blob/main/packages/<pkg>/src/<file>.ts`. Line numbers are for the `.js` files.
- **G**: rocicorp/mono commit `e1786f82` ("fix(zero-server): support drizzle rc prepareQuery (#6154)", 2026-06-23), `https://github.com/rocicorp/mono/commit/e1786f82`.
- **DZ**: `https://github.com/rocicorp/drizzle-zero`, branch `beta` at `77c3369` (2026-10-16), plus npm `drizzle-zero` (`latest` 0.21.0, `beta` 1.0.0-beta.1).
- **N**: `https://registry.npmjs.org/<pkg>`.
- **R**: this repo. `node_modules/.bun/drizzle-orm@1.0.0-rc.5+40099843a5ecaff1/node_modules/drizzle-orm` is shortened to `R:drizzle/…`.
- **PS**: PlanetScale. PS1 https://planetscale.com/changelog/event-triggers · PS2 https://planetscale.com/docs/postgres/postgres-compatibility.md · PS3 https://planetscale.com/docs/postgres/connecting/roles.md · PS4 https://planetscale.com/docs/postgres/connecting/pgbouncer.md · PS5 https://planetscale.com/docs/postgres/extensions.md
- **PG**: PostgreSQL 18 docs. PG1 https://www.postgresql.org/docs/18/sql-createpublication.html (Notes) · PG2 https://www.postgresql.org/docs/18/sql-createeventtrigger.html (Notes)
- **F**: https://fly.io/docs/volumes/overview/

| # | Question | Short answer |
|---|---|---|
| 1 | Version and model | **1.11.4**. Mutators and queries are defined in shared code. zero-cache calls our `ZERO_MUTATE_URL` and `ZERO_QUERY_URL` and forwards either the browser's cookies (`*_FORWARD_COOKIES=true`) or the client's `auth` token as `Authorization: Bearer`. `ZERO_ENABLE_CRUD_MUTATIONS=false` rejects legacy CRUD pushes and opens **no** upstream write pool, so `ZERO_UPSTREAM_MAX_CONNS` does nothing. Legacy RLS-style permissions are deprecated but still shipped, and they apply only to legacy ad-hoc queries and CRUD. Enforcement belongs in our endpoints: a `ctx` built from the session, a membership `whereExists` inside each query, and `can()` in server mutators. |
| 2 | Drizzle server mutators | Official: `zeroDrizzle(schema, drizzleDb)` from `@rocicorp/zero/server/adapters/drizzle`, passed as `dbProvider` to `handleMutateRequest`. Each mutation runs in one `db.transaction`. `tx.dbTransaction.wrappedTransaction` **is** the Drizzle tx, so core functions run in the same transaction. Drizzle 1.0 RC support was added in mono#6154 and tested on rc.3; rc.5's signature matches it (unverified at runtime). A thrown error rolls back that mutation. A second transaction then records the error, the client's `.server` promise resolves `{type:'error'}`, and the optimistic change is reverted. |
| 3 | Schema | Generate it with `drizzle-zero` (now in the rocicorp org). Our Drizzle setup uses `defineRelations` (v2), which needs **`drizzle-zero@1.0.0-beta.1`**. That release peers on `drizzle-orm >=1.0.0 <2`, built against `1.0.0-beta.19`, and that range excludes `1.0.0-rc.5`. Types: text and uuid map to `string`; timestamps map to `number` (epoch ms); **numeric maps to a JS `number` via `Number(x)`, so precision is lost**; pg enum maps to `enumeration`; json and jsonb map to `json`. |
| 4 | Publications and DDL | Column-list publications are supported. Changing the **set of publication names** forces a full resync. Changing **contents** (`ALTER PUBLICATION`) is backfilled when event triggers or the manual hook are available, and resets everything otherwise. **PlanetScale announced event-trigger support on 2025-08-28** ("No additional configuration is required"), even though the `postgres` role is `NOSUPERUSER`. The POC should check `pg_event_trigger` for `zero_ddl_start_0`. Manual hooks: set `ddlDetection = true`, then call `SELECT zero_0.update_schemas()` inside the migration transaction. |
| 5 | Connections and deployment | Upstream must be direct. The CVR and change DBs go through the pooler; PlanetScale's pooler is transaction-only, and Zero tells PlanetScale users to use it. The change DB pool is **hard-coded at 5**. CVR uses `ZERO_CVR_MAX_CONNS` plus 1 for the purger. Zero asks for `max_connections` ≥ 100 and states no memory minimum; its examples use 2 GB. On Fly, mount a volume at `/data` and set `ZERO_REPLICA_FILE=/data/replica.db`; Litestream is optional for a single node. A restart does a full re-copy **only** if the replica file is gone (and no backup restores it), the slot is missing or invalidated, the publications changed, a schema change happened in degraded mode, or the replica is corrupt. |
| 6 | Latency | Zero publishes no mutation-to-other-client number. Measure it with two Node or Bun clients (`kvStore:'mem'`) and with the `zero_sync_e2e_serving_lag` and `zero_replication_total_lag` metrics. |
| 7 | Client and revocation | React: `ZeroProvider`, `useQuery`, `useSuspenseQuery`, `useZero`, `useConnectionState`. Zero runs in Node or Bun with `kvStore:'mem'`; it falls back to memory automatically when IndexedDB is missing. Tests must use token auth. Refresh a token with `zero.connection.connect({auth})`. zero-cache calls `/query` on every (re)connect or hydration (5 s cache), on new queries, and every **300 s** (revalidate and retransform). It does **not** call it on pokes. No server API exists to kick a connection. Cut-off happens through a membership check inside ZQL (immediate), a 403 from `/mutate` on the next write, or a lowered `ZERO_AUTH_REVALIDATE_INTERVAL_SECONDS`. |

**Corrections to `docs/plan.md` (POC setup) and to `docs/research/zero-planetscale-verification.md`:**
- `ZERO_UPSTREAM_MAX_CONNS=1` has no effect while CRUD is disabled (see §5).
- The change DB uses 5 connections, which the earlier research reported as "Not found".
- "changing it later forces a re-sync" is true for the list of publication names and for any change in degraded mode. It isn't true for `ALTER PUBLICATION` when triggers or the hook are in place (§4).
- Event triggers on PlanetScale: PS1 contradicts the earlier inference that they can't be created there (§4).
- Exit test 6 ("publication contains no Better Auth table") conflicts with "display columns for members and workspaces". `member` and `organization` **are** Better Auth tables (`R:packages/db/src/schema/auth.ts` L83-104). Either narrow the test to session, account and verification, or mirror those columns into app tables.
- `R:packages/auth/src/index.ts` L28-31 sets `cookieCache` to 1 day. Zero endpoints must not trust it (§7).

---

### 1. Version and model

**Version.** `dist-tags`: `{latest: '1.11.4', canary: '1.12.0-canary.12', head: '1.12.0-head-…'}`. 1.11.4 was published 2026-11-04 (N:`@rocicorp/zero`). "Zero 1.11 clients cannot connect to an older server", so deploy zero-cache first (D:release-notes/1.11 L9). "Servers are compatible with any client of same major version, and with clients one major version back" (D:self-host L788-803).

**Mutators.** "When a mutator is invoked, it initially runs on the client… In the background, Zero sends a *mutation*… to your server's push endpoint… executing the server-side mutator in a transaction against your database and recording the fact that the mutation ran" (D:mutators L41-49). The server implementation can differ: "the server can add extra checks to enforce permissions" (L37-39). Server-only overrides: `defineMutators(sharedMutators, {...})` or `tx.location === 'server'` (L879-938).

**Queries.** "the name and arguments for the query are sent to zero-cache. Zero-cache calls the `queries` endpoint on your server to get the ZQL… Zero-cache then runs this ZQL against the server-side data" (D:queries L32-46). The server copy "can add extra filters to enforce permissions that the client query does not" (L28-30).

**How auth reaches our endpoints.**
- Cookies: set `ZERO_QUERY_FORWARD_COOKIES=true` and `ZERO_MUTATE_FORWARD_COOKIES=true` (both default `false`, D:zero-cache-config L425-429, L529-533). "Zero-cache will then forward all cookies sent to `cacheURL`… in the normal HTTP `Cookie` header" (D:auth L159-168).
  - zero-cache captures the cookie from the WebSocket upgrade request (`httpCookie: headers.cookie`, Z:out/zero-cache/src/workers/connect-params.js:45), so a cookie that changes later is only seen after a reconnect [INFERENCE].
  - Production: run zero-cache on a subdomain and set the cookie `Domain` to the root domain. "For Better Auth, this is done with the `crossSubDomainCookies` feature." Never `SameSite=None`, because of the CSWSH risk (D:auth L233-246).
- Token: `<ZeroProvider auth={token}>` / `new Zero({auth})` is forwarded "in an `Authorization: Bearer <token>` header" (D:auth L248-288). The client carries it in `Sec-WebSocket-Protocol` (Z:out/zero-client/src/client/zero.js:1559-1572).
- Our endpoint authenticates, builds `ctx`, and passes `userID: session.user.id` to `handleQueryRequest` / `handleMutateRequest` (D:auth L353-639). That `userID` "lets Zero enforce that only tabs belonging to the same user can be in the same client group" (L641-645).
- Optional `ZERO_MUTATE_API_KEY` / `ZERO_QUERY_API_KEY` are sent as `X-Api-Key`, which proves the caller is zero-cache (D:zero-cache-config L399-403, L503-507).

**`ZERO_ENABLE_CRUD_MUTATIONS=false`.** "Enables support for legacy CRUD mutations. When this is `false`, view-syncers do not connect to the upstream database for CRUD writes, and push messages with CRUD mutations return an error response." Default `true` (D:zero-cache-config L203-207). In code, the sync worker creates no upstream pool: `upstreamDB = enableCrudMutations && upstream.type === "pg" ? connectPgClient(…max: upstream.maxConnsPerWorker) : void 0` (Z:out/zero-cache/src/server/syncer.js:78). The "insufficient upstream connections" startup check is also skipped (`if (config.enableCrudMutations && config.upstream.maxConns < numSyncers) throw`, Z:out/zero-cache/src/server/main.js:30). The client side pairs with schema option `enableLegacyMutators` (D:deprecated/crud-mutators L7-12); `drizzle-zero` leaves it off unless `--enable-legacy-mutators` is passed (DZ README). Also keep `ZERO_ALLOW_LEGACY_QUERIES=false` (the default), which rejects client-sent ASTs (D:zero-cache-config L27-33).

**Legacy permissions.** Still shipped but deprecated: "RLS Permissions (Deprecated)… It will be removed in a future release" (D:deprecated/rls-permissions L1-3). The `zero-deploy-permissions` binary still exists (Z:package.json `bin`). They apply only to non-custom queries: the view-syncer sends custom/named queries to `ZERO_QUERY_URL`, and only `otherQueries` go through `transformAndHashQuery(…currentPermissions()…)` (Z:out/zero-cache/src/services/view-syncer/view-syncer.js:985-1002). The current docs say: "Zero does not have (or need) a first-class permission system like RLS. Instead, you implement permissions by authenticating the user in your queries and mutators endpoints" (D:auth L730-734).

**Recommended enforcement for "member of workspace W with role X".**
- Reads are "filter-based… return a query that matches no rows instead of throwing" (D:auth L776-790). The documented pattern for shared rows is `exists('sharedWith', q => q.where('userID', ctx.id))` (L750-762).
- [INFERENCE] Apply the same pattern to membership. Every query filters `workspaceId = W` **and** `whereExists('workspace', w => w.whereExists('members', m => m.where('userId', ctx.userID)))` (role-gated reads add `.where('role', 'IN', [...])`). Because that check runs inside IVM against the replicated `member` rows, deleting the member row drops the rows from the user's view without any endpoint call. It requires `member(user_id, organization_id, role)` in the publication.
- Writes: "mutators are just normal TypeScript functions that run server-side" (D:mutators L1087-1091). The server mutator calls our `packages/core` function, which runs `can()`, and throws on refusal (D:auth L815-838 pattern). The client copy may skip the check or approximate it.
- Context is not trusted from the client: "Mutator parameters are supplied by the client… unsuitable for credentials" (D:mutators L233-237).

### 2. Server mutators with Drizzle (node-postgres, drizzle-orm 1.0 RC)

**Official adapter** (D:server-zql L17-37):
```ts
import {zeroDrizzle} from '@rocicorp/zero/server/adapters/drizzle'
export const dbProvider = zeroDrizzle(schema, drizzleClient) // optional 3rd arg {isolationLevel}
```
- Implementation: `DrizzleConnection.transaction(fn)` calls `this.#drizzle.transaction(drizzleTx => fn(new DrizzleInternalTransaction(drizzleTx)), {isolationLevel}?)`, and `wrappedTransaction = drizzleTx` (Z:out/zero-server/src/adapters/drizzle.js:14-23).
- ZQL reads and writes through `tx.mutate`/`tx.run` use the same Drizzle session (`runDrizzleQuery(this.wrappedTransaction._.session, …)`, L27-29).
- Isolation levels: `'read committed' | 'repeatable read' | 'serializable'` (D:server-zql L247-263).
- `tx.retryOn(pred)` re-runs a mutator in a fresh transaction, at most 5 runs per mutation (D:mutators L791-844).
- Note: "`ZQLDatabase` currently does a read of your postgres schema before every transaction" (D:server-zql L11).

**Drizzle 1.0 RC.**
- Mono PR #6154 "Updates the Zero Drizzle adapter to support both `drizzle-orm@0.45.x` and the `drizzle-orm@1.0.0-rc` `prepareQuery` signature… Also temporarily verified against `drizzle-orm@1.0.0-rc.3`… RC constructor form: `drizzle({client})`" (G). mono itself still pins `drizzle-orm ^0.45.2` in `packages/zero-server/package.json`, so CI does not test the RC.
- Detection: `session.prepareQuery.length < 7 ? session.prepareQuery(query, "objects", undefined, undefined) : <0.45 form>` (Z:…/adapters/drizzle.js:36).
- Our rc.5: `NodePgSession.prepareQuery(query, mode, name, mapper, queryMetadata, cacheConfig)` has 6 parameters, so it takes the RC branch (R:drizzle/node-postgres/session.js:40). `db._ = {relations, session}` exists (R:drizzle/pg-core/async/db.js:30-33). `transaction(transaction, config)` exists (R:drizzle/node-postgres/session.js:52).
- Our client is built with `drizzle({ relations, client: pool })` on node-postgres (R:packages/db/src/index.ts:1-20).
- Verdict: compatible by inspection, not run [INFERENCE]. The arity sniff breaks if Drizzle adds a 7th parameter, so pin Drizzle and smoke-test on every Drizzle bump.

**Calling shared domain code in the same transaction.** "Within your mutators, you can access the underlying transaction via `tx.dbTransaction.wrappedTransaction`" (D:server-zql L145-163). Type it with `ServerTransaction<Schema, DrizzleTransaction<typeof db>>` (Z:out/zero-server/src/adapters/drizzle.d.ts:47). So:
```ts
moveDeal: defineMutator(argsSchema, async ({tx, ctx, args}) => {
  if (tx.location === 'server') return core.deals.move(tx.dbTransaction.wrappedTransaction, ctx.actor, args) // can() + audit row inside
  await tx.mutate.deal.update({id: args.id, stageId: args.stageId})           // optimistic client copy
})
```
- In the same transaction, `handleMutateRequest` bumps `zero_0.clients."lastMutationID"` and writes `zero_0.mutations` (Z:out/zero-server/src/zql-database.js:30-52). The DB role used by `/mutate` therefore needs write access to the `zero_0` schema [INFERENCE from the SQL].
- Side effects outside the DB (Hatchet triggers, email) belong in a transactional outbox: "writing notifications to an `outbox` table as part of your mutator, then processing that table periodically" (D:mutators L1125-1127).

**Errors and rollback.**
- "The `handleMutateRequest` function skips any mutations that throw… The optimistic mutation on the client will be reverted" (D:mutators L724-742).
- In code: on an application error the mutator's transaction rolls back, then `#transactImpl` runs a second transaction without the mutator. That transaction still advances `lastMutationID` and calls `writeMutationResult(makeAppErrorResponse(…))` (Z:out/zero-server/src/process-mutations.js:276-313).
- The client sees it through `const r = await zero.mutate(...).server; if (r.type === 'error') …` (D:mutators L996-1035). The error message travels to the client, so don't put internals in it [INFERENCE].
- Endpoint-level HTTP errors: "Responses other than 200, 401, or 403 enter the error state. `zero-cache` will retry on `5xx` up to four times." A 401/403 puts the client into `needs-auth`, and queued mutations retry after `connect()` (D:mutators L785-787).

### 3. Schema

- **Generator.** "If you use Drizzle or Prisma ORM, you can generate `schema.ts` with `drizzle-zero`" (D:schema L12-44). The repo moved to `github.com/rocicorp/drizzle-zero` (N:drizzle-zero `repository`).
  - `latest` 0.21.0 (2026-10-09) peers on `drizzle-orm >=0.36.0` and is built on `^0.45.2`.
  - `beta` 1.0.0-beta.1 (2026-07-13) says "`drizzle-zero` now targets Drizzle beta relations only" and uses `defineRelations` (DZ:`beta` README L7-41). It peers on `drizzle-orm >=1.0.0 <2`, `@rocicorp/zero` (any), with devDependency `drizzle-orm 1.0.0-beta.19` (DZ:`beta` package.json L59-99).
  - We use `defineRelations` / `defineRelationsPart` (R:packages/db/src/relations.ts:1-8, schema/auth.ts:128), so **beta.1 is the matching line**. Under semver, `>=1.0.0` excludes `1.0.0-rc.5`, so expect a peer warning. It was never published against an RC, so verify `bunx drizzle-zero generate` in the POC [INFERENCE].
  - `drizzle-zero.config.ts` limits generation to chosen tables and columns (DZ README "Customize with drizzle-zero.config.ts"). Use it so the Zero schema matches the publication.
  - It warns on columns with DB defaults ("the Zero client will not be able to use… Set the value with mutators instead", DZ:`beta` src/tables.ts:276-284). Zero itself: "there currently is no way to use [defaults] from a Zero app" (D:postgres-support L30-34). So mutators set `id`, `createdAt` and `updatedAt` explicitly.
- **Type map** (HTML table at https://zero.rocicorp.dev/docs/postgres-support#column-types; DZ:`beta` src/drizzle-to-zero.ts:22-37, 65-88):

| Postgres | Zero | TS | Note |
|---|---|---|---|
| `text`, `varchar`, `char`, `uuid` | `string()` | `string` | Prefixed cuid2 text IDs are fine. Client-generated random IDs are recommended (D:postgres-support L36-48). |
| `timestamp`, `timestamptz`, `date`, `time` | `number()` | `number` (epoch ms) | `timestampToFpMillis` (Z:out/zero-cache/src/types/pg.js:12-37) |
| `numeric` | `number()` | `number` | `parse: (x) => Number(x)` (Z:…/types/pg.js:143-148); "All numeric types → number". **Amounts: store integer minor units (`bigint`/`integer`) or text, not `numeric` with decimals** [INFERENCE]. |
| pg `enum` | `enumeration<T>()` | `T` | D:schema L162-176 |
| `json`, `jsonb` | `json<T>()` | `JSONValue`/`T` | D:schema L178-192. ZQL has no JSON filters yet (D:status "Soon"). |
| arrays | `json<U[]>` | `V[]` | "No ZQL operators for arrays yet" (D:postgres-support L22) |

- Every synced table needs a primary key or a unique index (D:postgres-support L50-54). Names must match `/^[A-Za-z_]+[A-Za-z0-9_-]*$/` (L7-10). Unsupported types are dropped with a startup warning (L24).

### 4. Publications, replica identity, event triggers

- **`ZERO_APP_PUBLICATIONS`**: "Postgres PUBLICATIONs that define the tables and columns to replicate." The default is `_{app-id}_public_0 FOR TABLES IN SCHEMA public`. "Note that changing the set of publications will result in resyncing the replica… To change the set of publications without disrupting an existing app, a new app should be created" (D:zero-cache-config L51-73). Zero enforces this: "Requested publications [...] do not match configured publications" leads to `AutoResetSignal` (Z:out/zero-cache/src/services/change-source/pg/change-source-init.js:288-294).
- **Column lists: supported.** "To limit which tables or columns are replicated… `CREATE PUBLICATION zero_data FOR TABLE users (col1, col2, col3, ...), issues, comments;`" (D:postgres-support L60-70). Zero reads `pg_publication_tables.attnames` (Z:…/pg/schema/published.js:41-44).
  - PG rules: column lists can't be combined with `FOR TABLES IN SCHEMA`. `FOR ALL TABLES` and `FOR TABLES IN SCHEMA` "require the invoking user to be a superuser"; a plain table list requires table ownership (PG1). PlanetScale's `postgres` is `NOSUPERUSER` (PS3 L19-23), so **create an explicit `FOR TABLE …` publication yourself**, because Zero's default publication would need superuser [INFERENCE].
  - Indexes are copied to the replica only when all of their columns are published (published.js:134). Keep join and filter columns such as `member.organization_id` and `member.user_id` in the list.
- **Changing contents, not names.** With event triggers, `ALTER PUBLICATION` is a tracked DDL tag (Z:…/pg/schema/ddl.js `TAGS`, L300-305). Without them, the manual hook or `COMMENT ON PUBLICATION` "causes Zero to backfill existing rows for tables or columns newly added to the publication" (D:connecting-to-postgres L260-267; D:schema L599-609). A backfilled column stays hidden until it is complete; check `SELECT * FROM "<app>/cdc"."backfilling"` (D:schema L607-621).
- **Replica identity.**
  - PG: "Any column list must include the REPLICA IDENTITY columns in order for UPDATE or DELETE operations to be published" (PG1).
  - Zero rejects `REPLICA IDENTITY NOTHING` and an index identity without columns, and warns on tables without a PK (Z:…/pg/schema/validation.js:8-10).
  - For PK-less tables with a non-null unique index, Zero itself runs `ALTER TABLE … REPLICA IDENTITY USING INDEX` (Z:…/pg/schema/shard.js:457-480). The default identity (the PK) is enough when the PK is in the column list.
- **With event triggers:** "Zero uses Postgres 'Event Triggers' when possible to implement high-quality, efficient schema migration" (D:connecting-to-postgres L21-23). Zero creates `zero_ddl_start_0` and `zero_ddl_end_0` (Z:…/pg/schema/ddl.js:76-78, 307-321) and sets `"ddlDetection" = true` (shard.js:213).
- **Without them (degraded mode).**
  - "any schema change triggers a full reset of all server-side and client-side state. For small databases (< 10GB) this can be OK" (D:connecting-to-postgres L25-27).
  - In code, when trigger creation fails with insufficient privilege, Zero logs "Unable to create event triggers… Proceeding in degraded mode: schema changes will halt replication, requiring the replica to be reset (manually or with --auto-reset)" (Z:…/pg/schema/shard.js:439-449).
  - On each relation message it compares the published schema with the initial snapshot and throws `MissingEventTriggerSupport` on any difference (Z:…/pg/change-source.js:857-881). `ZERO_AUTO_RESET` (default `true`) then wipes and resyncs (D:zero-cache-config L97-101; Z:…/change-streamer/schema/tables.js:97-98).
  - [INFERENCE] Only changes to **published** tables trip this, so a migration that touches only Better Auth tables does not reset Zero.
- **PlanetScale.**
  - PS1 (2025-08-28): "We now support Postgres event triggers… No additional configuration is required. Simply create your event triggers using standard PostgreSQL syntax."
  - Vanilla PG says "Only superusers can create event triggers" (PG2), while PlanetScale gives "No SUPERUSER access… The default role has near-superuser capabilities" (PS2 L61-65). The extension list includes `pg_pscale_utils`, "Utility extension to handle superuser actions in PlanetScale Postgres" (PS5 L311). The exact mechanism isn't documented [INFERENCE].
  - Zero's PlanetScale section is silent on this (D:connecting-to-postgres L84-146).
  - **POC check:** look in the zero-cache startup log for the degraded-mode warning above, and run `SELECT evtname FROM pg_event_trigger WHERE evtname LIKE 'zero_ddl_%';`.
- **Manual hooks:** "first opt into manual DDL detection… `UPDATE zero_0."shardConfig" SET "ddlDetection" = true;` Then call `SELECT zero_0.update_schemas();`… after the DDL statements but before any dependent data changes… wrap the DDL and the `update_schemas()` call in a single transaction" (D:connecting-to-postgres L234-258). Caveat from code: once `ddlDetection` is true, a later trigger-setup failure throws instead of degrading (`if (ddlDetection) throw e;`, shard.js:446). Set it only after Zero's first sync [INFERENCE].

### 5. Connections and deployment

| Setting | Behaviour | Source |
|---|---|---|
| `ZERO_UPSTREAM_DB` | Must be direct: "This *must* be a direct connection (not via pgbouncer)". Carries the replication stream ("one connection for the replication stream"), the initial-sync copy workers, and slot/lock sessions (session-level `pg_advisory_lock` in replication-slots.js:185). | D:self-host L51-53; D:zero-cache-config L653; D:connecting-to-postgres L96 |
| `ZERO_UPSTREAM_MAX_CONNS` (default 20) | "for committing mutations" (CRUD). With `ENABLE_CRUD_MUTATIONS=false`, no pool is created and the check is skipped. | Z:server/syncer.js:78, server/main.js:30 |
| `ZERO_CVR_DB` / `ZERO_CVR_MAX_CONNS` (default 30) | Pooled. Split per sync worker; must be ≥1 per worker; plus 1 for the CVR purger. | D:zero-cache-config L159-191; Z:server/syncer.js:77, server/main.js:31, server/reaper.js:31 |
| `ZERO_CHANGE_DB` | Pooled. Pool is fixed at `{ max: 5 }`. `ZERO_CHANGE_MAX_CONNS` "is deprecated and no longer controls change database connection usage". | Z:server/change-streamer.js:55; D:zero-cache-config L723-727 |
| `ZERO_INITIAL_SYNC_TABLE_COPY_WORKERS` (default 5) | "Each worker uses a database connection… buffers up to (approximately) 10 MB". Initial sync and backfill only. | D:zero-cache-config L222-226 |
| `ZERO_NUM_SYNC_WORKERS` | Unset means `max(1, availableParallelism() - 1)`, so 1 on a 1-vCPU Fly machine. | D:zero-cache-config L457-461 |

- **Pool mode.** For PlanetScale: "use pooled URLs for `ZERO_CVR_DB`, `ZERO_CHANGE_DB`, and your API" (D:connecting-to-postgres L94-96). "PlanetScale-managed PgBouncers operate in transaction pooling mode only" (PS4 L197). For Supabase, Zero prefers the **session** pooler: "The transaction pooler can break prepared statements… `26000 prepared statement ... does not exist`" (D:connecting-to-postgres L194).
  - zero-cache's postgres.js clients don't disable named prepared statements (Z:out/zero-cache/src/types/pg.js:235-246). PlanetScale's PgBouncer tracks them: `max_prepared_statements` "Default: `200`" (PS4 L156, L211).
  - Its change-DB migrations use `pg_advisory_xact_lock`, which is transaction-scoped (Z:out/zero-cache/src/db/migration.js:21). So **transaction mode on PlanetScale is the documented path** [INFERENCE that it works; the POC confirms].
- **Plan's 40-of-70 budget.** Zero's own connections to the `postgres` pool are 10 (CVR) + 1 (purger) + 5 (change) = **16 client connections against a PgBouncer pool of 10**. PgBouncer queues the excess rather than opening more server connections [INFERENCE]. Consider `ZERO_CVR_MAX_CONNS=4`. The upstream pool is 0, not 1.
- **`max_connections`:** "Change `max_connections` to at least 100. The default is 25, which is too low for Zero in most configurations" (D:connecting-to-postgres L90-92).
- **Memory.** No minimum is stated.
  - The examples give single-node SST `cpu: '1 vCPU', memory: '2 GB'` and multi-node 4 GB (D:self-host L150-151, L515). The Fly example sets no `[[vm]]` (L88-124).
  - Memory knobs: the back-pressure buffer is 4% of `--max-old-space-size` (D:zero-cache-config L109-119); initial sync takes ~10 MB per copy worker (L224); Litestream "could run out of memory in small containers", with concurrency now scaled to memory (D:release-notes/1.11 L100).
  - The image sets no heap flag (mono `packages/zero/Dockerfile` L119-137).
  - 1 GB is untested by Zero. Watch Fly memory metrics and `/statz` [INFERENCE].
- **Fly single node.**
  - Zero's `fly.toml`: `kill_timeout = 300`, `auto_stop_machines = "off"`, `min_machines_running = 1`, a `/keepalive` check with `grace_period = "10m"`, `[mounts] source = "zero_data" destination = "/data"`, `ZERO_REPLICA_FILE = "/data/replica.db"`, and `ZERO_ENABLE_CRUD_MUTATIONS = "false"` (D:self-host L88-124). Allow a long startup and shutdown grace period (L724-726).
  - Litestream: `ZERO_LITESTREAM_BACKUP_URL` is "required on the replication-manager" for multi-node; "in single-node deployments it is optional". Use a trailing `/` for v5, and `ZERO_LITESTREAM_ENDPOINT` for R2 (D:zero-cache-config L238-254).
  - A Fly volume lives on one machine's NVMe: "if that drive fails, then the data is lost… Fly.io takes daily snapshots" (F). Without Litestream, a host loss means a full initial sync.
- **Restart: resume vs full re-copy.**
  - Resume: the replica file exists, the slot exists, and the publications are unchanged. The change source restarts from the slot or replica watermark (Z:…/pg/change-source-init.js:36-60).
  - Full re-copy happens when any of these holds:
    1. `ZERO_REPLICA_FILE` doesn't exist: `isInitialSync = !existsSync(dbPath)` (Z:…/change-source/common/replica-schema.js:11-13). "If the replica is missing or a litestream restore fails, the replication-manager will resync" (D:self-host L728-730). A missing volume mount causes exactly this.
    2. The slot is missing (e.g. a failover without failover slots, D:connecting-to-postgres L98-102) or invalidated by `max_slot_wal_keep_size` (change-source-init.js:282, 297-301).
    3. The publications changed (L288-294).
    4. A schema change arrived in degraded mode with auto-reset on (§4).
    5. The replica is corrupt (replica-schema.js:35-38), or a Zero upgrade requires a replica or shard schema reset (replica-schema.js:84-87, pg/schema/init.js:24).
  - Separately, a purged CVR (inactive for more than 168 h) makes that *client* resync, not the server (D:zero-cache-config L165-171).
  - On a normal restart the server reports ready only after replication lag drops below 1000 ms, waiting at most 10 min (L581-595).

### 6. Latency

- No figure is published.
  - The docs say local writes are "almost always < 1 frame" (D:mutators L965).
  - Lag reporting: "For PostgreSQL 17+, lag measurements accurately reflect committed write latency (single-digit milliseconds)" (D:zero-cache-config L603).
  - The chain to another client is: our `/mutate` (Vercel region) → PlanetScale commit → logical replication → replica → IVM → poke. [INFERENCE] The API hop and region placement dominate, so co-locate Fly, Vercel functions and PlanetScale ("all services should be colocated", D:self-host L758).
- How to measure:
  1. Server side, from OTel: `zero_sync_e2e_serving_lag`, "Completion latency from the upstream transaction commit through ViewSyncer output", plus `zero_replication_total_lag` (D:otel L139-141, L183-189). The histograms need native-histogram support (L98).
  2. End to end, in the exit test [INFERENCE]: run two `Zero` clients in Bun (§7). Client B runs `queries.deals.byPipeline(id).materialize().addListener(...)`. Client A records `t0`, then calls `zero.mutate(mutators.deal.move(...))`. Measure `t1 - t0` when B's listener sees the new `stageId`. `await write.server` on A gives the separate push round trip (D:mutators L996-1033). Repeat about 50 times and report p50/p95 against the 1 s target.

### 7. Client and revocation

- **React.** `ZeroProvider` (`userID`, `auth`, `context`); `useQuery` → `[rows, result]` with `result.type === 'error'`; `useSuspenseQuery`; `useZero` (D:react L60-109; D:queries L781-799). Connection state: `useConnectionState()` gives `connecting | connected | disconnected | error | needs-auth | closed`. Writes are rejected in `disconnected`, `error` and `needs-auth` (D:connection L109-121; D:auth L684).
- **Node or Bun tests.**
  - `kvStore?: 'mem' | 'idb' | StoreProvider`, where "'mem'… the data is not persisted" (Z:out/zero-client/src/client/options.d.ts:290-303). Without IndexedDB the client logs "Falling back to memory storage" (Z:…/zero.js:246-252).
  - It needs a global `WebSocket` (`mustGetBrowserGlobal("WebSocket")`, zero.js:1552); Bun and Node 22+ provide one [INFERENCE].
  - The client sends credentials only as the `auth` token, never custom headers or cookies on the socket (zero.js:1559-1572). So **test clients need token auth**, and our `/query` and `/mutate` must accept `Authorization: Bearer`, e.g. via Better Auth's `bearer` plugin, which isn't configured today [INFERENCE].
- **Token refresh.** "`await zero.connection.connect({auth: nextToken})`… refreshes server-side auth context and re-transforms queries without reconnecting". When the user changes, recreate `Zero` (D:auth L647-658). `ZeroProvider` does this when `auth` changes (D:connection L210). For cookies, refresh the cookie, then call `zero.connection.connect()` (D:auth L680).
- **When zero-cache calls `/query`:**
  - On every connect or reconnect hydration, and when the query set changes (`customQueryTransformer.transform(connCtx, …)`, Z:…/view-syncer.js:992, 1202). Results are cached for 5 s, keyed by "auth, userID, forwarded cookies, origin, custom headers, target URL, and the query hash" (Z:out/zero-cache/src/custom-queries/transform-query.js:30-44).
  - Every `ZERO_AUTH_REVALIDATE_INTERVAL_SECONDS` (default **300**), as an empty validation request per live connection: "If your query endpoint rejects that auth with a 401/403, the connection is disconnected" (D:zero-cache-config L75-83; view-syncer.js:2084).
  - Every `ZERO_AUTH_RETRANSFORM_INTERVAL_SECONDS` (default 300), as a full re-transform per client group, "useful when your query endpoint generates different ZQL based on… roles, organization membership" (L85-95).
  - **Not on pokes.** Row changes advance existing pipelines through IVM (D:queries L44).
- **Forcing a cut-off.** zero-cache has no admin endpoint to drop a user's connection. Its HTTP routes are `/`, `/keepalive`, `/statz`, `/plannerz`, `/heapz`, `/profz` and `/profrmz` (Z:out/zero-cache/src/server/runner/zero-dispatcher.js:14-18; services/http-service.js:37-41). Options, fastest first:
  1. Membership inside the ZQL (§1). Deleting the `member` row removes the workspace rows from the user's synced view at replication speed, with no endpoint call [INFERENCE].
  2. `/mutate` checks membership from the DB on every push. The next write is refused: a 403 at the endpoint level puts the client into `needs-auth`, while a throw inside the mutator refuses just that write (D:mutators L724-787).
  3. Lower `ZERO_AUTH_REVALIDATE_INTERVAL_SECONDS` (e.g. 30) to bound how long an open socket survives a dead session, and lower `…_RETRANSFORM_…` to bound stale query shapes.
  4. The client watches its own membership row and calls `zero.delete()`, which "immediately closes the Zero instance and deletes all data from the browser's IndexedDB" (D:auth L901-913) [INFERENCE].
- **Better Auth caveat.** `cookieCache` is enabled with `maxAge` of 1 day (R:packages/auth/src/index.ts:28-31). `getSession` honours `disableCookieCache` (R:node_modules/.bun/better-auth@1.7.12+417c45b71ffe198b/node_modules/better-auth/dist/api/routes/session.mjs:48). In `/query` and `/mutate`, call `auth.api.getSession({headers, query: {disableCookieCache: true}})` and read membership from the DB, or revocations lag by up to a day [INFERENCE].
