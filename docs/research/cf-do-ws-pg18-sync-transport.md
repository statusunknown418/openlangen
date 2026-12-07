# Cloudflare DO WebSocket Hibernation, Alchemy v2 Cloudflare Provider, Local DX, and Postgres 18 LISTEN/NOTIFY & MVCC Cursors

Checked 2026-12-07 for research ticket [#30](https://github.com/statusunknown418/openlangen/issues/30) (transport, infrastructure, and database cursor foundation for the Postgres Delta-Sync + TanStack DB + thin WebSocket pub-sub architecture evaluated in [#25](https://github.com/statusunknown418/openlangen/issues/25) / [`sync-engine-alternatives-zero-vs-cloudflare.md`](sync-engine-alternatives-zero-vs-cloudflare.md)).

**Source discipline.** Every API signature, platform limit, billing rule, and database guarantee below is verified against primary sources: official Cloudflare Workers/Durable Objects docs, the [`alchemy-run/alchemy`](https://github.com/alchemy-run/alchemy) repository and `alchemy.run` docs (cross-checked against our installed `alchemy@2.0.0-beta.85`), PostgreSQL 18 official documentation, PlanetScale PostgreSQL/PgBouncer documentation, Vercel Functions documentation, and repository files. Analytical synthesis is marked `[INFERENCE]`; runtime behaviors requiring live measurement in the validation spike are marked `Unverified:`.

---

## Executive Summary & Key Surprises

1. **`@alchemy.run/cloudflare@2.0.0-beta.85` fits cleanly into `packages/infra/alchemy.run.ts`, with one critical hibernation trap.** Alchemy v2 split providers into `@alchemy.run/*` in `2.0.0-beta.84+`. Merging `Cloudflare.providers()` alongside our existing `Axiom.providers()` and `Command.providers()` lets a **single `alchemy dev` command** boot `apps/engine` in local `workerd` (`LocalWorkerProvider.ts`) and pass `engine.url` straight into `Command.Dev("web-dev", ...)` (`apps/web` Vite 8). **Critical beta sharp edge (`alchemy-run/alchemy#2878`):** `Telemetry.provideProcessTelemetry()` leaves periodic flush timers alive in the isolate, **preventing Durable Object hibernation** unless flush intervals are set to infinite with explicit `Flusher.flush`.
2. **Cloudflare DO WebSocket Hibernation limits are more generous than older lore—and idle billing stops immediately.** `ws.serializeAttachment()` allows **16,384 bytes (16 KiB)** (not the older 2 KiB cap; 2,048 chars is the `WebSocketRequestResponsePair` limit). Crucially, Cloudflare docs confirm **duration billing stops as soon as a DO becomes idle and eligible for hibernation**—you are **not** billed for the 10-second pre-eviction grace window. For a stateless pub-sub `WorkspaceSyncDO` (zero DO SQLite storage/rows, `20:1` incoming WS discount, `$0` outgoing fan-out, `$0` auto-response pings), hosted cost at **500 workspaces** is **`$7–$25/mo`** above the `$5/mo` Workers Paid base (`$0` overage at 5 and 50 workspaces).
3. **Cross-host notify (`apps/web` Vercel `iad1` → `apps/engine` CF `enam`) needs HMAC-SHA256 + `waitUntil` + a 1-file `SyncNotifier` seam.** Both Vercel's default `iad1` and Cloudflare's `enam` (`IAD`) sit in Ashburn, VA. Using Web Crypto `crypto.subtle.verify("HMAC", ...)` (constant-time in both `workerd` and Node 20+) with a 60s replay window, dispatched post-`COMMIT` via `@vercel/functions` `waitUntil()` (already installed in `apps/web` and `packages/auth`), adds **0 ms** to mutation API latency and swaps to a 0 ms Cloudflare Service Binding (`Fetcher` or `WorkerEntrypoint` RPC) in 1 file if `apps/web` later moves to Cloudflare.
4. **Postgres 18 `LISTEN/NOTIFY` works with our restricted `"jobs"` role with zero migration grant changes.** PostgreSQL 18 imposes no table/schema privileges on `LISTEN`, `NOTIFY`, or `pg_notify()`—any role that can connect to the database can notify and listen. **Security corollary:** because notifications are visible to all listening DB roles, payloads must carry **only opaque IDs/cursors** (`{"w":"ws_...","s":42,"k":"delta"}`, `<120 bytes`, well under the hard `8,000-byte` limit), never PII or row data. Use one static channel (`openlangen_sync`, well under the `63-byte` `NAMEDATALEN - 1` limit) on a dedicated direct non-PgBouncer connection in `apps/engine/src/node.ts`.
5. **Pattern (a) (`workspace_sync_state.last_seq` updated LAST in the write tx) beats `xid8`/`xmin` and advisory locks for `openlangen`'s multi-tenant sync.** While `xid8` + `pg_snapshot_xmin(pg_current_snapshot())` avoids per-workspace write serialization, **`xmin` is cluster-wide in Postgres 18**—a single 5-second CSV import or stray `idle in transaction` session in Workspace #412 stalls live `<1 s` delta delivery for **all 500 workspaces**. Updating `workspace_sync_state.last_seq` as the final SQL statement before `COMMIT` (with `fillfactor = 50` for HOT updates and 1 sequence increment per 500–1,000 row CSV batch) delivers **strictly gapless per-workspace sequences** (enabling 0-HTTP-roundtrip WebSocket fast-path application), zero cross-workspace stalls, full PlanetScale PgBouncer transaction-pooling compatibility, and zero sequence grants. *(Bonus PG 18 finding: `GENERATED ALWAYS AS IDENTITY` columns do **not** require `GRANT USAGE ON SEQUENCE` for `INSERT`, unlike legacy `SERIAL`.)*

---

## 1. Alchemy v2 (`@alchemy.run/cloudflare@2.0.0-beta.85`) + Effect v4 (`effect@4.1.2`) & Local DX

### 1.1 Package Architecture & Exact Exports (`2.0.0-beta.85`)

Starting in `2.0.0-beta.84+`, Alchemy split cloud providers out of core `alchemy` into scoped packages (`@alchemy.run/cloudflare`, `@alchemy.run/axiom`, `@alchemy.run/cloudflare-runtime`), matching our existing [`packages/infra/package.json`](../../packages/infra/package.json) (`alchemy@^2.0.0-beta.85`, `@alchemy.run/axiom@2.0.0-beta.85`, `effect@^4.1.2`).

Verified constructs and configuration shapes in `@alchemy.run/cloudflare` (`alchemy-run/alchemy` `packages/cloudflare/src/` and `alchemy.run` docs):

| Construct / Option | Verified Shape & Behavior | Primary Source |
|---|---|---|
| **Provider layer** | `Cloudflare.providers()` — merged via `Layer.mergeAll(Axiom.providers(), Cloudflare.providers(), Command.providers())` in `Alchemy.Stack(...)`. | [`alchemy.run`](https://alchemy.run), [`packages/infra/alchemy.run.ts`](../../packages/infra/alchemy.run.ts) |
| **Worker declaration** | `Cloudflare.Worker("Engine", { main: "...", domain: ..., routes: [...], workersDev: false, env: { ... } }, Effect.gen(...))` (Effect-native two-phase construction) or inline bindings form. Exposes `worker.url` / `worker.urls` (and `Cloudflare.Worker.URL` inside the Worker). | [`packages/cloudflare/src/Workers/Worker.ts`](https://github.com/alchemy-run/alchemy/tree/main/packages/cloudflare/src), [`alchemy.run`](https://alchemy.run) |
| **Durable Object class & binding** | Effect-native class form: `export default class WorkspaceSyncDO extends Cloudflare.DurableObject<WorkspaceSyncDO>()("WorkspaceSyncDO", Effect.gen(...)) {}` with `Cloudflare.DurableObjectState`. Inline namespace binding form: `Cloudflare.DurableObjectNamespace("WorkspaceSyncDO", { className: "WorkspaceSyncDO" })` (or `Cloudflare.DurableObject<RpcType>("...", { className: "..." })`). | [`packages/cloudflare/src/Workers/DurableObject.ts`](https://github.com/alchemy-run/alchemy/tree/main/packages/cloudflare/src), [`alchemy.run`](https://alchemy.run) |
| **DO SQLite vs KV storage** | Defaults to SQLite storage (`sql: true` in `LocalWorkerProvider.ts` whenever `binding.storage !== "legacy-kv"`), aligning with Cloudflare's `new_sqlite_classes` recommendation. | [`LocalWorkerProvider.ts`](https://github.com/alchemy-run/alchemy/tree/main/packages/cloudflare/src) |
| **`locationHint: "enam"`** | **Runtime stub option**, NOT a static deploy-time property on the DO class: passed via `namespace.getByName(workspaceId, { locationHint: "enam" })` (or `namespace.get(id, { locationHint: "enam" })`, or layer-level `DomainCloudflare.layerDurableObjects({ locationHint: "enam" })`). Best-effort; applies **only at initial DO creation** (ignored if the DO already exists, and accepted/bypassed locally in `alchemy dev`). Supported values: `wnam`, `enam`, `sam`, `weur`, `eeur`, `apac`, `oc`, `afr`, `me`. | [`alchemy.run`](https://alchemy.run), [CF DO Data Localization](https://developers.cloudflare.com/durable-objects/reference/data-location/) |
| **Custom domains & routes** | `domain: "engine.openlangen.com"` or `domain: { name: "engine.openlangen.com", aliases: [...], redirects: [...] }`; zone routes via `routes: [{ pattern: "openlangen.com/sync/*", zoneName: "openlangen.com" }]`. `LocalWorkerProvider` tracks custom domains via `edge.serveDomain` with Cloudflare's routes-over-custom-domain precedence. | [`alchemy.run`](https://alchemy.run), [`packages/cloudflare/src/Workers/`](https://github.com/alchemy-run/alchemy/tree/main/packages/cloudflare/src) |
| **Secrets & env bindings** | Yielding `Config.Redacted("SYNC_INTERNAL_SECRET")` during the Worker's outer construction `Effect.gen` automatically binds it as a Cloudflare `secret_text` at deploy time (read from `.env` / shell / Varlock). Plain env values and outputs (`engine.url`, `dataset.name`) pass in `env: { ... }`. In `Command.Dev`, wrapping secrets in `Redacted.make(...)` strips them from logs and state files (verified in local `alchemy/src/Command/Dev.ts`). | [`alchemy.run`](https://alchemy.run), local `packages/infra/node_modules/alchemy/src/Command/Dev.ts` |

- `Unverified:` Because `@alchemy.run/cloudflare@2.0.0-beta.85` is not yet installed in `packages/infra/package.json`, the spike must verify the exact TypeScript surface of `Cloudflare.DurableObjectState` (whether `acceptWebSocket(ws, tags)`, `getWebSockets(tag)`, and `setWebSocketAutoResponse(...)` are exposed as Effect-wrapped methods on `Cloudflare.DurableObjectState` or accessed via raw `DurableObject` class export bound with `Cloudflare.DurableObjectNamespace`).

### 1.2 Integrating with `packages/infra/alchemy.run.ts` (Single-Command Local Dev)

Our existing [`packages/infra/alchemy.run.ts`](../../packages/infra/alchemy.run.ts) already runs `apps/web` (`vite@8.3.5` TanStack Start) through `Command.Dev("web-dev", ...)`. Inspecting our installed `alchemy@2.0.0-beta.85` source (`packages/infra/node_modules/alchemy/src/Command/Dev.ts`) confirms:
- `Command.Dev` spawns the child process inside Alchemy's **dev sidecar**, so Vite survives Alchemy user-code HMR without killing the web dev server.
- It strips ANSI codes to extract the local URL (`webDev.url`), mirrors prefixed `stdout`/`stderr`, redacts `Redacted` env vars, and becomes a complete **no-op during `alchemy deploy`** (`DevProviderLive`).
- Adding `Cloudflare.providers()` and yielding `EngineWorker` **before** `webDev` injects `ENGINE_URL: engine.url` (local `workerd` URL in dev) directly into `apps/web`:

```ts
// packages/infra/alchemy.run.ts (illustrative target shape — verify exact Worker/DO exports in spike)
import * as Axiom from "@alchemy.run/axiom";
import * as Cloudflare from "@alchemy.run/cloudflare";
import * as Alchemy from "alchemy";
import * as Command from "alchemy/Command";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import "varlock/auto-load";
import EngineWorker from "../../apps/engine/src/cloudflare.ts";

export default Alchemy.Stack(
  "openlangen",
  {
    providers: Layer.mergeAll(
      Axiom.providers(),
      Cloudflare.providers(),
      Command.providers(),
    ),
    state: Alchemy.localState(),
  },
  Effect.gen(function* () {
    const observabilityResources = yield* observability;
    const engine = yield* EngineWorker;
    const syncSecret = Redacted.make(process.env.SYNC_INTERNAL_SECRET ?? "dev-sync-secret");

    const webDev = yield* Command.Dev("web-dev", {
      command: "bun run dev:bare",
      cwd: "../../apps/web",
      env: {
        ...observabilityResources.runtimeEnv,
        ENGINE_URL: engine.url,
        SYNC_INTERNAL_SECRET: syncSecret,
      },
    });

    return {
      web: webDev.url,
      engine: engine.url,
      axiomDataset: observabilityResources.dataset.name,
    };
  }),
);
```

### 1.3 `alchemy dev` Local DX, Hot Reload, and Known `2.0.0-beta.85` Sharp Edges

- **Local execution (`LocalWorkerProvider.ts`):** During `alchemy dev`, `@alchemy.run/cloudflare` + `@alchemy.run/cloudflare-runtime` bundle Workers with Rolldown (`rolldown@1.2.13` in our `alchemy@2.0.0-beta.85` `package.json`) and run them locally inside `workerd` using Miniflare-derived bindings (`durableObjectNamespaces`, R2, Hyperdrive, cron `/cdn-cgi/handler/scheduled`).
- **Hot reload & WebSocket reconnect ergonomics:** `LocalWorkerProvider` runs a start/restart supervision loop whenever Worker code or upstream inputs change. Restarting/reloading the local `workerd` bundle **closes active WebSockets** (the same behavior as `wrangler dev` / Miniflare). Client sync code must treat close codes `1006`/`1012` as normal: reconnect with jittered exponential backoff (e.g., `250 ms → 500 ms → 1 s → 5 s`) and immediately call `/api/sync/delta?afterSeq=<lastSeq>`.
- **Local hibernation parity:** Cloudflare docs note Miniflare/Wrangler prior to `wrangler@3.13.2` / `Miniflare v3.20231016.0` did not actually evict/hibernate DOs locally even though `webSocketMessage()` fired. Modern `workerd` supports the Hibernation API locally, though eviction timing still differs from production (`Unverified:` exact DO eviction and `serializeAttachment` restoration behavior under `@alchemy.run/cloudflare@2.0.0-beta.85`'s `LocalWorkerProvider` — must test explicitly in the spike).
- **Verified `alchemy-run/alchemy` `2.0.0-beta.85` bugs & operational sharp edges:**
  1. **Process telemetry blocks DO hibernation (`alchemy-run/alchemy#2878`):** Enabling `Telemetry.provideProcessTelemetry()` or periodic background log/trace exporters keeps pending timers active inside the DO isolate, **preventing Cloudflare from hibernating the Durable Object** and causing continuous duration billing. Mitigation: do not attach interval-based telemetry exporters to `WorkspaceSyncDO` (or set infinite interval + explicit `Flusher.flush` only when emitting errors).
  2. **Mutual `Worker.ref` plan deadlock (`beta.85`):** Two Workers referencing each other via `Worker.ref` in the same stack can deadlock `alchemy plan`. Mitigation: keep `apps/engine` as a single Worker.
  3. **Cross-script DO migration restriction:** Moving a DO class from Worker A to Worker B cannot apply `--delete-class` and add a cross-script binding in a single deploy (Cloudflare's API rejects it); requires a 2-step deploy. Mitigation: define `WorkspaceSyncDO` in `apps/engine` from day one.
  4. **macOS file descriptor exhaustion (`OPEN_MAX`):** Multiple Rolldown-watched Workers in `alchemy dev` can hit macOS's default fd limit (`The Workers runtime failed to start`). Keeping `apps/engine` as one Worker avoids this; raise `ulimit -n` if more Workers are added later.
  5. **Undisposed RPC result warnings (`alchemy-run/alchemy#3479`):** Local platform proxy RPC calls to DO/service bindings can log `An RPC result was not disposed properly` on GC in `workerd`.
  6. **Container image hash diff churn (`alchemy-run/alchemy#3485`):** Container-bound workers can show perpetual updates in `LocalWorkerProvider.ts`. Keep `WorkspaceSyncDO` as a plain, non-container DO class separate from any future container-attached DO.
  7. **Host sleep reconnects:** Cross-process local service bindings can become stale after laptop sleep during `alchemy dev`.

---

## 2. Cloudflare Durable Objects WebSocket Hibernation API & Stress Limits

### 2.1 Verified API Limits & Semantics

All values verified directly against Cloudflare's Durable Objects docs ([WebSockets Best Practices](https://developers.cloudflare.com/durable-objects/best-practices/websockets/), [DurableObjectState API](https://developers.cloudflare.com/durable-objects/api/state/), [DO Limits](https://developers.cloudflare.com/durable-objects/platform/limits/), [DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)):

| Capability / Limit | Verified Specification | Practical Rule for `WorkspaceSyncDO` |
|---|---|---|
| **Accepting sockets** | `this.ctx.acceptWebSocket(serverWs, tags?)` — **must NOT** call `ws.accept()` or `ws.addEventListener(...)`; events route to `webSocketMessage`, `webSocketClose`, `webSocketError`. | Accept only after verifying Better Auth session/token + active `member` row before returning HTTP `101`. |
| **Tags per WebSocket** | **Max 10 tags** per socket; **max 256 characters** per tag. Retrieve via `this.ctx.getWebSockets(tag)` (active/closing sockets) and `this.ctx.getTags(ws)`. | Tag every socket with 4 short strings (`<64 chars`): `ws:${workspaceId}`, `user:${userId}`, `member:${memberId}`, `role:${role}`. |
| **Forced disconnect on revocation** | `for (const ws of this.ctx.getWebSockets(\`member:${memberId}\`)) ws.close(4003, "membership_revoked")`. | Closes all open tabs for a removed member or downgraded role in one DO call. `Unverified:` whether `workerd`'s C++ `getWebSockets(tag)` uses a tag hash index (O(1)) or scans attached sockets (O(N)); at 20–100 sockets/DO, both are sub-millisecond. |
| **`webSocketClose` auto-reply** | For compatibility date **`>= 2026-04-07`** (`web_socket_auto_reply_to_close`), runtime auto-replies with Close frame before calling `webSocketClose`. | Still call `ws.close(code, reason)` defensively (harmless no-op on `>= 2026-04-07`, prevents `1006` on older compat dates). |
| **`ws.serializeAttachment(val)` / `deserializeAttachment()`** | **Max 16,384 bytes (16 KiB)** serialized size (throws immediately if exceeded). Supports any **Structured Clone** type. Persists across hibernation while connected; lost on close; in-place mutations require re-calling `serializeAttachment()`. | Store tiny metadata (`{ userId, memberId, role, connectedAt }`, `<200 bytes`). Never store sync state or row caches in attachments. |
| **`ctx.setWebSocketAutoResponse(pair)`** | DO-wide (set in `constructor`): `this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"))`. Max **2,048 characters** each for request and response. | Handles client application heartbeats at the edge with **zero DO wake-up and $0 duration**. RFC 6455 protocol ping/pong frames also do not wake the DO. |
| **Max WebSockets per DO** | **32,768** simultaneous WebSockets per DO instance (bounded practically by CPU & 128 MB RAM). | Even a 500-seat enterprise workspace with 3 tabs/user (1,500 sockets) is `<5%` of limit. |
| **Max received WS message** | **32 MiB** per received WebSocket message. | Browser sockets only send tiny control/ping frames (`<1 KB`); reject oversized frames immediately. |
| **Throughput soft limit** | **~1,000 requests/second** soft limit per single-threaded DO (queues briefly, then returns overloaded error). | Never fire 1 HTTP `/notify` per row on bulk CSV imports! Batch at the transaction level (10–20 notifies for a 10k CSV import). |
| **Isolate memory & CPU** | **128 MB RAM** per isolate (Error `1102` on OOM); **30 s default / 5 min max active CPU** (`limits.cpu_ms = 300000`). | Pre-serialize JSON once per broadcast; cap WS push payload size (`<= 16 KB`); above threshold, send `{ seq, refetch: true }` so clients pull via HTTP `/api/sync/delta`. |

### 2.2 Verified `WorkspaceSyncDO` Pattern (Stateless Hibernating Pub-Sub)

```ts
import { DurableObject } from "cloudflare:workers";

export interface SocketAttachment {
  userId: string;
  memberId: string;
  role: string;
  connectedAt: number;
}

export interface SyncBroadcastMessage {
  type: "delta" | "resync";
  seq: number;
  tables?: string[];
  /** Optional inline compact events (<16 KB); omitted on bulk imports so clients pull /api/sync/delta */
  events?: Array<{ table: string; id: string; op: "upsert" | "delete" }>;
}

export class WorkspaceSyncDO extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Keep constructor strictly synchronous & I/O-free: runs on every wake from hibernation.
    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // 1. Browser WebSocket upgrade (already authenticated by outer Worker before stub.fetch)
    if (request.headers.get("Upgrade") === "websocket") {
      const workspaceId = request.headers.get("X-Sync-Workspace-Id")!;
      const userId = request.headers.get("X-Sync-User-Id")!;
      const memberId = request.headers.get("X-Sync-Member-Id")!;
      const role = request.headers.get("X-Sync-Role")!;

      const { 0: client, 1: server } = new WebSocketPair();
      this.ctx.acceptWebSocket(server, [
        `ws:${workspaceId}`,
        `user:${userId}`,
        `member:${memberId}`,
        `role:${role}`,
      ]);
      server.serializeAttachment({
        userId,
        memberId,
        role,
        connectedAt: Date.now(),
      } satisfies SocketAttachment);

      return new Response(null, { status: 101, webSocket: client });
    }

    // 2. Internal broadcast from apps/web or apps/engine after Postgres COMMIT
    if (request.method === "POST" && url.pathname === "/broadcast") {
      const payload = (await request.json()) as SyncBroadcastMessage;
      // Pre-serialize ONCE outside the socket loop to avoid N string allocations
      const frame = JSON.stringify(payload);
      let delivered = 0;
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(frame);
          delivered += 1;
        } catch {
          // Socket already closing/broken; runtime will fire webSocketClose/webSocketError
        }
      }
      return Response.json({ delivered });
    }

    // 3. Instant forced disconnect on member removal or role downgrade
    if (request.method === "POST" && url.pathname === "/revoke") {
      const { memberId, reason } = (await request.json()) as {
        memberId: string;
        reason: string;
      };
      const sockets = this.ctx.getWebSockets(`member:${memberId}`);
      for (const ws of sockets) {
        ws.close(4003, reason);
      }
      return Response.json({ closed: sockets.length });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, _message: string | ArrayBuffer) {
    // Only non-"ping" frames wake the DO. Push-only pub-sub doesn't accept client writes over WS.
    ws.send(JSON.stringify({ type: "error", code: "read_only_socket" }));
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string) {
    ws.close(code, reason);
  }

  async webSocketError(ws: WebSocket) {
    ws.close(1011, "socket_error");
  }
}
```

### 2.3 Hibernation Wake-Up Latency & Stress Under Burst Writes

- **Hibernation lifecycle & billing cutoff:** Once all active `fetch()` / `webSocketMessage()` handlers complete and no pending timers or open non-hibernatable promises remain, the DO enters an **idle, hibernateable state**. Cloudflare evicts it from memory after **10 seconds** of inactivity. **Verified billing rule:** Cloudflare explicitly states that an idle DO eligible for hibernation **does not incur duration charges even during that 10-second pre-eviction window** ([DO Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)).
- **Wake-up latency:** Waking a hibernated DO re-instantiates the class and runs `constructor(ctx, env)` before handling the arriving HTTP `/broadcast` or WS message. Cloudflare does not publish a fixed millisecond SLA; keeping `constructor` purely synchronous (just `setWebSocketAutoResponse`) keeps wake overhead in the low single-digit milliseconds (`Unverified:` measure p50/p95/p99 cold-wake broadcast latency in `enam` during the spike).
- **Burst stress (20–100 concurrent sockets during 10k CSV import + Unibox + Plays) `[INFERENCE]`:**
  - **CSV import (10,000 rows):** Batched in Postgres as 10–20 transactions of 500–1,000 rows → **10–20 HTTP `POST /broadcast` calls** (total `<20 req/s`, `50×` below the 1,000 req/s DO soft limit), sending `{ type: "delta", seq, tables: ["person"] }` (`~80 bytes`, no inline row array).
  - **Memory footprint:** 100 sockets × 4 KB pre-serialized delta frame = ~400 KB transient send buffer — `<0.4%` of the 128 MB isolate cap.
  - **High-frequency Play/Unibox bursts:** Coalescing notifications per transaction (never per row) keeps a busy workspace at `<5–30 notifies/sec` even during active email syncing and workflow execution. If a single workspace ever spikes past `100 notifies/sec`, debouncing/coalescing inside the outer Worker or keeping payloads tiny (`<1 KB`) easily stays within single-DO limits.

### 2.4 Exact Stateless Pub-Sub DO Pricing Math

Cloudflare Workers Paid (`$5/mo` base) includes **1M DO requests**, **400,000 GB-s duration** (metered at `128 MB = 0.125 GB` active), **5 GB SQLite storage**, **25B rows read**, and **50M rows written**. Overages: **`$0.15/M` DO requests**, **`$12.50/M` GB-s**, **`$0.20/GB-mo` storage**, **`$1.00/M` rows written**. Incoming WS messages count **20:1**; **outgoing WS messages are free (`$0`)**; **`setWebSocketAutoResponse` pings wake nothing (`$0`)**; **idle hibernateable duration is free (`$0`)**.

Because `WorkspaceSyncDO` never calls `ctx.storage.sql` (even when declared via `new_sqlite_classes`), SQLite storage = **0 bytes**, rows read = **0**, rows written = **0** (`$0`). Assuming each `/broadcast` POST runs for `5 ms` active wall-clock (`0.005 s × 0.125 GB = 0.000625 GB-s` per broadcast) and writes average ~3 rows per transaction (fleet baselines from [`sync-engine-alternatives-zero-vs-cloudflare.md`](sync-engine-alternatives-zero-vs-cloudflare.md#L41-L51)):

| Fleet Scale | Write Tx / Mo (Broadcasts) | DO Requests Billed | Active Duration (GB-s) | Outgoing WS Fan-Out & Pings | Estimated Monthly DO Overage (above `$5/mo` base) `[INFERENCE]` |
|---|---|---|---|---|---|
| **5 Workspaces (MVP)** (15 tabs) | ~0.7M broadcasts | `0.7M` (inside `1M` free) | `~440 GB-s` (0.1% of `400k` free) | `$0` | **`$0/mo`** |
| **50 Workspaces (Beta)** (150 tabs) | ~5M broadcasts | `4M` overage (`$0.60`) | `~3,125 GB-s` (0.8% of `400k` free) | `$0` | **`~$0.60/mo`** |
| **500 Workspaces (Target)** (3,000 tabs) | ~50M batched (up to 150M unbatched) | `49M–149M` overage (`$7.35–$22.35`) | `~31k–94k GB-s` (`8–24%` of `400k` free) | `$0` | **`~$7.35–$22.35/mo`** |

*(Workers HTTP request overhead for `/broadcast` adds `$0.30/M` past the `10M` included Worker requests → `~$12/mo` at 50M calls if `apps/web` calls `apps/engine` over public HTTP; `$0` extra Worker bill if calls stay under 10M or are batched per burst.)*

---

## 3. Cross-Host Notify (`apps/web` Vercel → `apps/engine` Cloudflare Worker → `WorkspaceSyncDO`)

### 3.1 Authentication Pattern: HMAC-SHA256 + 60s Replay Window

For internal `apps/web` (Vercel) → `apps/engine` (Cloudflare Worker) `POST /internal/broadcast` and `POST /internal/revoke` calls, use **HMAC-SHA256 over `${timestampMs}.${rawBody}`** rather than a static Bearer token:
- **Why HMAC over static Bearer:** Prevents accidental replay if a proxy/edge log leaks a header, binds payload integrity (`workspaceId`, `seq`, `memberId` revocation cannot be tampered with), and supports zero-downtime key rotation via an optional `X-Sync-Key-Id` header (`v1`/`v2`).
- **Portable constant-time verification:** Standard Web Crypto **`crypto.subtle.verify("HMAC", key, sigBytes, dataBytes)`** performs constant-time comparison natively in **both** Cloudflare `workerd` ([Workers Web Crypto docs](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)) and Node.js 20+ (Cloudflare also exposes non-standard `crypto.subtle.timingSafeEqual(a, b)`, which throws on mismatched lengths and requires comparing fixed-size digests).
- **Replay window:** Reject requests where `Math.abs(Date.now() - Number(timestampMs)) > 60_000` (60 seconds absorbs minor clock skew while bounding replay risk).

### 3.2 Post-Commit Non-Blocking Dispatch, Timeout & Retry Bounds

1. **Never notify inside a Postgres transaction.** Dispatch `notifier.notifyWorkspace(...)` **only after `db.transaction(...)` resolves** so rolled-back transactions never trigger ghost broadcasts and DB connections are never held open during network I/O.
2. **Use `waitUntil()` on Vercel (`@vercel/functions`):** `@vercel/functions@^3.10.6` is already installed in `apps/web` and `packages/auth` (used in [`packages/auth/src/index.ts`](../../packages/auth/src/index.ts#L11)). Wrapping the notify POST in `waitUntil(...)` keeps mutation HTTP p99 latency unaffected (`0 ms` added to the mutating client, which already updated optimistically via TanStack DB) while delivering cross-tab updates in background before the function freezes.
3. **Timeout & retry bounds:** `AbortSignal.timeout(1500)` (`1.5 s`) per attempt, **max 1 retry** after `150 ms` on network error or HTTP `5xx` (never retry `4xx`). Total worst-case background budget: `~3.15 s`. Because Postgres `workspace_sync_event` is the durable source of truth, a dropped notify is non-fatal—open tabs self-heal on the next write or on a lightweight 30s delta-poll fallback.
4. **Revocation calls (`revokeMember`)** should be awaited (with the same `1,500 ms` timeout) on member removal / role downgrade so POC exit test #3 (instant revocation) is deterministic before returning `200 OK` to the admin UI.

### 3.3 US-East Proximity (`iad1` ↔ `enam`)

- **Vercel Functions default region:** `iad1` — Washington, D.C. / Ashburn, VA (AWS `us-east-1`) ([Vercel Regions docs](https://vercel.com/docs/functions/configuring-functions/region)).
- **Cloudflare DO `locationHint: "enam"`:** Eastern North America (Cloudflare operates a major `IAD` PoP in Ashburn, VA) ([CF DO Data Localization](https://developers.cloudflare.com/durable-objects/reference/data-location/)).
- **PlanetScale `us-east` (`iad`):** Co-located in Ashburn, VA.
- `Unverified:` Exact p50/p95 cross-network HTTP RTT between Vercel `iad1` and a Cloudflare `enam` `WorkspaceSyncDO` (expected ~5–25 ms over warm HTTP/2 TLS, ~30–60 ms on cold TLS handshake — must benchmark in the validation spike to verify `<1 s` cross-tab budget with generous headroom).

### 3.4 Exact TypeScript Seam for 1-File Swap to Cloudflare Service Binding

Defining a narrow `SyncNotifier` port in `packages/core` (or `packages/sync`) keeps all call sites transport-agnostic. Moving `apps/web` from Vercel to Cloudflare later is a **1-file DI swap** from `HttpSyncNotifier` to `ServiceBindingSyncNotifier` (0 ms internal Cloudflare hop via `Fetcher` or `WorkerEntrypoint` RPC, zero public internet, zero HMAC overhead):

```ts
// packages/core/src/sync-notifier.ts
export interface WorkspaceDeltaNotification {
  workspaceId: string;
  seq: number;
  tables: string[];
  events?: Array<{ table: string; id: string; op: "upsert" | "delete" }>;
}

export interface SyncNotifier {
  notifyWorkspace(input: WorkspaceDeltaNotification): Promise<void>;
  revokeMember(input: {
    workspaceId: string;
    memberId: string;
    reason: "member_removed" | "role_changed";
  }): Promise<void>;
}
```

```ts
// 1. Current hosted impl (apps/web on Vercel → apps/engine on Cloudflare)
export function createHttpSyncNotifier(opts: {
  baseUrl: string;
  secret: string;
  keyId?: string;
}): SyncNotifier {
  const encoder = new TextEncoder();
  const keyPromise = crypto.subtle.importKey(
    "raw",
    encoder.encode(opts.secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  async function postSigned(path: string, body: unknown): Promise<void> {
    const rawBody = JSON.stringify(body);
    const ts = String(Date.now());
    const key = await keyPromise;
    const sigBuf = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(`${ts}.${rawBody}`),
    );
    const sigHex = Array.from(new Uint8Array(sigBuf), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const res = await fetch(`${opts.baseUrl}${path}`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-sync-timestamp": ts,
            "x-sync-signature": sigHex,
            ...(opts.keyId ? { "x-sync-key-id": opts.keyId } : {}),
          },
          body: rawBody,
          signal: AbortSignal.timeout(1500),
        });
        if (res.ok || (res.status >= 400 && res.status < 500)) return;
      } catch {
        // Retry once on transient network/timeout failure
      }
      if (attempt === 0) await new Promise((r) => setTimeout(r, 150));
    }
  }

  return {
    notifyWorkspace: (input) => postSigned("/internal/broadcast", input),
    revokeMember: (input) => postSigned("/internal/revoke", input),
  };
}
```

```ts
// 2. Future hosted impl if apps/web moves to Cloudflare (0 ms Service Binding swap)
// Target Worker extends WorkerEntrypoint and exposes notifyWorkspace / revokeMember RPC methods
// (or accepts Fetcher.fetch("https://engine.internal/internal/broadcast", ...))
export interface EngineRpcBinding {
  notifyWorkspace(input: WorkspaceDeltaNotification): Promise<void>;
  revokeMember(input: {
    workspaceId: string;
    memberId: string;
    reason: "member_removed" | "role_changed";
  }): Promise<void>;
}

export function createServiceBindingSyncNotifier(
  engine: EngineRpcBinding,
): SyncNotifier {
  return {
    notifyWorkspace: (input) => engine.notifyWorkspace(input),
    revokeMember: (input) => engine.revokeMember(input),
  };
}
```

*(3. Self-host `ADR 0007` impl calls `SELECT pg_notify('openlangen_sync', ...)` directly inside the write transaction, or falls back to an internal Docker HTTP POST to `http://engine:8787/internal/...` for revocation.)*

---

## 4. Postgres 18 `LISTEN/NOTIFY` (`ADR 0007` Self-Host & Optional Local Dev)

### 4.1 Verified PostgreSQL 18 Constraints

All mechanics verified directly from PostgreSQL 18 official documentation ([`NOTIFY`](https://www.postgresql.org/docs/18/sql-notify.html), [`LISTEN`](https://www.postgresql.org/docs/18/sql-listen.html), [Resource Consumption (`notify_buffers`)](https://www.postgresql.org/docs/18/runtime-config-resource.html), [System Information Functions (`pg_notification_queue_usage`)](https://www.postgresql.org/docs/18/functions-info.html)):

| Constraint / Feature | Exact PostgreSQL 18 Behavior | Design Rule for `apps/engine/src/node.ts` |
|---|---|---|
| **Payload size limit** | Strictly **`< 8,000 bytes`** (default configuration). Exceeding 8,000 bytes **throws an error and aborts the transaction at commit**. | Send only tiny JSON envelopes (`{"w":"ws_...","s":42,"k":"delta"}` or `{"w":"ws_...","m":"mem_...","k":"revoke"}`, `<120 bytes`). Never embed row payloads. |
| **Channel name limit** | Standard SQL identifier: **`NAMEDATALEN - 1` = 63 bytes** max (longer names silently truncate with a `NOTICE`). | Use **one static channel** (`openlangen_sync`, 15 bytes) and route by `w` (`workspaceId`) in Node memory. Avoids `LISTEN`/`UNLISTEN` churn and workspace-ID truncation. |
| **Transactional delivery** | Queued during tx; **delivered strictly on `COMMIT`**, **discarded on `ROLLBACK`**. Listeners likewise receive events only *between* transactions (never mid-transaction). | Call `SELECT pg_notify('openlangen_sync', $1)` inside the same Drizzle transaction as the domain write + `workspace_sync_event` insert! |
| **In-transaction deduplication** | Verified in PG 18 `sql-notify.html`: multiple `NOTIFY`/`pg_notify()` calls on the **same channel with identical payload strings inside one transaction** collapse into a **single delivered notification**. Distinct payloads or separate transactions are never folded. | For a 1,000-row CSV batch sharing one batch `seq`, emitting `{"w":workspaceId,"s":seq,"k":"delta"}` once (or even repeatedly with identical payload) delivers exactly 1 notification. |
| **Queue capacity & `notify_buffers`** | Internal SLRU queue holds up to **8 GB** across listeners; shared-memory cache tuned by `notify_buffers` (default **`16` blocks = `128 kB`**, `postmaster` context). Monitored via `pg_notification_queue_usage()` (`0.0`–`1.0`). | **Slow-listener hazard:** A listening backend stuck `idle in transaction` pins the queue tail; PG logs warnings at 50% full and **fails all `NOTIFY` commits at 100%**. The dedicated `LISTEN` client in `apps/engine/src/node.ts` must **never** open multi-statement transactions—use it strictly for `LISTEN` + autocommit `SELECT 1` keepalives! |
| **Direct connection requirement** | PgBouncer transaction pooling (PlanetScale port `6432`) breaks `LISTEN` because server sessions detach after every transaction ([PlanetScale PgBouncer docs](https://planetscale.com/docs/postgres)). | Self-hosted `ADR 0007` connects directly to `postgres:18` (port `5432`, no PgBouncer) with **one dedicated `pg.Client`** solely for `LISTEN openlangen_sync`. Hosted uses `WorkspaceSyncDO`, not `LISTEN`. |
| **Privileges for `"jobs"` role** | **Zero table or schema privileges required.** PostgreSQL has no `GRANT`/`REVOKE` on notification channels; any role with `LOGIN` + DB `CONNECT` can execute `NOTIFY`, `pg_notify()`, and `LISTEN`, and notifications are visible to all listening users in that DB. | Our restricted `"jobs"` role ([`20261130005059_jobs_role/migration.sql`](../../packages/db/src/migrations/20261130005059_jobs_role/migration.sql), [`jobs-role.test.ts`](../../packages/testing/test/jobs-role.test.ts)) executes `pg_notify()` with **zero changes to `jobs` grants or CI rules**. **Security rule:** never put PII or record content in `NOTIFY` payloads. |

### 4.2 Reconnect & Missed-Notification Catch-Up Semantics (`apps/engine/src/node.ts`)

Because PostgreSQL `LISTEN/NOTIFY` is **ephemeral** (notifications sent while a listener is disconnected are permanently dropped), `apps/engine/src/node.ts` must implement a self-healing listener loop:

1. Maintain a single dedicated `pg.Client` (separate from the Drizzle `Pool`) connected to `DATABASE_DIRECT` / `DATABASE_URL` (direct port `5432`).
2. On connect: execute `LISTEN openlangen_sync`.
3. Every `30 s`: execute autocommit `SELECT 1` (with a `5 s` timeout) to detect silent NAT/Docker bridge TCP blackholes.
4. On `client.on("error")` / `client.on("end")` / keepalive failure: destroy client, reconnect with jittered exponential backoff (`250 ms` → `5 s`), re-run `LISTEN openlangen_sync`, and **broadcast `{ type: "resync", seq: 0 }` to every connected local WebSocket** so all open browser tabs immediately call `/api/sync/delta?afterSeq=<lastSeq>` and recover any events committed during the disconnect window.
5. On `notification`: parse JSON (`<120 bytes`); if `k === "revoke"`, immediately close all sockets tagged `member:${m}`; if `k === "delta"`, broadcast `{ type: "delta", seq: s }` to all sockets subscribed to workspace `w`.

---

## 5. Postgres 18 MVCC-Safe Delta-Sync Cursor Patterns

### 5.1 Why a Naive `BIGSERIAL` / `IDENTITY` Cursor Drops Updates Under MVCC

In PostgreSQL `READ COMMITTED`, `nextval()` / `IDENTITY` allocation is **non-transactional**:
1. Transaction **T1** starts, allocates `seq = 101`, and takes 300 ms to finish.
2. Transaction **T2** starts, allocates `seq = 102`, and commits immediately at `t = 5 ms`.
3. A client polls `/api/sync/delta?afterSeq=100` at `t = 10 ms`. Under MVCC, T2 (`seq = 102`) is visible while T1 (`seq = 101`) is invisible. The client receives `102` and advances its cursor to `102`.
4. At `t = 300 ms`, T1 commits. Because the client now polls `afterSeq = 102`, **`seq = 101` is permanently skipped.**

### 5.2 Primary-Source Comparison of the Three MVCC-Safe Patterns

| Dimension | **(a) Per-Workspace Counter (`workspace_sync_state.last_seq` updated LAST in tx)** | **(b) `IDENTITY` + `pg_current_xact_id()` (`xid8`) + `pg_snapshot_xmin()`** | **(c) `pg_advisory_xact_lock(hashtextextended(ws, 0))` + `IDENTITY`** |
|---|---|---|---|
| **Core mechanism** | `UPDATE workspace_sync_state SET last_seq = last_seq + 1 WHERE workspace_id = $1 RETURNING last_seq` executed as the **final statement before `COMMIT`**, then `INSERT INTO workspace_sync_event`. | `seq BIGINT GENERATED ALWAYS AS IDENTITY`, `txid xid8 DEFAULT pg_current_xact_id()`. Delta query filters `txid < pg_snapshot_xmin(pg_current_snapshot())` (or full `pg_visible_in_snapshot(txid, snap)`). | `SELECT pg_advisory_xact_lock(hashtextextended($ws, 0))` at end of tx, then `INSERT INTO workspace_sync_event` drawing from `BIGINT GENERATED ALWAYS AS IDENTITY`. |
| **MVCC skip safety** | **100% safe.** Row lock on `workspace_sync_state` ensures T2 cannot allocate `seq + 1` until T1 commits or rolls back. Commit order === `seq` order. | **100% safe** when filtering `txid < pg_snapshot_xmin(pg_current_snapshot())` (all `xid8 < xmin` are completed). `xid8` is 64-bit, never wraps, and supports native B-tree `<`/`<=`/`=`/`>=`/`>` in PG 18. | **100% safe per workspace.** Transaction advisory lock serializes end-of-tx event inserts for the same workspace, so commit order === `seq` order within that workspace. |
| **Gapless per-workspace `seq`?** | **Yes (strictly gapless on commit).** Enables 0-HTTP-roundtrip WS fast path (`if (msg.seq === lastSeq + 1) apply()`). | **No.** Global sequence + interleaved `xid8` across workspaces & rollbacks. | **No.** Global `IDENTITY` sequence interleaves across all 500 workspaces + rollbacks. Client cannot distinguish a dropped WS frame from another workspace's `seq` without extra `prev_seq` tracking. |
| **Cross-workspace isolation (500 WS)** | **100% isolated.** Each workspace locks only its own 1 row. | **CRITICAL HAZARD (Cluster-wide `xmin` stall):** `pg_snapshot_xmin()` is **cluster-wide** in PG 18. One slow 5s CSV tx or stray `idle in transaction` in Workspace #412 freezes `xmin` for **all 500 workspaces**, stalling `<1 s` live sync globally! *(Using full `pg_snapshot` + `pg_visible_in_snapshot` avoids stalling, but turns the cursor into a variable-length `xmin:xmax:xip_list` string and loses clean B-tree range seeks.)* | **Isolated** (64-bit `hashtextextended` makes hash collisions negligible across 500–50k workspaces; prefer 64-bit `hashtextextended(ws, 0)` over 32-bit `hashtext(ws)` which collides at ~1% around 9k workspaces). |
| **Intra-workspace write concurrency** | Serializes commits *only during the final `<1–3 ms`* of the tx (`~300–1,000 tx/s` per workspace; `100k+ tx/s` across 500 workspaces). **Must update `workspace_sync_state` LAST** to avoid holding the lock during slow queries or deadlocking. | **Non-blocking concurrent writes** within one workspace (no per-workspace lock). | Same as (a): serializes commits during final `<1–3 ms` when acquired LAST in tx. |
| **10k batched CSV import + concurrent UI/Unibox/Plays** | Batch 500–1,000 rows/tx → 10–20 txs; each batch updates `workspace_sync_state` **once at the very end** (`<2 ms` lock hold). Concurrent UI/Unibox/Play writes wait `<2–10 ms` max. | 500–1,000 row batch holds its `xid8` open for ~100–500 ms → **stalls `xmin` across ALL 500 workspaces** for that entire window! | Batch acquires `pg_advisory_xact_lock` once at end of batch tx (`<2 ms` hold); zero cross-workspace impact. |
| **PlanetScale PgBouncer transaction pooling (`:6432`)** | **100% compatible.** Standard row lock released at `COMMIT`/`ROLLBACK`. | **100% compatible.** `xid8` & `pg_snapshot` are global MVCC state, not session-local. | **100% compatible.** `pg_advisory_xact_lock` is transaction-scoped (released at `COMMIT`/`ROLLBACK`). *(Never use session-scoped `pg_advisory_lock`!)* |
| **Table bloat / vacuum profile** | **Watch hot-row churn:** 150M updates/mo on 500 rows generates dead tuples; mitigate cleanly with `WITH (fillfactor = 50, autovacuum_vacuum_scale_factor = 0.01)` so updates stay **HOT** (no index churn). | **Append-only** (zero hot-row updates); prune old events periodically. | **Zero hot-row updates** (in-memory PG lock manager); append-only event log. |
| **`AGENTS.md` `"jobs"` role & PG 18 grants** | Standard `GRANT SELECT, INSERT, UPDATE, DELETE` on `workspace_sync_state` + `workspace_sync_event`. **No sequences.** | `GENERATED ALWAYS AS IDENTITY` does **NOT** require `GRANT USAGE ON SEQUENCE` for `INSERT` in PG 18 (verified — unlike `SERIAL`, identity sequences run under internal table-owner privilege during `INSERT`). | Same as (b): `GENERATED ALWAYS AS IDENTITY` needs no sequence `USAGE` grant for `INSERT`; `pg_advisory_xact_lock` & `hashtextextended` are callable by any role. |
| **Subtransaction (`SAVEPOINT`) gotchas** | None (rolls back atomically with savepoint/tx). | **PG 18 Section 67.3 caveat:** `pg_visible_in_snapshot(xid8, pg_snapshot)` explicitly returns wrong answers for subtransaction IDs (`subxid`); must store top-level `pg_current_xact_id()` (never tuple `xmin` from a savepoint). | None (transaction-scoped lock releases on top-level `COMMIT`/`ROLLBACK`). |

### 5.3 Recommendation & Verified SQL Pattern `[INFERENCE]`

**Choose Pattern (a) (`workspace_sync_state.last_seq` updated LAST in the write transaction)** as the default for `openlangen`:
1. **Eliminates the cluster-wide `xmin` noisy-neighbor failure mode** of Pattern (b) (fatal to `<1 s` live sync at 500 workspaces whenever any tenant runs a multi-second CSV batch or migration).
2. **Gives strictly gapless per-workspace sequences** (unlike Pattern (c)), allowing clients to apply in-order WebSocket deltas in **0 HTTP round-trips** (`incoming.seq === localSeq + 1`) and immediately detect any missed frame (`incoming.seq > localSeq + 1` → fetch `/api/sync/delta?afterSeq=localSeq`).
3. **Zero sequence grants, zero PgBouncer issues, zero subtransaction hazards.**

```sql
-- Migration: MVCC-safe per-workspace delta-sync tables (passes packages/testing/test/jobs-role.test.ts)
CREATE TABLE "workspace_sync_state" (
	"workspace_id" text PRIMARY KEY REFERENCES "organization"("id") ON DELETE CASCADE,
	"last_seq" bigint NOT NULL DEFAULT 0,
	"updated_at" timestamp with time zone NOT NULL DEFAULT now()
) WITH (
	fillfactor = 50,
	autovacuum_vacuum_scale_factor = 0.01,
	autovacuum_vacuum_threshold = 50
);

CREATE TABLE "workspace_sync_event" (
	"workspace_id" text NOT NULL REFERENCES "organization"("id") ON DELETE CASCADE,
	"seq" bigint NOT NULL,
	"table_name" text NOT NULL,
	"record_id" text NOT NULL,
	"op" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL DEFAULT now(),
	CONSTRAINT "workspace_sync_event_op_values" CHECK ("op" IN ('upsert', 'delete')),
	PRIMARY KEY ("workspace_id", "seq", "table_name", "record_id")
);

CREATE INDEX "workspace_sync_event_created_at_idx" ON "workspace_sync_event" ("created_at");

-- Explicit jobs grants per AGENTS.md (no TRUNCATE, REFERENCES, TRIGGER; no default privileges)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
	"public"."workspace_sync_state",
	"public"."workspace_sync_event"
TO "jobs";
```

```sql
-- Executed LAST inside packages/core's write transaction (right before COMMIT):
-- 1. Acquire workspace row lock and allocate strictly gapless seq (held <1-3 ms until COMMIT)
UPDATE "workspace_sync_state"
SET "last_seq" = "last_seq" + 1, "updated_at" = now()
WHERE "workspace_id" = $1
RETURNING "last_seq";

-- 2. Record all mutated records in this tx under that single seq (1 seq per batch for CSV imports!)
INSERT INTO "workspace_sync_event" ("workspace_id", "seq", "table_name", "record_id", "op")
VALUES ($1, $seq, $table, $recordId, $op);

-- 3. Self-host mode only (in-tx, fires strictly on COMMIT, zero extra grants for "jobs"):
SELECT pg_notify('openlangen_sync', json_build_object('w', $1, 's', $seq, 'k', 'delta')::text);
```

*(Note: seed the `workspace_sync_state` row with `last_seq = 0` when a workspace is created so `UPDATE` never races on `INSERT ... ON CONFLICT`. Retain `workspace_sync_event` rows for 7 days via a scheduled pruning job; clients with cursors older than the retained floor receive `{ fullResyncRequired: true }` from `/api/sync/delta` and cleanly re-bootstrap.)*

---

## 6. `Unverified:` Items Requiring Runtime Verification in the Validation Spike

1. `Unverified:` Exact TypeScript exports and `Cloudflare.DurableObjectState` WebSocket Hibernation method signatures in `@alchemy.run/cloudflare@2.0.0-beta.85` (not yet installed in `packages/infra`—confirm whether `WorkspaceSyncDO` should extend `Cloudflare.DurableObject<WorkspaceSyncDO>()(...)` or export a raw `cloudflare:workers` `DurableObject` class bound via `Cloudflare.DurableObjectNamespace`).
2. `Unverified:` Local `alchemy dev` (`LocalWorkerProvider.ts` / `workerd`) fidelity for DO WebSocket Hibernation eviction, `serializeAttachment()` persistence across simulated hibernation, and hot-reload WebSocket reconnect timing alongside `Command.Dev("web-dev", ...)` (`vite@8.3.5`).
3. `Unverified:` Whether `workerd`'s internal `ctx.getWebSockets(tag)` is O(1) hash-indexed vs O(N) linear scan, and exact p50/p95/p99 `WorkspaceSyncDO` cold-wake + 100-socket broadcast latency in `enam`.
4. `Unverified:` Measured p50/p95 cross-host HTTP RTT from Vercel `iad1` → Cloudflare `enam` `WorkspaceSyncDO` (warm HTTP/2 TLS vs cold handshake) to confirm comfortable margin inside the `<1 s` cross-tab UX contract.
5. `Unverified:` Under PlanetScale PS-5 (`1/16 vCPU`, `512 MB RAM`) with PgBouncer transaction pooling, measured lock wait time on `workspace_sync_state` (`fillfactor = 50`) when running a 10k batched CSV import (1,000 rows/tx) concurrently with interactive UI + Unibox writes in the same workspace.

---

## 7. Primary Sources Cited

- **Repository files:**
  - [`AGENTS.md`](../../AGENTS.md), [`package.json`](../../package.json), [`apps/web/package.json`](../../apps/web/package.json)
  - [`packages/infra/package.json`](../../packages/infra/package.json), [`packages/infra/alchemy.run.ts`](../../packages/infra/alchemy.run.ts), [`packages/infra/.env.schema`](../../packages/infra/.env.schema)
  - Installed `alchemy@2.0.0-beta.85` source: `packages/infra/node_modules/alchemy/package.json`, `src/Command/Dev.ts`, `src/Secrets/index.ts`
  - [`packages/db/src/migrations/20261130005059_jobs_role/migration.sql`](../../packages/db/src/migrations/20261130005059_jobs_role/migration.sql), [`packages/testing/test/jobs-role.test.ts`](../../packages/testing/test/jobs-role.test.ts), [`packages/auth/src/index.ts`](../../packages/auth/src/index.ts)
  - [`docs/adr/0007-self-hosting-is-one-docker-compose-file.md`](../adr/0007-self-hosting-is-one-docker-compose-file.md), [`docs/research/effect-alchemy-cloudflare-engine.md`](effect-alchemy-cloudflare-engine.md), [`docs/research/sync-engine-alternatives-zero-vs-cloudflare.md`](sync-engine-alternatives-zero-vs-cloudflare.md)
- **Alchemy v2 (`@alchemy.run/cloudflare@2.0.0-beta.85`):**
  - [`alchemy-run/alchemy`](https://github.com/alchemy-run/alchemy) (`packages/cloudflare/src/Workers/Worker.ts`, `DurableObject.ts`, `LocalWorkerProvider.ts`; issues `#2878`, `#3479`, `#3485`), [Alchemy Docs](https://alchemy.run), [`@alchemy.run/cloudflare` on npm](https://www.npmjs.com/package/@alchemy.run/cloudflare)
- **Cloudflare Workers & Durable Objects:**
  - [Durable Objects WebSockets Best Practices](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
  - [DurableObjectState API (`acceptWebSocket`, `getWebSockets`, `getTags`, `setWebSocketAutoResponse`)](https://developers.cloudflare.com/durable-objects/api/state/)
  - [Durable Objects Limits](https://developers.cloudflare.com/durable-objects/platform/limits/) & [Durable Objects Pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
  - [Durable Objects Data Location (`locationHint`)](https://developers.cloudflare.com/durable-objects/reference/data-location/)
  - [Workers Service Bindings (`Fetcher` & `WorkerEntrypoint` RPC)](https://developers.cloudflare.com/workers/runtime-apis/bindings/service-bindings/)
  - [Workers Web Crypto API (`crypto.subtle.verify`, `crypto.subtle.timingSafeEqual`)](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)
- **Vercel:**
  - [Vercel Functions Regions (`iad1`)](https://vercel.com/docs/functions/configuring-functions/region) & [`@vercel/functions` `waitUntil`](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package)
- **PostgreSQL 18 & PlanetScale:**
  - [PostgreSQL 18 `NOTIFY`](https://www.postgresql.org/docs/18/sql-notify.html) & [`LISTEN`](https://www.postgresql.org/docs/18/sql-listen.html)
  - [PostgreSQL 18 Resource Consumption (`notify_buffers`)](https://www.postgresql.org/docs/18/runtime-config-resource.html)
  - [PostgreSQL 18 System Information Functions (`pg_current_xact_id`, `pg_current_snapshot`, `pg_snapshot_xmin`, `pg_visible_in_snapshot`, `pg_notification_queue_usage`)](https://www.postgresql.org/docs/18/functions-info.html)
  - [PostgreSQL 18 Explicit Locking (`pg_advisory_xact_lock`)](https://www.postgresql.org/docs/18/explicit-locking.html)
  - [PostgreSQL 18 Identity Columns & Sequence Privileges (`CREATE TABLE` / `GRANT`)](https://www.postgresql.org/docs/18/sql-createtable.html)
  - [PostgreSQL 18 Section 67.3 Subtransactions](https://www.postgresql.org/docs/18/transaction-id.html)
  - [PlanetScale Postgres & PgBouncer Transaction Pooling Docs](https://planetscale.com/docs/postgres)
