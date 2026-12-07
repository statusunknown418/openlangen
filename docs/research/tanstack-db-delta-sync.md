# TanStack DB `1.0.0-rc` Delta-Sync Research: Persistence, Multi-Tab Coordination, Optimistic Mutations, On-Demand 100k Views & SSR

Checked `2026-12-07` for Wayfinder research ticket [#29](https://github.com/statusunknown418/openlangen/issues/29) (supporting the Candidate 6 evaluation in [#25](https://github.com/statusunknown418/openlangen/issues/25) / [sync-engine-alternatives-zero-vs-cloudflare.md](sync-engine-alternatives-zero-vs-cloudflare.md)).

Verifies how **TanStack DB `1.0.0-rc.1.7`** actually behaves in primary source code, official docs, npm registry metadata, and our `apps/web` stack (`react@19.3.1`, `@tanstack/react-start@1.169.4`, `@tanstack/react-router@1.170.46`, `@tanstack/react-query@5.105.3`, `vite@8.3.5`) for a Linear-style Postgres 18 delta-sync client.

**Source discipline.** Primary sources only: [`TanStack/db`](https://github.com/TanStack/db) source and docs at commit `eac952d18b4f6954c272a0544d9cc3c845ffdaa7` (`2026-12-01`), npm registry metadata (`registry.npmjs.org/@tanstack/db`, checked `2026-12-07`), and local repository files (`apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/src/router.tsx`). Analytical synthesis is marked `[INFERENCE]`; behaviors requiring browser/build verification in the spike are explicitly marked `Unverified:`.

---

## Executive Summary: Six Major Primary-Source Findings That Change the Design

Re-verifying Candidate 6's assumptions directly against `TanStack/db` source uncovered **six concrete architectural surprises** that directly affect implementation:

| # | Earlier Assumption | Verified `TanStack/db@1.0.0-rc.1.7` Reality | Architectural Impact `[INFERENCE]` |
|---|---|---|---|
| **1** | Use TanStack DB's IndexedDB persistence for synced collections | Built-in `indexedDBCollectionOptions` (`createIndexedDB`) is **local-only** (cannot wrap a `sync` adapter). First-party persistence for **synced** collections is **`persistedCollectionOptions` + `@tanstack/browser-db-sqlite-persistence`** (`wa-sqlite` + OPFS only—no IDB VFS fallback). | In standard browsers, use OPFS SQLite (`persistedCollectionOptions`) with `PersistenceUnavailableError` fallback to in-memory (or a thin custom IndexedDB cache inside our `sync` adapter) for Safari/Firefox Private Mode. |
| **2** | `BrowserCollectionCoordinator` shares one WebSocket per workspace across tabs | `BrowserCollectionCoordinator` elects a leader for **SQLite writes & on-demand `loadSubset` RPC**, **BUT** `persisted.ts` (`enterSourceSession`) still invokes `sourceSyncConfig.sync()` on **every tab**. It also disables `initialRender: 'network-first'` for `on-demand` collections. | We **must** build a thin workspace-level `WorkspaceSyncCoordinator` (Web Locks + `BroadcastChannel`) so only **1 leader tab** opens the `WorkspaceSyncDO` WebSocket and relays deltas, `logout`, and `member_revoked` wipes across tabs (including in Private Mode). |
| **3** | Core TanStack DB supports `syncMode: 'eager' \| 'on-demand' \| 'progressive'` | Core `SyncMode` is strictly **`'eager' \| 'on-demand'`** (`packages/db/src/types.ts:815`). `'progressive'` is an `@tanstack/electric-db-collection` adapter mode built atop core `'on-demand'`. | Partition tables strictly into `eager` (hot metadata/deals `<10k` rows) and `on-demand` (100k CRM/Unibox tables). |
| **4** | Custom `createCollection` uses `utils.writeUpsert` / `utils.writeDelete` and needs manual flicker guards | `writeUpsert`/`writeDelete` are **`@tanstack/query-db-collection`** helpers, not core APIs. Custom `createCollection` uses `sync({ begin, write, commit, truncate, invalidateLoadedSubsets, ... })` directly—and core **automatically queues incoming `commit()` calls behind persisting optimistic transactions** and flushes them in the same frame when the optimistic transaction settles. | Zero-flicker optimistic reconciliation is built into core `commit()` queuing! Also `1.0.0-rc` adds first-class **`invalidateLoadedSubsets()`** on `sync` params for bounded ordered-window repair. |
| **5** | `useLiveQuery` can sort/group/search 100k rows or run `groupBy` over `on-demand` collections | `LoadSubsetOptions` has **no `groupBy`/aggregate pushdown** (running `.groupBy()` on an `on-demand` collection requests the full unbounded source), **`like`/`ilike` are unindexed linear scans**, and `TanStack/db`'s own benchmarks show **50k eager rows = ~240–285 MB JS heap & 1.0–1.7 s startup** (vs. `<80 MB` and `0.02 ms` indexed updates at 10k rows). | Keep `eager` collections `<=10k` rows with `BasicIndex`/`BTreeIndex`; push 100k `ilike` (Cmd+K via Postgres `pg_trgm`) and 100k `groupBy` aggregates to Postgres oRPC endpoints. |
| **6** | `useLiveQuery` uses dependency arrays and `tx.isPersisted.promise` | `1.0.0-rc` **removed** dependency arrays, `tx.isPersisted.promise`, `row.$synced`, `begin({ immediate: true })`, `markError()`, and `onUpdate` return values. Replaced by `{ query }` derived IR identity (or `queryKey` for `.fn.*`), `tx.when('settled')`, `row.$hasPendingWrites`, `fail()`/`reportError()`/`reportHealthy()`, and `DbClient` + `@tanstack/react-router-with-db` for SSR. | Pin `1.0.0-rc.1.7` APIs from Day 1; never copy pre-1.0 snippets. |

---

## 1. Exact Packages, Versions & Persistence Adapters

### 1.1 Verified npm & Monorepo Package Matrix (`2026-12-07`)

Verified directly from `registry.npmjs.org/@tanstack/db` (`dist-tags: { rc: "1.0.0-rc.1", latest: "1.0.0-rc.1.7" }`, `1.0.0-rc.1.7` published `2026-12-02T06:02:55.159Z`) and [`TanStack/db@eac952d/packages/*/package.json`](https://github.com/TanStack/db/tree/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages):

| Package | Version | License | Key Peer / Direct Dependencies | Role for `openlangen` |
|---|---|---|---|---|
| `@tanstack/db` | `1.0.0-rc.1.7` | MIT | `@tanstack/db-ivm`, `@standard-schema/spec@^1.1.0`, `@tanstack/pacer-lite@^0.3.0` | Core collections, `DbClient`, `collectionOptions`, query builder, `BasicIndex`/`BTreeIndex`, `localOnly`/`localStorage`/`indexedDB` (local-only) collections |
| `@tanstack/react-db` | `1.0.0-rc.1.7` | MIT | `@tanstack/db`, peer `react >= 18.0.0` | `DbProvider`, `HydrationBoundary`, `useDbClient`, `useLiveQuery`, `useLiveSuspenseQuery`, `useLiveInfiniteQuery` |
| `@tanstack/db-ivm` | `1.0.0-rc.1.5` | MIT | None | TypeScript Differential Dataflow incremental view maintenance engine |
| `@tanstack/query-db-collection` | `1.5.4` *(stays 1.x)* | MIT | peer `@tanstack/db@^1.0.0-rc.0`, `@tanstack/query-core@^5.90.15` | Optional TanStack Query adapter (`queryCollectionOptions`, `parseLoadSubsetOptions`, `createCursorPager`, `write*` utils). Note: accidentally released as `1.0` pre-RC, so RC-compatible releases ship on `1.x` ([`migrate-to-1-0-rc.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/migrate-to-1-0-rc.md#L21-L29)). |
| `@tanstack/db-sqlite-persistence-core` | `1.0.0-rc.1.7` | MIT | peer `@tanstack/db` | Core `persistedCollectionOptions`, `SQLiteCoreAdapter`, `BroadcastCollectionCoordinator` |
| `@tanstack/browser-db-sqlite-persistence` | `1.0.0-rc.1.7` | MIT | `@tanstack/db-sqlite-persistence-core`, peer `@journeyapps/wa-sqlite@^1.4.1` | Browser OPFS SQLite persistence (`openBrowserWASQLiteOPFSDatabase`, `createBrowserWASQLitePersistence`, `BrowserCollectionCoordinator`) |
| `@tanstack/react-router-with-db` | `1.0.0-rc.1` | MIT | peer `@tanstack/react-db >= 1.0.0-rc.1`, `@tanstack/react-router >= 1.43.2`, `react >= 18.0.0` | TanStack Start / Router SSR dehydration + Suspense streaming (`routerWithDbClient`) |
| `@tanstack/offline-transactions` | `1.2.1` *(stays 1.x)* | MIT | peer `@tanstack/db@^1.0.0-rc.0`, `react-native`, `@react-native-community/netinfo` | Durable outbox for offline mutations surviving restarts (optional; not required for online-first CRM writes) |

> **Compatibility with `apps/web/package.json`:** `openlangen` already ships `react@^19.3.1`, `@tanstack/react-router@^1.170.46`, `@tanstack/react-start@^1.169.4`, `@tanstack/react-query@^5.105.3`, and `vite@^8.3.5` ([`apps/web/package.json`](../../apps/web/package.json#L40-L83)). All RC peer dependencies are satisfied out of the box. Note: [`query-collection.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/collections/query-collection.md#L739) notes `@tanstack/query-core@5.107.1+` fixes silent cancellation for `queryClient.fetchQuery()` after direct writes if using Query Collections.

### 1.2 Browser Persistence Drivers: What Actually Works for Synced Collections

There are **three** browser persistence options in `TanStack/db@1.0.0-rc.1.7`, and they are **not interchangeable**:

1. **`localStorageCollectionOptions` (in `@tanstack/db`) — Local-Only, Small UI State:**
   - Stores an entire collection as JSON under one `localStorage` key, syncs across tabs via `storage` events, and falls back to in-memory during SSR ([`local-storage-collection.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/collections/local-storage-collection.md)).
   - **Cannot** wrap a server sync adapter. Good only for sidebar preferences, drafts, or UI module flags.

2. **`createIndexedDB` + `indexedDBCollectionOptions` (in `@tanstack/db`) — Local-Only, NOT a Sync Wrapper:**
   - New after `0.9.2`. Stores structured-cloneable objects in IndexedDB (`keyPath: null`), loads the **entire object store into memory**, and notifies same-origin tabs via `BroadcastChannel` ([`indexed-db-collection.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/collections/indexed-db-collection.md#L21-L28)).
   - **Crucial limitation:** `indexedDBCollectionOptions` is a **local-only** collection adapter—it accepts no `sync` option and explicitly states: *"Persistence around an existing server sync adapter → SQLite Persistence"* ([`indexed-db-collection.md:26`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/collections/indexed-db-collection.md#L26)).
   - Calling `createIndexedDB()` on the server throws `"IndexedDB is not available in this environment"` ([`packages/db/src/indexed-db-wrapper.ts:34`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/indexed-db-wrapper.ts#L15-L40)).

3. **`persistedCollectionOptions` + `@tanstack/browser-db-sqlite-persistence` — Production RC Wrapper for Synced Collections (OPFS Only):**
   - Wraps **any** `sync`-enabled collection (including our custom Postgres delta-sync collection!), persisting rows, row metadata, and **collection metadata** (such as `lastSyncSeq`) atomically in SQLite ([`sqlite-persistence.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/sqlite-persistence.md#L185-L244)).
   - Supports **`initialRender: { strategy: 'network-first', networkTimeoutMs: 0 }`** to render restored SQLite rows immediately (`<100 ms` UX contract!) while delta catch-up continues in the background ([`sqlite-persistence.md:245-294`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/sqlite-persistence.md#L245-L294)).
   - Supports both `eager` and `on-demand` collections (using managed cache generations for `on-demand` subsets).
   - **Vite 8 good news:** Ships `wa-sqlite.wasm` and its worker cleanly; [`packages/browser-db-sqlite-persistence/README.md:176-178`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/browser-db-sqlite-persistence/README.md#L176-L178) confirms Vite 8 pre-bundling resolves its worker and WASM assets without needing `optimizeDeps.exclude` (unlike Vite 7).

### 1.3 Safari / Firefox Private Mode & Lifecycle Caveats

Verified directly in [`packages/browser-db-sqlite-persistence/src/opfs-worker.ts:3,163-191`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/browser-db-sqlite-persistence/src/opfs-worker.ts#L163-L191) and [`opfs-database.ts:247-398`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/browser-db-sqlite-persistence/src/opfs-database.ts#L247-L398):

- **OPFS-only (`OPFSCoopSyncVFS`), zero IDB fallback:** `opfs-worker.ts` exclusively registers `OPFSCoopSyncVFS` from `@journeyapps/wa-sqlite`. It probes `FileSystemFileHandle.prototype.createSyncAccessHandle` and `await navigator.storage.getDirectory()`. In **Safari Private Browsing**, **Firefox Private Browsing**, or insecure HTTP origins, `navigator.storage.getDirectory()` rejects and `openBrowserWASQLiteOPFSDatabase()` cleanly throws **`PersistenceUnavailableError`** (`opfs-worker.ts:168-177`).
- **Required fallback pattern `[INFERENCE]`:** Wrap `openBrowserWASQLiteOPFSDatabase()` in `try/catch (PersistenceUnavailableError)` and degrade gracefully to unpersisted in-memory collections (or optionally a ~100-LOC custom IndexedDB snapshot cache inside our `sync` adapter if offline reload in Safari Private Mode is ever desired—usually unnecessary for private windows).
- **30-second open deadline:** `openBrowserWASQLiteOPFSDatabase` defaults to `timeoutMs: 30_000` and rejects with `TimeoutError` if another tab wedges the OPFS handle (set a tighter UX budget like `timeoutMs: 3_000` so a stuck OPFS lock falls back to in-memory rather than stalling first paint).
- **BFCache / `pagehide` worker teardown:** `opfs-database.ts:384-393` terminates the OPFS worker synchronously on `pagehide`. When a page restores from BFCache (`window.addEventListener('pageshow', (e) => { if (e.persisted) ... })`), the app **must** recreate the OPFS connection and `DbClient` (or reload) because the old collections enter terminal `crashed` status.
- **Durability failure = terminal `crashed` status:** Any SQLite write failure raises `PersistedCollectionDurabilityError` and moves the collection (and dependent live queries) to `status: 'crashed'`; recovery requires `await collection.cleanup({ dependents: true })` and recreating readers ([`sqlite-persistence.md:413`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/sqlite-persistence.md#L413)).

### 1.4 Schema Reset on Deploy & Cache Purge on Logout / Member Revocation

- **Deploy schema bumps (`schemaVersion`):** `SQLiteCoreAdapter` defaults `schemaMismatchPolicy` to `'sync-present-reset'` ([`sqlite-core-adapter.ts:2053-2054`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db-sqlite-persistence-core/src/sqlite-core-adapter.ts#L2053-L2054)). Incrementing `schemaVersion` on a synced collection automatically clears that collection's persisted rows, metadata (`lastSyncSeq`), and expression indexes before running `sync()`, leaving other collections untouched.
- **Security rule for logout & member revocation:** Official docs explicitly warn ([`sqlite-persistence.md:318`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/sqlite-persistence.md#L318)):
  > *"Restored rows do not prove current authorization. Isolate SQLite data by user or tenant. If an authorization failure must hide cached rows, block the view separately: a remote failure can open the Collection from restored rows."*
- **Required `openlangen` policy `[INFERENCE]`:**
  1. Name the OPFS database per user + workspace: `` `openlangen_${userId}_${workspaceId}.sqlite` ``.
  2. Never render workspace collections before the session/membership check in the route loader (`/_auth/w/$workspaceSlug`) passes, OR gate `initialRender` on a live auth signal.
  3. On logout or `403` member revocation (from oRPC or `WorkspaceSyncDO` close code): broadcast `{ type: 'auth:revoked', workspaceId }` on our `BroadcastChannel`, then in every tab run `await dbClient.cleanup()` → `coordinator.dispose()` → `await database.close()` → delete the OPFS file via `(await navigator.storage.getDirectory()).removeEntry(dbName)` (and `deleteDatabase(...)` for any local IndexedDB stores) → redirect.

---

## 2. Custom `createCollection` Delta-Sync Lifecycle

### 2.1 Exact `SyncConfig` Contract (`1.0.0-rc.1.7`)

Verified directly from [`packages/db/src/types.ts:432-581`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/types.ts#L432-L581) and [`packages/db/src/collection/sync.ts:380-495`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/collection/sync.ts#L380-L495):

- **Clarification on `utils.writeUpsert` / `utils.writeDelete`:** Those methods belong exclusively to **`@tanstack/query-db-collection`** (as `collection.utils.writeInsert/writeUpdate/writeUpsert/writeDelete/writeBatch`, which return Promises in `1.5.4`). A custom `createCollection` / `collectionOptions` sync adapter writes through the `sync` callback parameters below and may attach its own typed `utils` (e.g., `awaitSeq`, `applyConfirmedRow`).

| `sync(params)` Member | Exact `1.0.0-rc.1.7` Signature & Semantics |
|---|---|
| `begin(opts?)` | `begin(options?: { snapshot?: boolean }) => void`. Starts a sync transaction. `snapshot: true` atomically replaces every synced row on commit (equivalent to `truncate({ markReady: false })`). **`begin({ immediate: true })` was removed in 1.0.0-rc.** |
| `write(msg)` | `write(message: { type: 'insert' \| 'update' \| 'delete', value: T, previousValue?: T, metadata?: unknown } \| { type: 'delete', key: TKey }) => void`. `getKey` **must** return `string \| number` (throws `UndefinedKeyError`/`InvalidKeyError` otherwise). Inserting an existing key with a changed value throws `DuplicateKeySyncError`! Pass a fresh object (not mutated in place) on updates, or supply `previousValue`. |
| `commit(signal?)` | `commit(signal?: AbortSignal) => true \| Promise<void>` (`SyncAppliedReceipt`). Accepts in FIFO order. Returns `true` if visible immediately, or a Promise when held behind a persisting optimistic transaction or awaiting durable SQLite persistence. If `signal?.aborted` before commit, abandons the transaction and rejects with `AbortError`. |
| `truncate(opts?)` | `truncate(options?: { markReady?: boolean }) => void`. Clears pending ops and marks the open transaction to delete all previously synced keys atomically before applying subsequent `write()` calls in the same transaction. Preserves `metadata.collection` writes staged before `truncate()`. Default `markReady: true`; pass `{ markReady: false }` during `reset_required` until the full snapshot finishes. |
| `markReady()` | Marks the current sync run ready (`status: 'ready'`). Idempotent within one run. **Track `let runReady = false` inside the `sync` closure** because during `collection.reload()`, `collection.status` still reports the previous run! |
| `fail(error)` | Replaces removed `markError()`. Call when giving up. Before first `markReady()` → `status: 'error'` and rejects `preload()`. After `markReady()` → preserves rows & `status: 'ready'`, sets `collection.health.error`, ends run (only `collection.reload()` restarts). |
| `reportError(error)` / `reportHealthy(error?)` | Only valid **after** first `markReady()` and before `fail()`. Sets/clears `collection.health.failureReason` (`isSyncError: true`) while retrying (e.g., WebSocket reconnecting), keeping UI rows visible. |
| `invalidateLoadedSubsets()` | Microtask-coalesced signal telling every ordered `on-demand` live query on the collection to repair its window via bounded prefix re-fetch (`refetch: true`). |
| `metadata` | `metadata.collection.get/set/delete/list` and `metadata.row.get/set/delete` commit atomically inside the same `begin()...commit()` transaction (and persist in SQLite via `persistedCollectionOptions`!). Store `lastSyncSeq` here! |
| `rowUpdateMode` | On `SyncConfig` (`sync: { sync, rowUpdateMode: 'full' \| 'partial' }`). Default `'partial'`. Use **`'full'`** for Postgres delta-sync so server rows replace omitted/cleared JSONB fields cleanly (and persist full replacements in SQLite). |
| Return (`SyncConfigRes`) | `{ cleanup?: () => void \| Promise<void>, loadSubset?: (opts: LoadSubsetOptions) => true \| Promise<void>, unloadSubset?: (opts: LoadSubsetOptions) => void, restartAfterScopedRecovery?: (cacheRotated: Promise<void>) => void \| Promise<void> }`. Required to provide `loadSubset` when `syncMode === 'on-demand'`. |

### 2.2 Verified Blueprint: Bootstrap → Delta Catch-Up → Live WS → `reset_required`

```ts
import {
  collectionOptions,
  type CollectionConfig,
  type SyncConfig,
} from '@tanstack/db'

export type SyncDeltaEvent<T> =
  | { seq: number; mutationId?: string; op: 'upsert'; key: string; row: T }
  | { seq: number; mutationId?: string; op: 'delete'; key: string }

export type DeltaSyncUtils<T> = {
  /** Wait until the workspace stream has applied at least `seq` (or timeout). */
  awaitSeq: (seq: number, timeoutMs?: number) => Promise<void>
  /** Apply an authoritative row returned directly by an oRPC mutation response. */
  applyConfirmedWrite: (op: 'upsert' | 'delete', key: string, row?: T, seq?: number) => Promise<void>
}

export function workspaceTableSyncOptions<T extends { id: string }>(opts: {
  workspaceId: string
  table: string
  syncMode: 'eager' | 'on-demand'
  coordinator: WorkspaceSyncCoordinator // Section 4
  api: {
    bootstrap: (signal: AbortSignal) => Promise<{ seq: number; rows: Array<T> }>
    delta: (afterSeq: number, signal: AbortSignal) => Promise<
      | { status: 'ok'; seq: number; events: Array<SyncDeltaEvent<T>> }
      | { status: 'reset_required' }
    >
    loadSubset?: (loadOpts: LoadSubsetOptions) => Promise<Array<T>>
  }
  onInsert?: CollectionConfig<T, string>['onInsert']
  onUpdate?: CollectionConfig<T, string>['onUpdate']
  onDelete?: CollectionConfig<T, string>['onDelete']
}) {
  const LAST_SEQ_KEY = 'lastSyncSeq'

  return collectionOptions<T, string, never, DeltaSyncUtils<T>>(
    `ws:${opts.workspaceId}:${opts.table}`,
    () => {
      // Closure state scoped per DbClient materialization (SSR-safe!)
      let appliedSeq = 0
      const seqWaiters = new Map<number, Set<() => void>>()
      const knownSyncedKeys = new Set<string>()
      let applyDirectWrite: DeltaSyncUtils<T>['applyConfirmedWrite'] = async () => {}

      const notifySeq = (seq: number) => {
        appliedSeq = Math.max(appliedSeq, seq)
        for (const [targetSeq, resolvers] of seqWaiters) {
          if (appliedSeq >= targetSeq) {
            for (const resolve of resolvers) resolve()
            seqWaiters.delete(targetSeq)
          }
        }
      }

      const sync: SyncConfig<T, string>['sync'] = (params) => {
        const {
          begin, write, commit, truncate, markReady,
          fail, reportError, reportHealthy, invalidateLoadedSubsets, metadata,
        } = params

        const abort = new AbortController()
        let runReady = false
        let caughtUp = false
        const liveBuffer: Array<SyncDeltaEvent<T>> = []

        const applyEvents = async (
          events: ReadonlyArray<SyncDeltaEvent<T>>,
          nextSeq: number,
        ) => {
          if (events.length === 0 && nextSeq <= appliedSeq) return
          begin()
          for (const ev of events) {
            if (ev.seq <= appliedSeq) continue // idempotent dedupe
            if (ev.op === 'delete') {
              if (knownSyncedKeys.has(ev.key)) {
                write({ type: 'delete', key: ev.key })
                knownSyncedKeys.delete(ev.key)
              }
            } else {
              // Avoid DuplicateKeySyncError: dispatch insert vs update
              const type = knownSyncedKeys.has(ev.key) ? 'update' : 'insert'
              write({ type, value: ev.row })
              knownSyncedKeys.add(ev.key)
            }
          }
          metadata?.collection.set(LAST_SEQ_KEY, nextSeq)
          await commit()
          notifySeq(nextSeq)
        }

        const runFullBootstrap = async () => {
          const snap = await opts.api.bootstrap(abort.signal)
          if (abort.signal.aborted) return
          begin({ snapshot: true })
          // Equivalent alternative when needing explicit control:
          // begin(); truncate({ markReady: false });
          knownSyncedKeys.clear()
          for (const row of snap.rows) {
            write({ type: 'insert', value: row })
            knownSyncedKeys.add(row.id)
          }
          metadata?.collection.set(LAST_SEQ_KEY, snap.seq)
          await commit(abort.signal)
          notifySeq(snap.seq)
        }

        // Expose direct confirmed write for optimistic mutation handlers (Section 3)
        applyDirectWrite = async (op, key, row) => {
          begin()
          if (op === 'delete') {
            if (knownSyncedKeys.has(key)) {
              write({ type: 'delete', key })
              knownSyncedKeys.delete(key)
            }
          } else if (row) {
            const type = knownSyncedKeys.has(key) ? 'update' : 'insert'
            write({ type, value: row })
            knownSyncedKeys.add(key)
          }
          await commit()
        }

        // 1. Subscribe to live WS/BroadcastChannel stream FIRST (prevents race gaps)
        const unsubscribe = opts.coordinator.subscribeTable<T>(opts.table, {
          onDelta: async (events, seq) => {
            if (!caughtUp) {
              liveBuffer.push(...events)
              return
            }
            if (opts.syncMode === 'eager') {
              await applyEvents(events, seq)
            } else {
              // On-demand 100k table: patch visible rows immediately + debounced repair (Section 5)
              const visible = events.filter((e) => knownSyncedKeys.has(e.key))
              if (visible.length > 0) await applyEvents(visible, seq)
              scheduleDebouncedSubsetInvalidation(invalidateLoadedSubsets)
            }
            if (runReady) reportHealthy()
          },
          onResetRequired: async () => {
            caughtUp = false
            await runFullBootstrap()
            caughtUp = true
            if (opts.syncMode === 'on-demand') invalidateLoadedSubsets()
          },
          onConnectionError: (err) => {
            if (runReady) reportError(err)
          },
          onReconnected: async () => {
            // Re-run /sync/delta?afterSeq=appliedSeq on WS reconnect
            await catchUpFromCursor()
          },
        })

        const catchUpFromCursor = async () => {
          const storedSeq = metadata?.collection.get(LAST_SEQ_KEY)
          const cursor = typeof storedSeq === 'number' ? storedSeq : appliedSeq
          if (cursor === 0) {
            await runFullBootstrap()
          } else {
            const res = await opts.api.delta(cursor, abort.signal)
            if (abort.signal.aborted) return
            if (res.status === 'reset_required') {
              await runFullBootstrap()
            } else {
              await applyEvents(res.events, res.seq)
            }
          }
        }

        // 2. Hydrate eager collections; on-demand marks ready immediately & serves loadSubset
        ;(async () => {
          try {
            if (opts.syncMode === 'eager') {
              // Seed knownSyncedKeys from any restored persisted rows via collection.keys()
              for (const key of params.collection.keys()) knownSyncedKeys.add(key)
              await catchUpFromCursor()
              caughtUp = true
              if (liveBuffer.length > 0) {
                const drained = liveBuffer.splice(0)
                const maxSeq = drained.reduce((m, e) => Math.max(m, e.seq), appliedSeq)
                await applyEvents(drained, maxSeq)
              }
            } else {
              caughtUp = true
            }
            markReady()
            runReady = true
          } catch (error) {
            if (abort.signal.aborted) return
            fail(error)
          }
        })()

        return {
          cleanup: () => {
            abort.abort()
            unsubscribe()
          },
          ...(opts.syncMode === 'on-demand' && opts.api.loadSubset
            ? {
                loadSubset: async (loadOpts) => {
                  const rows = await opts.api.loadSubset!(loadOpts)
                  if (loadOpts.signal?.aborted) {
                    throw new DOMException('Aborted', 'AbortError')
                  }
                  begin()
                  for (const row of rows) {
                    const type = knownSyncedKeys.has(row.id) ? 'update' : 'insert'
                    write({ type, value: row })
                    knownSyncedKeys.add(row.id)
                  }
                  await commit(loadOpts.signal)
                },
              }
            : {}),
        }
      }

      return {
        id: `ws:${opts.workspaceId}:${opts.table}`,
        getKey: (item) => item.id,
        syncMode: opts.syncMode,
        sync: { sync, rowUpdateMode: 'full' },
        onInsert: opts.onInsert,
        onUpdate: opts.onUpdate,
        onDelete: opts.onDelete,
        utils: {
          awaitSeq: (seq, timeoutMs = 5_000) => {
            if (appliedSeq >= seq) return Promise.resolve()
            return new Promise<void>((resolve, reject) => {
              const timer = setTimeout(() => {
                seqWaiters.get(seq)?.delete(onHit)
                reject(new Error(`Timed out awaiting sync seq ${seq}`))
              }, timeoutMs)
              const onHit = () => {
                clearTimeout(timer)
                resolve()
              }
              const set = seqWaiters.get(seq) ?? new Set()
              set.add(onHit)
              seqWaiters.set(seq, set)
            })
          },
          applyConfirmedWrite: (op, key, row, seq) => applyDirectWrite(op, key, row, seq),
        },
      }
    },
  )
}
```

> **Note on `knownSyncedKeys`:** In `1.0.0-rc`, calling `write({ type: 'insert', value })` for a key that already exists in the synced store with a different value throws `DuplicateKeySyncError` ([`migrate-to-1-0-rc.md:498-500`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/migrate-to-1-0-rc.md#L498-L500)), and calling `write({ type: 'delete', key })` for a non-existent key on an unhydrated on-demand collection should be guarded. Tracking `knownSyncedKeys` (initialized from `collection.keys()` after persistence restore and cleared on `begin({ snapshot: true })` / `truncate()`) prevents both errors.

---

## 3. Optimistic Mutations, WS Echo Deduping & `4xx` Rollback

### 3.1 How Zero-Flicker Settlement Works in `1.0.0-rc.1.7`

Verified in [`packages/db/src/collection/sync.ts:399-406`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/collection/sync.ts#L399-L406) and [`packages/db/src/transactions.ts:685-705,746-810`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/transactions.ts#L685-L705):

1. `collection.insert(...)`, `collection.update(id, draft => ...)`, `collection.delete(id)`, `createOptimisticAction`, and `createTransaction` all create a `Transaction` whose optimistic overlay applies **synchronously** (`<1 frame`).
2. When `commit()` starts, `transaction.state` transitions to `'persisting'` and runs `onInsert`/`onUpdate`/`onDelete` or `mutationFn` (which must return `Promise<void>`; legacy return values are ignored in `1.0.0-rc`).
3. **The zero-flicker guarantee:** While ANY optimistic transaction is in `'persisting'`, incoming `sync.commit()` calls are **accepted in FIFO order and queued** in `pendingSyncedTransactions`—they do **not** publish until the optimistic transaction settles.
4. When the mutation handler resolves, `Transaction.commit()` sets `state = 'completed'` and calls `touchCollection(true)`, which **atomically drops the optimistic overlay and flushes `pendingSyncedTransactions` in the same publication**. There is **zero intermediate revert frame**.
5. Callers await settlement with **`await tx.when('settled')`** (replaces removed `tx.isPersisted.promise`).
6. **Deadlock rule ([`mutations.md:511-515`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/mutations.md#L511-L515)):** Never call or await `collection.preload()`, live-query `preload()`, or `loadSubset()` inside a mutation handler—those wait for sync commits that are queued behind that very handler.

### 3.2 Reconciling Optimistic Writes vs. WebSocket Echoes (Without Flicker or Double-Apply)

When `apps/web` mutates a deal via oRPC (`packages/core`), Postgres commits the row + `audit_row` + `workspace_sync_event (seq)` in one transaction, returns `{ row, syncSeq }` in the HTTP response, and `WorkspaceSyncDO` broadcasts `{ seq, mutationId, op, key, row }` over WebSocket (which can arrive **before** OR **after** the HTTP response!).

Two verified reconciliation strategies work cleanly on `1.0.0-rc`:

| Strategy | How It Works | Trade-Off `[INFERENCE]` |
|---|---|---|
| **Pattern A (Recommended): Direct Authoritative Write + `mutationId`/Row-Version Dedupe** | Handler sends `mutationId = transaction.mutations[0].mutationId` to oRPC → receives authoritative `{ row, syncSeq }` → calls `collection.utils.applyConfirmedWrite('upsert', row.id, row)` (which commits to the queued sync store, NOT advancing `lastSyncSeq` past gaps!) and adds `mutationId` to an in-memory LRU set (`seenMutationIds`) → returns. When the WS echo arrives (before or after HTTP response), the sync listener ignores the row write if `seenMutationIds.has(ev.mutationId)` while still advancing `lastSyncSeq` in order. | **Fastest & resilient to WS disconnects:** Never blocks `persisting` waiting on a WebSocket round-trip or timeout; zero flicker because `applyConfirmedWrite` queues behind `persisting` and flushes atomically on return; never skips intermediate `seq` events from other users. |
| **Pattern B (Electric `awaitTxId` style): `await collection.utils.awaitSeq(syncSeq)`** | Handler posts to oRPC → receives `{ syncSeq }` → awaits `collection.utils.awaitSeq(syncSeq, 5_000)` (falling back to `/sync/delta` on timeout). When WS delivers `seq`, `begin(); write(); commit()` queues the authoritative row and resolves `awaitSeq`; handler returns. | Slightly simpler (`no seenMutationIds`), **but** if the WS is momentarily reconnecting, `persisting` stalls until timeout/fallback. |

```ts
// Pattern A inside onUpdate (or createOptimisticAction / createTransaction mutationFn)
onUpdate: async ({ transaction, collection }) => {
  const m = transaction.mutations[0]
  const { row } = await orpc.deals.update.call({
    id: m.key,
    changes: m.changes,
    clientMutationId: m.mutationId, // echoed on workspace_sync_event
  })
  // Records mutationId so WS echo advances seq without re-writing row
  coordinator.markLocalMutationConfirmed(m.mutationId)
  // Queues behind this persisting tx & publishes atomically on handler return!
  await collection.utils.applyConfirmedWrite('upsert', row.id, row)
}
```

- **Concurrent edits to the same row ([`mutations.md:278-310`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/mutations.md#L278-L310)):** Separate concurrent optimistic transactions layer as **whole-row snapshots** (each `update()` draft reads the latest visible optimistic state, and the latest active snapshot wins—fields are not merged across independent pending transactions). Multiple writes inside one manual `createTransaction({ autoCommit: false })` merge via `mergePendingMutations` (`insert+update → insert`, `insert+delete → noop`, `update+delete → delete`; [`transactions.ts:197-266`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/transactions.ts#L197-L266)).

### 3.3 Exact `4xx` Rollback Path (`403 ForbiddenError` / `400 InvalidInputError`)

Verified in [`packages/db/src/transactions.ts:639-795`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/transactions.ts#L639-L795):

1. When oRPC rejects with `403 ForbiddenError` or `400 InvalidInputError` inside `onInsert`/`onUpdate`/`onDelete` or `createOptimisticAction`/`createTransaction`'s `mutationFn`, the error escapes `await this.mutationFn(...)`.
2. `Transaction.commit()` catches it, normalizes it, stores `this.error = { message, error: originalError }`, and calls `this.rollback()`.
3. `rollback()` sets `state = 'failed'`, **automatically cascades rollback to any other `pending` transactions touching the same `globalKey`** (`rollbackConflictingTransactions`), rejects `tx.when('settled')` with `originalError`, and calls `touchCollection(wasPersisting)`.
4. `touchCollection()` recomputes every affected collection (removing the rolled-back optimistic snapshot across **all collections** touched by a multi-collection `createOptimisticAction`/`createTransaction` atomically!) and flushes any held remote sync commits so live updates from other users are never lost.
5. **UX & Security Hook `[INFERENCE]`:** Attach a shared oRPC error handler around `tx.when('settled')` (and/or inside the mutation helper) that:
   - On `400 InvalidInputError` or role-level `403 ForbiddenError`: displays a Sonner toast explaining why the edit reverted (row is already rolled back in `<1 ms`).
   - On **membership-revoked `403`**: triggers the cross-tab workspace cache purge + redirect (Section 1.4 & Section 4).

---

## 4. Multi-Tab Coordination (`BroadcastChannel` & Web Locks)

### 4.1 What TanStack DB Already Provides vs. What It Does NOT Provide

Verified directly in [`packages/browser-db-sqlite-persistence/src/browser-coordinator.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/browser-db-sqlite-persistence/src/browser-coordinator.ts), [`packages/db-sqlite-persistence-core/src/broadcast-coordinator.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db-sqlite-persistence-core/src/broadcast-coordinator.ts), and [`packages/db-sqlite-persistence-core/src/persisted.ts:7609-7732`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db-sqlite-persistence-core/src/persisted.ts#L7609-L7732):

| Capability | `indexedDBCollectionOptions` | `BrowserCollectionCoordinator` (`@tanstack/browser-db-sqlite-persistence`) | Gap We Must Build `[INFERENCE]` |
|---|---|---|---|
| **Cross-tab SQLite write serialization & leader election** | N/A (local-only; no leader election) | **YES** — Web Locks API per collection + 3 s heartbeats (`HEARTBEAT_INTERVAL_MS = 3_000`), RPC write forwarding (`rpc:applyCommittedTx`), and `BroadcastChannel` `tx:committed` fan-out. | None when OPFS is available. |
| **Cross-tab on-demand `loadSubset` sharing** | N/A | **YES** — Follower tabs RPC `rpc:ensureRemoteSubset` / `rpc:releaseRemoteSubset` to the elected leader with lease replay on failover. | Note: disables `initialRender: 'network-first'` for `on-demand` collections ([`sqlite-persistence.md:353`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/sqlite-persistence.md#L353)). |
| **Single shared WebSocket per workspace (1 WS across N tabs)** | **NO** | **NO!** Critical finding in `persisted.ts:7715-7732`: `persistedCollectionOptions` calls `sourceSyncConfig.sync()` (`enterSourceSession()`) on **every tab** without gating on `coordinator.isLeader()`! | **MUST BUILD:** Workspace-level WebSocket leader election via `navigator.locks.request('openlangen:ws:' + workspaceId)` so only 1 tab holds the `WorkspaceSyncDO` socket. |
| **Cross-tab sync in Safari/Firefox Private Mode (no OPFS)** | N/A | **NO** — OPFS fails with `PersistenceUnavailableError`, so `BrowserCollectionCoordinator` is not active. | **MUST BUILD:** Relay WS deltas over `BroadcastChannel('openlangen:sync:' + workspaceId)` so follower tabs apply deltas in-memory in `<5 ms` even without OPFS! |
| **Cross-tab cache purge on logout / member revocation** | **NO** (`deleteDatabase` emits no cross-tab collection notification) | **NO** — Only broadcasts `collection:reset` on `schemaVersion` mismatch, not auth revocation. | **MUST BUILD:** Broadcast `{ type: 'auth:revoked' \| 'auth:logout', workspaceId }` over `BroadcastChannel` to tear down `DbClient`, close & delete OPFS SQLite, and redirect all open tabs. |

### 4.2 Recommended `WorkspaceSyncCoordinator` Architecture `[INFERENCE]`

Rather than running N WebSockets (one per tab × collection) or relying on OPFS being available in every browser mode:

1. **One `WorkspaceSyncCoordinator` per `workspaceId` per tab** opens `BroadcastChannel(\`openlangen:sync:${workspaceId}\`)` and competes for a single Web Lock `navigator.locks.request(\`openlangen:ws:${workspaceId}\`, async () => { ... })`.
2. **Only the lock holder (WS Leader)** opens the single WebSocket to `WorkspaceSyncDO` (hosted) or `apps/engine` Node WS (self-host). When the leader tab closes/crashes, the browser releases the Web Lock immediately and a follower tab seamlessly acquires leadership and connects with `?afterSeq=<lastSeq>`.
3. **Delta fan-out:**
   - **When OPFS SQLite + `BrowserCollectionCoordinator` is active:** Only the WS Leader applies incoming WS deltas via `begin()/write()/commit()` (persisting once to SQLite); `BrowserCollectionCoordinator` automatically fans out `tx:committed` to all follower tabs—avoiding duplicate SQLite writes. (And WS Leader also posts `{ type: 'ws:invalidate-subsets', table }` so follower tabs' `on-demand` views can refresh!)
   - **When OPFS is unavailable (Private Mode / in-memory fallback):** The WS Leader posts `{ type: 'ws:delta', seq, events }` directly over `BroadcastChannel`, and every follower tab applies the delta to its in-memory TanStack DB collections in `<5 ms`, preserving `<1 s` cross-tab sync (UX contract #2) in every browser!
4. **Revocation / Logout:** Receiving `{ type: 'auth:revoked' }` from WS or `403` from oRPC broadcasts `{ type: 'auth:revoked', workspaceId }` to all tabs, which immediately close WS, clean up `DbClient`, delete OPFS DB files, and navigate away.

---

## 5. `syncMode` (`'eager' | 'on-demand'`) & 100k Live Invalidation

### 5.1 Core `SyncMode` Reality & Table Partitioning

Verified in [`packages/db/src/types.ts:815`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/types.ts#L815):

```ts
export type SyncMode = 'eager' | 'on-demand'
```

- **`'progressive'` is NOT a core `@tanstack/db` `SyncMode`.** It exists only as an ElectricSQL-specific option in `@tanstack/electric-db-collection` that uses core `'on-demand'` while streaming a full shape in the background ([`packages/db/src/query/live/ARCHITECTURE.md:1647`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/live/ARCHITECTURE.md#L1647)).
- **Table split for `openlangen` `[INFERENCE]`:**
  - **`syncMode: 'eager'`** (`<10k` rows): `organization`, `member`, `pipeline`, `stage`, `deal` *(if `<10k`; move to `on-demand` if workspace exceeds threshold)*, `field_definition`, `saved_view`, `label_override`, `play`, `chat_thread`.
  - **`syncMode: 'on-demand'`** (up to 100k rows): `person`, `company`, `custom_record`, `record_link`, `unibox_thread`, `unibox_message`, `workflow_run`.

### 5.2 Exact Predicate, Sort, Limit & Cursor Pushdown (`LoadSubsetOptions`)

Verified in [`packages/db/src/types.ts:298-379`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/types.ts#L298-L379) and [`packages/db/src/query/expression-helpers.ts:36-380`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/expression-helpers.ts#L36-L380):

- When a `useLiveQuery` or `useLiveInfiniteQuery` queries an `'on-demand'` collection, TanStack DB passes an **immutable** `LoadSubsetOptions` object to `sync`'s returned `loadSubset(options)` (or `ctx.meta.loadSubsetOptions` in `queryCollectionOptions`):
  - `where?: BasicExpression<boolean>` (AST of `eq`, `gt`, `gte`, `lt`, `lte`, `in`, `like`, `ilike`, `and`, `or`, `not`, `isNull`, `isUndefined`)
  - `orderBy?: OrderBy` (array of `{ expression, compareOptions: { direction, nulls, stringSort, locale, ... } }`)
  - `limit?: number` & `offset?: number`
  - `cursor?: { whereFrom: BasicExpression<boolean>, whereCurrent: BasicExpression<boolean>, lastKey?: string | number }` (leading order-column cursor expressions + tie-breaking expression!)
  - `refetch?: boolean` (true during forced revalidation/repair — must bypass local cache!)
  - `signal?: AbortSignal` & `subscription?: Subscription`
- **Nested JSONB paths push down cleanly!** Because `createRefProxy` ([`packages/db/src/query/builder/ref-proxy.ts:152-177`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/builder/ref-proxy.ts#L152-L177)) records arbitrary depth paths, querying `gt(record.customFields['arr'], 50000)` or `.orderBy(({ record }) => record.customFields['arr'], 'desc')` yields `field: ['customFields', 'arr']` in `parseWhereExpression` and `parseOrderByExpression`—which translates 1:1 into Postgres 18 JSONB SQL (`(custom_fields->>'arr')::numeric > $1 ORDER BY (custom_fields->>'arr')::numeric DESC, id ASC`)!
- **CRITICAL parser gotcha (`expression-helpers.ts:318`):** `parseLoadSubsetOptions` / `extractSimpleComparisons` **throws on `OR` filters**! For CRM saved views with `AND`/`OR` filter groups, always use **`parseWhereExpression(where, { handlers })`** + **`parseOrderByExpression(orderBy)`** instead of `parseLoadSubsetOptions`.
- **CRITICAL `groupBy` / aggregate limitation:** `LoadSubsetOptions` has **NO `groupBy` or aggregate pushdown**. Running `.groupBy(...)` + `count()`/`sum()` directly on an `'on-demand'` 100k collection asks `loadSubset` for the **entire filtered collection without a `limit`**! For 100k grouped views (e.g., Kanban / grouped table by custom field `Tier` or `Stage`), fetch group headers + counts/sums from a dedicated Postgres 18 oRPC aggregate endpoint (`GROUP BY custom_fields->>'tier'`), and open per-group `'on-demand'` `useLiveQuery` windows with `.where(...).orderBy(...).limit(50)` for visible rows.

### 5.3 Live Invalidation When a Remote Write Mutates a Sorted/Grouped JSONB Field (`ARR`) on a 100k View

Suppose Tab A has a 100k `custom_record` table open sorted by `customFields.arr DESC` (or grouped by `customFields.tier`), and a background Play run, Unibox reply, Kyla tool, or Tab B edits a record's `customFields.arr`:

1. **Instant visible-row cell update (`<150 ms`):**
   - `WorkspaceSyncDO` pushes `{ seq, table: 'custom_record', events: [{ op: 'upsert', key, row }] }`.
   - If `knownSyncedKeys.has(key)` (row is currently loaded in the `on-demand` collection), our sync adapter immediately runs `begin(); write({ type: 'update', value: row }); commit()`.
   - Differential dataflow updates the cell **and** re-sorts visible rows in `<1 ms`.
2. **Debounced sorted-window membership repair (`invalidateLoadedSubsets()`):**
   - What if a *non-visible* row's `ARR` just jumped from `$10k` to `$500k` and now belongs at row #3 of the visible page? The client doesn't have that row locally!
   - Our sync adapter schedules a **debounced (`200–300 ms`) call to `invalidateLoadedSubsets()`** (verified on `SyncConfig` params at [`packages/db/src/types.ts:518`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/types.ts#L518) and [`collection/sync.ts:445-457`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/collection/sync.ts#L445-L457)). Debouncing coalesces bulk Play/CSV/enrichment bursts into a single Postgres re-query.
   - Core emits `loadedSubsets:invalidated` → `OrderedSourceLoader` ([`ARCHITECTURE.md:1118-1160`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/live/ARCHITECTURE.md#L1118-L1160)) automatically reissues `loadSubset({ where, orderBy, limit: offset + limit, refetch: true })` (plus tie-boundary check) to Postgres 18, pulling the newly qualifying row into the window while keeping the previous snapshot visible until the repair commits (zero loading flicker!).
3. **Debounced group-count / total-count invalidation:**
   - On the same `250 ms` debounce timer, invalidate the TanStack Query key for Postgres group summaries (`queryClient.invalidateQueries({ queryKey: ['ws', workspaceId, table, 'groups'] })`).
4. **Deep-scroll caveat (`ARCHITECTURE.md:1148-1152`) `[INFERENCE]`:**
   - Notice `invalidateLoadedSubsets()` repairs from the start of the order with **`limit = offset + limit` (omitting `offset`)** so it never misses rows that shifted between pages. That is super fast for the top 50–500 rows (`limit <= 500`), **but expensive if a user scrolled to `offset = 20,000` on a 100k virtualized table** (would fetch 20,050 rows!).
   - **Mitigation:** For deep virtualized 100k grids (`offset > 500`), either use Postgres **keyset/page-ID queries** (`oRPC → { ids, total }` + `.where(inArray(r.id, pageIds))` for visible rows) OR apply `invalidateLoadedSubsets()` only for standard bounded views while deep scroll windows re-fetch only the visible offset slice via TanStack Query.

---

## 6. `useLiveQuery` Capabilities, Memory/CPU Profile & React 19 / TanStack Start SSR

### 6.1 Differential Dataflow (`@tanstack/db-ivm`) Query Capabilities & `1.0.0-rc` Rules

Verified in [`packages/db/src/query/builder/ref-proxy.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/builder/ref-proxy.ts), [`packages/db/src/query/compiler/evaluators.ts:101-145`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/compiler/evaluators.ts#L101-L145), [`func-evaluators.ts:240-398`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/compiler/func-evaluators.ts#L240-L398), and [`packages/db/src/query/builder/functions.ts:621-634`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/builder/functions.ts#L621-L634):

| Feature | Verified Support in `1.0.0-rc.1.7` | Exact Caveats & Rules |
|---|---|---|
| **Dynamic JSONB path access** | **YES** — `record.customFields[fieldKey]` creates a structured `PropRef` (`['record', 'customFields', fieldKey]`) via JS `Proxy`, evaluated with nullish short-circuiting (`evaluators.ts:124-133`). | Works in `where`, `orderBy`, `groupBy`, `select`, AND derives stable IR identity automatically when `fieldKey` changes! Does not require `.fn.*` or `queryKey` for plain dynamic property reads. |
| **`orderBy` + `limit` + `offset`** | **YES** — Multi-column sorts (`orderBy` call order = precedence), `nulls: 'first' \| 'last'`, `lexical`/`locale`/`custom` collations, `NaN` follows Postgres float order. | Enable `BasicIndex`/`BTreeIndex` (or `autoIndex: 'eager', defaultIndexType: BasicIndex`) for `~38–80×` faster cold hydration and `~13×` faster delete refills. |
| **`groupBy` + aggregates** | **YES** — `count`, `sum`, `avg`, `min`, `max`, `having`. | **1.0.0-rc rule:** `groupBy` *without* an aggregate requires wrapping with `groupKeys(...)` (`GroupingOperatorRequiredError` otherwise). Single-field group `$key` encodes `null`/`undefined`/`boolean`/`bigint` — read `row.$key` instead of reconstructing. |
| **Joins, Includes & `unionAll`** | **YES** — `left`/`right`/`inner`/`full` equality joins (`eq` + `and`), hierarchical `include()` / `toArray()` / `materialize()`, `unionAll()`. | **1.0.0-rc rule:** Child queries in `.select()` must be wrapped in `include()`, `toArray()`, or `materialize()` (`IncludeOperatorRequiredError` otherwise). Joins do not support `or()` or `gt()` conditions. |
| **`like` / `ilike` Cmd+K search** | **YES** — SQL `%`/`_` two-pointer matcher (`ilike(person.name, '%acme%')`, 3-valued null semantics). | **NOT INDEXED!** `indexableOperations` is strictly `['eq', 'gt', 'gte', 'lt', 'lte', 'in']` (`functions.ts:621-628`). `like`/`ilike` always linear-scans the collection. Fast on hot `<5k–10k` collections; **must** push down to Postgres `pg_trgm` GIN indexes for 100k tables. |
| **React hooks (`useLiveQuery`, `useLiveSuspenseQuery`, `useLiveInfiniteQuery`)** | **YES** — Dependency arrays **removed** in `1.0.0-rc`. Pass `{ query: (q) => ... }`; structured IR derives identity automatically. | Opaque `.fn.where`/`.fn.select`/`.fn.having` **must** pass a nonempty `queryKey` (`UnhashableQueryIRError` otherwise). New `pool: pooledLiveQueries` option shares work across many identical-shape row queries (`eq(field, literal)` on eager sources; not supported with `DbClient` or Suspense). |
| **Error & health separation** | **YES** — `isError` removed; replaced by `isLoadingError` (initial load fail), `isCrashed` (local storage/invariant crash), `isSyncError` + `health` tree (post-ready sync degradation while keeping rows visible). | Ideal for offline/reconnecting banner without blanking the CRM table! |

### 6.2 Documented Memory & CPU Profile (`TanStack/db/scripts/bench/`)

Extracted directly from `TanStack/db`'s committed production-bundle benchmarks (Node 24.8, `NODE_ENV=production`, [`scripts/bench/query-fixture-isolation-2026-11-05.csv`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/scripts/bench/query-fixture-isolation-2026-11-05.csv) and [`scripts/bench/persisted-startup-2026-11-10.csv`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/scripts/bench/persisted-startup-2026-11-10.csv)):

#### Incremental Live Query Latency at **10,000 Rows** (`current`, production bundle)

| Query Shape (10k rows) | Operation | Unindexed Cold / Write | Indexed (`manual`) Cold / Write | Speedup |
|---|---|---|---|---|
| `list: newest 50 open` (filter + sort + limit) | Visible update | `29.33 ms` / **`0.020 ms`** | **`0.77 ms`** / **`0.021 ms`** | **38×** cold |
| `list: newest 50 open` | Visible delete (window refill) | `26.59 ms` / `4.526 ms` | **`0.75 ms`** / **`0.341 ms`** | **13×** delete |
| `list + author` (join) | Visible author update | `94.46 ms` / **`0.028 ms`** | **`1.20 ms`** / **`0.027 ms`** | **79×** cold |
| `list + comment count` (grouped aggregate) | Comment insert | `40.55 ms` / **`0.045 ms`** | **`1.51 ms`** / **`0.050 ms`** | **27×** cold |
| `list + 3 recent comments` (`include` + limit) | Comment insert | `30.64 ms` / **`0.031 ms`** | **`1.77 ms`** / **`0.035 ms`** | **17×** cold |
| `issue detail + comments` | Comment insert | `2.02 ms` / **`0.025 ms`** | **`0.35 ms`** / **`0.029 ms`** | **6×** cold |

#### Eager Persisted Startup & Heap Footprint (256-byte row payloads, `persisted-startup-2026-11-10.csv`)

| Eager Row Count | Restore Read Time | Ready Time (`readyMs`) | V8 Heap Delta (`heapAfter - heapBefore`) | Fits `openlangen` UX Contract? |
|---|---|---|---|---|
| **1,000 rows** | `7–12 ms` | `27–50 ms` | `~12–18 MB` | **YES** (sub-50 ms) |
| **10,000 rows** | `15–63 ms` | `180–479 ms` | `~53–81 MB` (`~5–8 KB/row`) | **YES** (hot collections cap) |
| **50,000 rows** | `42–109 ms` | **`1,001–1,770 ms`** | **`~238–285 MB`** (`~4.8–5.7 KB/row`) | **NO** (exceeds `<1 s` load & heavy RAM) |
| **100,000 rows** | *Not benchmarked in `TanStack/db`* | *Extrapolated: `>2–3 s`* | *Extrapolated: `>500 MB–1 GB`* (`Unverified:`) | **HARD NO** — MUST use `syncMode: 'on-demand'` |

> **Note:** Earlier summaries cited *"~0.7 ms to update 1 row in a 100,000-row sorted collection."* `TanStack/db`'s committed CI benchmark suite (`scripts/bench/incremental-update.ts:179`) tests scales **`[100, 1_000, 10_000]`** (where incremental updates are actually **`~0.02–0.05 ms`**, even faster!), and `persisted-startup` caps at **50,000** rows. `Unverified:` Exact Chrome browser heap and 100k-row `ilike` scan timings for realistic 1–2 KB CRM rows must be measured in the spike.

### 6.3 React 19 + TanStack Start (`vite@8.3.5`) SSR Hydration Requirements

Verified against [`docs/guides/ssr.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/ssr.md), [`packages/react-router-with-db/src/index.tsx`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/react-router-with-db/src/index.tsx), [`apps/web/src/router.tsx`](../../apps/web/src/router.tsx), and [`apps/web/vite.config.ts`](../../apps/web/vite.config.ts):

1. **Request isolation with `DbClient` + `collectionOptions` + `routerWithDbClient`:**
   - Never declare synced workspace collections as module-level `createCollection(...)` singletons in SSR routes—that leaks tenant data across concurrent server requests!
   - Define every collection via `collectionOptions(id, (client) => ...)` and create a fresh `new DbClient({ queryClient })` inside `getRouter()` in [`apps/web/src/router.tsx`](../../apps/web/src/router.tsx#L8-L26), composing `routerWithDbClient(router, dbClient)` alongside `setupRouterSsrQueryIntegration({ router, queryClient })`:

```tsx
// apps/web/src/router.tsx (SSR-safe integration blueprint)
import { DbClient } from '@tanstack/react-db'
import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { routerWithDbClient } from '@tanstack/react-router-with-db'

export const getRouter = () => {
  const queryClient = createQueryClient()
  const dbClient = new DbClient({ queryClient })

  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    context: { orpc, queryClient, dbClient },
    defaultPendingComponent: () => <Loader />,
    defaultNotFoundComponent: () => <div>Not Found</div>,
  })

  setupRouterSsrQueryIntegration({ router, queryClient })
  return routerWithDbClient(router, dbClient)
}
```

2. **Preventing `window` / `indexedDB` / OPFS Worker SSR crashes (`apps/web/vite.config.ts`):**
   - `createIndexedDB()` throws in Node (`indexed-db-wrapper.ts:34`), and `openBrowserWASQLiteOPFSDatabase()` throws `PersistenceUnavailableError` in Node (`opfs-database.ts:263`).
   - **Critical `apps/web/vite.config.ts` build hazard:** `apps/web/vite.config.ts:19` sets `ssr: { noExternal: command === "build" ? true : undefined }`, while `@tanstack/browser-db-sqlite-persistence/src/opfs-database.ts:6-7` imports `wa-sqlite.wasm?url&no-inline` and `./opfs-worker?worker&url` at module top-level.
   - **Rule:** Never statically import `@tanstack/browser-db-sqlite-persistence` or open WebSockets/BroadcastChannels/OPFS inside SSR-executed modules or route loaders. Guard persistence & `WorkspaceSyncCoordinator` inside a client-only module loaded via dynamic `import()` after `typeof window !== 'undefined'` (or inside a browser-only `DbClient` initializer).
3. **Strict `1.0.0-rc` SSR preload & identity rules ([`ssr.md:297-390`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/ssr.md#L297-L390)):**
   - Ordinary `useLiveQuery` renders loading/empty on SSR unless the route loader explicitly called `await dbClient.preloadLiveQuery(config)` or `await collection.preload()`. Another query incidentally warming the same collection throws on SSR.
   - **Share the exact config object `{ query }` between `preloadLiveQuery(cfg)` and `useLiveQuery(cfg)`:** `useLiveQuery(cfg.query)` (function form) derives a **different** identity hash from `useLiveQuery(cfg)` (config object form) and will miss the hydrated snapshot!
   - **Preload lifetime:** `dbClient.preloadLiveQuery()` has no per-query release method (only `dbClient.cleanup()`, which `routerWithDbClient` automatically calls in `router.serverSsr.onRenderFinished` on the server). Avoid calling `dbClient.preloadLiveQuery` on client-side route transitions without a cleanup policy.
   - **Manual indexes before compilation:** Create `BasicIndex`/`BTreeIndex` (or configure `autoIndex: 'eager', defaultIndexType: BasicIndex`) when initializing `DbClient`, not inside `sync()`.
   - **Hydration safety:** `routerWithDbClient` transports only the ordered live-query result snapshots (not raw D2 graphs or entire 100k collections); browser hooks render the server snapshot identically during React 19 hydration, start sync after commit, and atomically swap to the live differential-dataflow result once ready.

---

## 7. `Unverified:` Items Requiring Runtime Verification in the 3-Day Validation Spike

1. **`Unverified:` `vite build` (`vite@8.3.5` + `nitro@3.0.260903-beta` + `ssr.noExternal: true`) with `@tanstack/browser-db-sqlite-persistence`:** Confirm dynamic `import('@tanstack/browser-db-sqlite-persistence')` cleanly emits `wa-sqlite.wasm` and `opfs-worker.js` in the client bundle without breaking the Nitro SSR server build.
2. **`Unverified:` Composing `setupRouterSsrQueryIntegration` + `routerWithDbClient` together:** Both wrap `router.options.dehydrate`, `router.options.hydrate`, and `router.options.Wrap` (`react-router-with-db/src/index.tsx:35-138` preserves `originalOptions.Wrap`/`dehydrate`/`hydrate`). Verify composition order in `apps/web` with TanStack Start SSR + client navigation.
3. **`Unverified:` Combining `WorkspaceSyncCoordinator` (1 WS leader) with `persistedCollectionOptions` + `BrowserCollectionCoordinator`:** Verify that having only the WS leader call `begin()/write()/commit()` while follower tabs leave their `sync()` passive causes `BrowserCollectionCoordinator` to fan out `tx:committed` cleanly without stalled follower readiness (`markReady()`) or double writes.
4. **`Unverified:` Real Chrome 10k-row `ilike` Cmd+K latency and 100k-row `on-demand` + `invalidateLoadedSubsets()` round-trip** with realistic 1.5 KB CRM rows (`person`/`custom_record` with 15 JSONB fields) and Safari Private Mode `PersistenceUnavailableError` fallback UX.
5. **`Unverified:` `persistedCollectionOptions` + `deleteDatabase` / OPFS `removeEntry` race during member revocation** when multiple tabs hold OPFS worker handles simultaneously (`database.close()` waits for in-flight queries and active OPFS handles).

---

## Primary Sources Cited

- **TanStack DB Repository (`TanStack/db` at `eac952d18b4f6954c272a0544d9cc3c845ffdaa7`, `2026-12-01`):**
  - Core types & sync contract: [`packages/db/src/types.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/types.ts), [`packages/db/src/collection/sync.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/collection/sync.ts), [`packages/db/src/collection/state.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/collection/state.ts)
  - Transactions & rollback: [`packages/db/src/transactions.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/transactions.ts)
  - Query compiler, JSON paths, `ilike`, indexes & `OrderedSourceLoader`: [`packages/db/src/query/builder/ref-proxy.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/builder/ref-proxy.ts), [`packages/db/src/query/compiler/evaluators.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/compiler/evaluators.ts), [`packages/db/src/query/compiler/func-evaluators.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/compiler/func-evaluators.ts), [`packages/db/src/query/builder/functions.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/builder/functions.ts), [`packages/db/src/query/expression-helpers.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/expression-helpers.ts), [`packages/db/src/query/live/ARCHITECTURE.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/query/live/ARCHITECTURE.md)
  - IndexedDB & OPFS SQLite persistence + multi-tab coordinator: [`packages/db/src/indexed-db.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/indexed-db.ts), [`packages/db/src/indexed-db-wrapper.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db/src/indexed-db-wrapper.ts), [`packages/browser-db-sqlite-persistence/src/opfs-database.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/browser-db-sqlite-persistence/src/opfs-database.ts), [`packages/browser-db-sqlite-persistence/src/opfs-worker.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/browser-db-sqlite-persistence/src/opfs-worker.ts), [`packages/browser-db-sqlite-persistence/README.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/browser-db-sqlite-persistence/README.md), [`packages/db-sqlite-persistence-core/src/persisted.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db-sqlite-persistence-core/src/persisted.ts), [`packages/db-sqlite-persistence-core/src/broadcast-coordinator.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db-sqlite-persistence-core/src/broadcast-coordinator.ts), [`packages/db-sqlite-persistence-core/src/sqlite-core-adapter.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/db-sqlite-persistence-core/src/sqlite-core-adapter.ts)
  - SSR & TanStack Start router adapter: [`packages/react-router-with-db/src/index.tsx`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/packages/react-router-with-db/src/index.tsx)
  - Official guides: [`migrate-to-1-0-rc.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/migrate-to-1-0-rc.md), [`sqlite-persistence.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/sqlite-persistence.md), [`indexed-db-collection.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/collections/indexed-db-collection.md), [`local-storage-collection.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/collections/local-storage-collection.md), [`collection-options-creator.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/collection-options-creator.md), [`mutations.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/mutations.md), [`live-queries.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/live-queries.md), [`query-collection.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/collections/query-collection.md), [`ssr.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/docs/guides/ssr.md)
  - Committed production benchmarks: [`scripts/bench/README.md`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/scripts/bench/README.md), [`scripts/bench/incremental-update.ts`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/scripts/bench/incremental-update.ts), [`scripts/bench/query-fixture-isolation-2026-11-05.csv`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/scripts/bench/query-fixture-isolation-2026-11-05.csv), [`scripts/bench/persisted-startup-2026-11-10.csv`](https://github.com/TanStack/db/blob/eac952d18b4f6954c272a0544d9cc3c845ffdaa7/scripts/bench/persisted-startup-2026-11-10.csv)
- **npm Registry Metadata (checked `2026-12-07`):** `https://registry.npmjs.org/@tanstack/db` (`latest: 1.0.0-rc.1.7`, `rc: 1.0.0-rc.1`)
- **Local `openlangen` Repository:** [`apps/web/package.json`](../../apps/web/package.json), [`apps/web/vite.config.ts`](../../apps/web/vite.config.ts), [`apps/web/src/router.tsx`](../../apps/web/src/router.tsx), [`apps/web/src/routes/_auth/w/$workspaceSlug.tsx`](../../apps/web/src/routes/_auth/w/$workspaceSlug.tsx), [`docs/research/sync-engine-alternatives-zero-vs-cloudflare.md`](sync-engine-alternatives-zero-vs-cloudflare.md)
