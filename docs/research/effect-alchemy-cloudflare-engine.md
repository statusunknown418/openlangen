# Effect v4, Alchemy v2 and Cloudflare as openlangen's durable engine

Checked 2026-12-05. Research for replacing Hatchet ([ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md), [ADR 0007](../adr/0007-self-hosting-is-one-docker-compose-file.md)) with an Effect-based durable execution and storage runtime deployed via Alchemy v2 (`alchemy@2.0.0-beta.85`, `effect@4.1.2`), supporting:
- user-defined Make.com-style **Workflows / Loops / Pipelines** as a core product offering;
- **object storage** (CSVs, email attachments, deal documents, large workflow step payloads);
- **Kyla** long-running and resumable chat turns;
- **self-hosting parity** in one `docker-compose.yml` with Postgres 18.

## Decisions (Alvaro, 2026-12-05)

1. **Move off Hatchet.** Supersedes the Hatchet Cloud + `hatchet-lite` choice in [ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md) and [ADR 0007](../adr/0007-self-hosting-is-one-docker-compose-file.md) once the 1-day spike passes and the new ADR is written. Trigger.dev remains rejected.
2. **One `apps/engine` package (no `packages/engine` duplication).** Portable Effect v4 runtime (`effect/workflow`, `effect/cluster`, `ObjectStore`, Kyla turn runner) lives in `apps/engine/src/` with two thin host entrypoints: `src/cloudflare.ts` (hosted) and `src/node.ts` (self-hosted Docker Compose on Postgres 18).
3. **Cloudflare Containers for heavy / CPU-bound / high-RAM long-running steps.** Durable Objects + `effect/workflow` handle I/O-bound, multi-step, and multi-day tasks (up to 5 min active CPU per invocation, no hard wall-clock cap on active DO requests, 15 min per alarm); any step that genuinely needs >128 MB RAM, native binaries, or >5 min continuous CPU runs on **Cloudflare Containers** attached to Durable Objects.
4. **Effect stays scoped to infra + `apps/engine`.** Do not rewrite `packages/core`, `packages/api` (oRPC + Zod + Scalar), `packages/auth` (Better Auth), `packages/kyla` (TanStack AI + MCP tool catalog), or Zero.

`[INFERENCE]` marks reasoning beyond primary docs, and `Unverified:` marks claims not yet tested against live builds or source.

---

## Summary [INFERENCE]

1. **Scope Effect strictly to infra + durable execution—do not rewrite the rest of the app.** Keep `packages/core` (plain TS `(tx, actor, input)` behind `can()`), `packages/api` (oRPC + Zod + OpenAPI/Scalar), `packages/auth` (Better Auth), `packages/kyla` (TanStack AI + shared MCP tool catalog), and Zero sync intact.
2. **One `apps/engine` package, deployed to Cloudflare (hosted) and Postgres 18 (self-hosted).** Put the portable Effect workflows, entities, and `ObjectStore` service inside `apps/engine/src/`, with two thin host entrypoints:
   - `apps/engine/src/cloudflare.ts` (hosted: Cloudflare Workers + Durable Objects SQLite + Cloudflare Containers + R2 + Hyperdrive, deployed via `@alchemy.run/cloudflare`);
   - `apps/engine/src/node.ts` (self-hosted: one Docker Compose container running `SingleRunner` + `SqlMessageStorage` against Postgres 18 + S3/local disk, replacing both the Fly worker and `hatchet-lite`).
3. **Keep `apps/web` on Vercel for now; keep Vercel AI Gateway for platform credits.** Moving `apps/web` to Cloudflare Workers is optional and can wait until Beta (before Vercel Pro's `$20/mo` + seat fees). Vercel AI Gateway (`0%` fee on platform credits + `caching: "auto"`) is plain `fetch` and works from Cloudflare Workers too; Cloudflare AI Gateway is better specifically for **$0 BYOK** ([ADR 0011](../adr/0011-own-keys-are-encrypted-in-postgres.md)) because Cloudflare's Unified Billing charges a **5% credit top-up fee**.
4. **Cost at scale drops ~7–10× vs Hatchet + Vercel + Fly workers** (excluding `zero-cache` on Fly and PlanetScale, which stay the same): `$5/mo` at MVP, `$5–$8/mo` at Beta, and `~$16–$25/mo` at 10× Beta (900k Kyla turns + 5M workflow steps + 50 GB R2).
5. **Run a 1-day spike before writing the superseding ADR.** `effect/workflow` and `effect/cluster` are marked `@stability unstable` in our pinned `effect@4.1.2`, and Alchemy v2 is in beta (`2.0.0-beta.85`). If Cloudflare DO integration hits friction, the **exact same `apps/engine` code** falls back cleanly to **Fly.io + Postgres** (`ClusterWorkflowEngine`) while keeping **Cloudflare R2** via Alchemy.

---

## 1. Architecture and package boundaries

### What stays plain TypeScript (zero rewrite)

| Package | Current role | Why it stays as-is |
|---|---|---|
| [`packages/id`](../../packages/id/package.json), [`packages/db`](../../packages/db/package.json), [`packages/config`](../../packages/config/package.json) | Prefixed cuid2 IDs, Drizzle schema & migrations, shared TS config | Pure shared foundations. Keep `packages/db` driver-agnostic so it runs over Hyperdrive (`workerd`) and `pg` (Node/self-host). |
| [`packages/core`](../../packages/core/package.json) | Single write path `(tx, actor, input)` behind `can()`, writing `audit_row` ([ADR 0003](../adr/0003-customization-is-synced-rows-changed-by-typed-actions.md)) | Shared by Zero mutators, oRPC, MCP, Kyla tools, and workflow activities. Keeping it plain TS + Web APIs avoids forcing AGPL contributors to learn Effect to add CRM logic. |
| [`packages/auth`](../../packages/auth/package.json), [`packages/api`](../../packages/api/package.json) | Better Auth, oRPC (`/api/rpc`, public OpenAPI `/api/v1`, Scalar) | Zero handles ~90% of interactive CRM reads/writes; oRPC already runs on standard Fetch `Request -> Response` (works on both Vercel and Cloudflare Workers) and provides TanStack Query integration + OpenAPI/Scalar. No reason to rewrite into `effect/rpc` or `effect/http-api`. |
| [`packages/kyla`](../../packages/kyla/package.json) | Prompt, model resolver ([`index.ts`](../../packages/kyla/src/index.ts)), TanStack AI tool catalog | Preserves [ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md)'s single tool catalog shared with MCP. Only minor change: inject env config instead of reading `process.env.KYLA_MODEL` directly. |

### What uses Effect v4 + Alchemy v2

| Package / App | Role |
|---|---|
| [`packages/infra`](../../packages/infra/package.json) | Already pinned to `alchemy@2.0.0-beta.85` and `effect@4.1.2` ([`alchemy.run.ts`](../../packages/infra/alchemy.run.ts)). Provisions Axiom, Cloudflare R2, Cloudflare Worker + Durable Objects + Hyperdrive for `apps/engine`, and Fly (if needed). |
| **`apps/engine`** *(new, single package)* | Holds all portable durable logic in `src/` (workflows, entities, `ObjectStore` service, Kyla turn runner) plus two thin host entrypoints: `src/cloudflare.ts` (hosted on CF Workers/DOs via Alchemy) and `src/node.ts` (self-hosted Docker Compose on Postgres 18). Exports any shared client types needed by `apps/web`. |

### Why Effect v4 fits here (verified from local `effect@4.1.2`)

In our installed [`packages/infra/node_modules/effect/dist/`](../../packages/infra/package.json):
- `effect/workflow/WorkflowEngine.d.ts` (`@since 4.0.0`, `@stability unstable`) defines `WorkflowEngine` as a pluggable service with `register`, `execute`, `poll`, `interrupt`, `resume`, `activityExecute`, `deferredResult`, `deferredDone`, and `scheduleClock` (`DurableClock`, `DurableDeferred`, `Activity`, `DurableQueue`).
- `effect/cluster/ClusterWorkflowEngine.d.ts` (`@since 4.0.0`, `@stability unstable`) provides `ClusterWorkflowEngine.layer` requiring only `Sharding | MessageStorage`. Combined with `SingleRunner` and `SqlMessageStorage` (`effect/cluster/`), the same workflow definitions run directly on Postgres 18 with no separate message broker or orchestrator daemon.
- `WorkflowEngine` also ships an in-memory layer for fast tests with `TestClock` (testing multi-day email sequences or 7-day billing grace periods in milliseconds).

Raw Cloudflare Workflows are **not** self-hostable (`workerd` is Apache-2.0, Workflows/Queues are proprietary; see [job-runners-and-cold-email.md](job-runners-and-cold-email.md)). Writing workflows against `effect/workflow` keeps self-host parity intact under AGPL-3.0.

---

## 2. Make.com-style Workflows / Loops / Pipelines

User-defined workflows are **data, not deployed code** [INFERENCE]:
- Users author a graph (triggers, branches, loops, waits, approvals, CRM actions, HTTP/webhook nodes, Kyla AI nodes) stored in Postgres and synced by Zero.
- `apps/engine` registers **one generic interpreter workflow** (e.g. `RunLoopWorkflow`) that loads the graph and executes each node as a durable `Activity`:
  - **No IDs-only payload workaround:** [ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md) restricted Hatchet payloads to IDs because Hatchet's terms allow model training on aggregated/de-identified customer content. With Effect Workflows on Cloudflare DO SQLite / Postgres / R2, step inputs and outputs stay inside our own storage—important for Make.com-style nodes passing rich JSON payloads.
  - **Long waits & approvals:** `DurableClock` sleeps for days (sequence delays, sending windows) without hitting Hatchet's 5-minute scheduling timeout ([ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md)). `DurableDeferred` pauses mid-graph for human approvals (daily prospect batches, Kyla change requests, incoming webhooks) and resumes in place.
  - **Typed errors & credit safety:** Typed Effect errors + `Schedule` retries + workflow finalizers separate transient `RateLimitError` (retry) from `MailboxAuthExpired` (pause & notify) and `InsufficientCredits` (halt/compensate reserved credits).
  - **Per-mailbox serialization:** A single-threaded `Mailbox` entity / Durable Object enforces daily limits, ramp-up, random send gaps, and bounce pauses without race conditions.
  - **Large payloads go to R2:** Small step metadata/summaries live in Postgres (synced by Zero); large step outputs, CSVs, and attachments go to R2 so they never bloat Postgres WAL or Zero's sync stream.

### Run Inspector UI

Moving off Hatchet means giving up Hatchet's internal operator dashboard (replaced by Axiom/OpenTelemetry traces + admin queries). For user-defined Workflows/Loops, however, customers cannot use an internal operator dashboard anyway: `openlangen` needs a **user-facing Run Inspector UI** (step status, inputs/outputs with R2 blobs fetched on click, failure reasons, per-step credit cost, and Approve / Retry / Cancel controls). Writing run/step rows to Postgres lets Zero sync live loop progress across open tabs in `<1s` (same pattern as Kyla's live job cards in [plan.md](../plan.md)).

---

## 3. Kyla on Durable Objects and client connections

Moving Kyla's chat turn execution from Vercel Functions ([`apps/web/src/chat/handler.ts`](../../apps/web/src/chat/handler.ts)) to a per-thread Durable Object (`KylaThreadDO`, keyed by `threadId`) resolves the core trade-offs documented in [kyla-chat-runtime.md](kyla-chat-runtime.md) [INFERENCE]:

1. **No 300s timeout or mid-turn handoff (#11):** Vercel Hobby cuts functions off at 300s ([kyla-chat-runtime.md](kyla-chat-runtime.md)). Waiting on LLM streams and tool fetches consumes minimal active CPU on a Durable Object, so a 2-second reply and a 12-minute multi-tool turn run in one runtime without mid-turn handoff logic.
2. **Resumable streams without Postgres chunk churn:** Instead of ~20 inserts/sec into a Postgres chunk table + reaper ([kyla-chat-runtime.md](kyla-chat-runtime.md)), `KylaThreadDO` buffers active stream chunks in DO memory/SQLite, replays missed chunks on reload or second-tab reconnect, and writes only finalized `chat_message`, tool result, and `usage` rows to PlanetScale (which Zero syncs to all tabs).
3. **Serialized turns per thread:** Single-threaded per `threadId` prevents race conditions when two tabs submit simultaneously and makes mid-turn abort/steer straightforward.
4. **Unified AI + Loops:** A Kyla node inside a user Loop and interactive Kyla chat share the same runtime and `packages/kyla` tool catalog.

### Client topology & network hops

```text
Browser / CLI / MCP
  ├── Zero (WebSocket) ───────────► zero-cache (Fly) / Cloud Zero ◄──► PlanetScale (Postgres 18)
  │     (CRM records, Plays, Workflow graphs,                          ▲
  │      Run/Step status, finalized Kyla history)                      │ Hyperdrive (pooled SQL)
  │                                                                    │ via packages/core
  ├── HTTP / SSE (or WS) ─────────► apps/engine (CF Worker + DOs) ─────┴──► R2 (blobs, CSVs, large outputs)
  │     (live Kyla streaming, approvals, cancel,                       └──► External APIs (LLMs, Gmail, Enrichment)
  │      MCP Streamable HTTP, webhooks, file upload/download)
  │
  └── HTTP ───────────────────────► apps/web (Vercel now; optional CF later)
        (TanStack Start SSR, Better Auth, oRPC / Scalar, Zero push)
```

- **No UI read-path impact:** Interactive CRM reads/writes stay on Zero (IndexedDB ↔ `zero-cache` ↔ PlanetScale), untouched by `apps/engine`.
- **Direct streaming (`engine.openlangen.com`):** Browsers should connect directly to `apps/engine` over SSE (`POST /threads/:id/turns` + `GET /threads/:id/stream?after=<seq>`, matching TanStack AI's `toServerSentEventsResponse`)—or Hibernatable WebSockets later if bidirectional mid-turn steering/approvals are needed. Proxying SSE through Vercel would re-introduce Vercel's 300s cap. In self-hosted Docker Compose, a single reverse proxy routes `/api/engine/*` to the local `apps/engine` container on the same origin.
- **Auth & instant revocation:** Share the Better Auth session cookie across subdomains (or bearer token/API key for MCP/CLI) and check active workspace membership via Hyperdrive on connect/request, preserving POC exit test 3 ([plan.md](../plan.md)).
- **Region pinning & DB access:** Pin workspace/workflow DOs with `locationHint: "enam"` (Eastern North America) near PlanetScale `iad` so DB round-trips don't cross oceans. Connect directly from `apps/engine` to PlanetScale through **Cloudflare Hyperdrive** (no extra HTTP hop to `apps/web`, and Hyperdrive pools connections against PlanetScale PS-5's 70 `max_connections` budget). If any future node ever hops over HTTP to a Node service, every write endpoint must require an idempotency key (`runId:stepId`).

---

## 4. Pricing, AI Gateway, and terms

### Infrastructure cost comparison

Excludes PlanetScale and `zero-cache` on Fly (identical in both columns) and LLM tokens. Traffic baselines match [kyla-chat-runtime.md](kyla-chat-runtime.md) (MVP: 9k turns/mo; Beta: 90k turns/mo; 10× Beta: 900k turns/mo).

| Scale | Current plan (`Vercel + Hatchet Cloud + Fly worker`) | All-Cloudflare (`Workers Paid + DOs + R2 + Hyperdrive`) |
|---|---|---|
| **MVP** (9k turns, light workflows, <10 GB blobs) | **~$4/mo** (Vercel Hobby `$0`, Hatchet Free `$0` under 1M runs, 1× Fly worker `~$3.70`; Hobby is non-commercial with 300s cap) | **$5/mo** (all usage inside Workers Paid included allowances) |
| **Beta** (90k turns, ~500k workflow steps, 2 workers, <10 GB blobs) | **~$28–$34/mo** (Vercel Pro `$20` + 2× Fly workers `$8–$14`; `+$20/seat/mo` per extra Vercel seat) | **$5–$8/mo** (0 seat fees; Hyperdrive `$0`; ~115k of 400k included DO GB-s for 90k × 10s streaming turns [INFERENCE]) |
| **10× Beta** (900k turns, 5M workflow steps, 50 GB blobs) | **~$175–$195/mo+** (Vercel `~$34+` chat compute, Hatchet `4M × $30 = $120`, Fly workers `$20–$40`; jumps to `$570+/mo` if user Loops reach 20M steps) | **~$16–$25/mo** (`$5` base + `~$9.50` DO duration overage + `~$0.75` DO requests + `~$0.60` R2 storage + `$0` egress [INFERENCE]) |

Primary Cloudflare pricing figures (checked 2026-12-05):
- **Workers Paid** ([pricing](https://developers.cloudflare.com/workers/platform/pricing/)): `$5/mo` base includes 10M requests and 30M CPU-ms; overages `$0.30/M` requests, `$0.02/M` CPU-ms; `$0` egress.
- **Durable Objects** ([pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)): included on Workers Paid—1M requests, 400,000 GB-s duration (hibernated/idle objects do not incur duration), 5 GB SQLite storage, 25B rows read, 50M rows written; overages `$0.15/M` requests, `$12.50/M` GB-s, `$0.20/GB-mo` storage, `$1.00/M` rows written. Incoming WebSocket messages count 20:1; outgoing messages are free.
- **R2** ([pricing](https://developers.cloudflare.com/r2/pricing/)): Always Free tier—10 GB-mo standard storage, 1M Class A writes, 10M Class B reads, `$0` egress; overages `$0.015/GB-mo`, `$4.50/M` Class A, `$0.36/M` Class B.
- **Hyperdrive** ([pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing/)): included at `$0` additional fee on Workers Paid (unlimited queries; Free plan caps at 100k queries/day).

### Cloudflare AI Gateway vs Vercel AI Gateway

- **Compatibility with TanStack AI:** Confirmed. `@tanstack/ai-cloudflare` provides `cloudflareGateway(provider, { accountId, gatewayId })` to configure `baseURL` + `cf-aig-authorization` headers for `@tanstack/ai-anthropic` and `@tanstack/ai-openai`, or via Cloudflare's `/compat` OpenAI-compatible endpoint.
- **Billing difference (key for openlangen's at-cost credit model):**
  - **Vercel AI Gateway** ([pricing](https://vercel.com/docs/ai-gateway)): **0% markup / 0% fee** on platform credits; single adapter across 400+ models + `gateway: { caching: "auto" }` (automatically injects Anthropic's 5-minute prompt-cache breakpoints, used in [`packages/kyla/src/index.ts`](../../packages/kyla/src/index.ts#L104)). However, BYOK *without fallback* incurs `$0.20 / 1,000 requests`.
  - **Cloudflare AI Gateway** ([docs](https://developers.cloudflare.com/ai-gateway/)): core proxy, analytics, exact-match caching, and rate-limiting are free. **BYOK has $0 fee and 0% markup** (ideal for workspace own-keys under [ADR 0011](../adr/0011-own-keys-are-encrypted-in-postgres.md)), and `/anthropic` passes Anthropic's `cache_control` through transparently (usable via TanStack AI's `promptCache: "short"`). However, **Unified Billing** (Cloudflare's single prepaid wallet) charges a **5% fee on credit purchases** (`$105` for `$100`), which would cut directly into openlangen's no-markup credit promise ([plan.md](../plan.md)).
- **Recommendation [INFERENCE]:** Keep Vercel AI Gateway for platform-key turns (it's plain `fetch` and works from Cloudflare Workers), and optionally route workspace BYOK calls (or direct Anthropic/OpenAI accounts if we move off Vercel entirely) through Cloudflare AI Gateway at `$0` fee.

### Cloudflare acceptable-use / cold-email terms

From [job-runners-and-cold-email.md](job-runners-and-cold-email.md): Cloudflare's Self-Serve Agreement §2.7(d) prohibits *"facilitate phishing, spamming, or other technical abuse"* (with §8 termination without notice). That places Cloudflare in the same tier as **Fly.io** ("spam" left undefined)—broader on paper than Hatchet Cloud's law-only terms, narrower than Trigger.dev's ban on "prepare for sending" unsolicited mail, and identical to the terms risk we already accept on Fly, Vercel, Google Workspace, and Microsoft 365. Workers/DOs only call Gmail/Graph HTTPS APIs (never SMTP from Cloudflare IPs); Apollo, Smartlead, and Origami all list Cloudflare as a sub-processor.

---

## 5. Runtime limits, DX trade-offs, and unverified items

### Verified platform limits & long-running tasks
- **Cloudflare Workers / Durable Objects CPU & wall-clock limits** ([limits](https://developers.cloudflare.com/workers/platform/limits/)):
  - **Active CPU:** 30 s default, configurable up to **5 minutes (`limits.cpu_ms = 300000`)** per invocation on Workers Paid. Waiting on `fetch` (LLMs, Gmail, enrichment APIs, Hyperdrive) does not count as CPU time.
  - **Wall-clock time:** No hard wall-clock cap on active DO HTTP/WebSocket/streaming requests; DO alarm handlers allow up to **15 minutes** per invocation. Each `effect/workflow` activity gets a fresh budget, and multi-day sleeps hibernate at ~$0.
  - **Isolate memory:** **128 MB per isolate** (JS heap + WebAssembly, shared across concurrent requests in that isolate; exceeding triggers Error 1102 `Exceeded memory limit`). Large uploads (such as CSV imports) must be streamed to R2 rather than buffered in Worker RAM.
- **Heavy CPU / high-RAM / native-binary tasks → Cloudflare Containers** ([docs](https://developers.cloudflare.com/containers/)):
  - Trigger.dev remains rejected per [ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md) (terms ban *"prepare for sending"* unsolicited promotional mail; Nov 1, 2026 env-var leak; heavy self-hosting stack in [trigger-dev-for-self-hosters.md](trigger-dev-for-self-hosters.md)).
  - For steps that genuinely exceed a 128 MB isolate or 5-minute CPU cap (large in-memory CSV transforms, Playwright scraping, PDF/carousel rendering, sandboxed third-party plugins per [ADR 0006](../adr/0006-plugins-are-installable-packages-modeled-on-twenty.md)), **Cloudflare Containers** run Docker containers managed directly by a Durable Object on the same `$5/mo` Workers Paid plan and scale to zero:
    - Tiers: `lite` (1/16 vCPU, 256 MiB RAM, 2 GB disk) up to `standard-4` (**4 vCPU, 12 GiB RAM, 20 GB disk**).
    - Included free/mo: 375 vCPU-minutes, 25 GiB-hours RAM, 200 GB-hours disk, 1 TB egress (NA/EU); overages `$0.000020/vCPU-s` (~`$0.072/vCPU-hr` active CPU), `$0.0000025/GiB-s` (~`$0.009/GiB-hr` RAM), `$0.00000007/GB-s` disk.
    - Self-hosted Docker Compose runs those same steps inside the local `engine` container (or a sibling container) with no extra cloud dependency [INFERENCE].
- **Vercel Functions memory:** **2 GB** on Hobby (fixed) and **2–4 GB** on Pro ([limits](https://vercel.com/docs/functions/limitations)).
- **`apps/web` Vite build:** [`apps/web/vite.config.ts`](../../apps/web/vite.config.ts#L18-L20) currently uses `nitro()` and `ssr: { noExternal: true }` on build. `@rocicorp/zero` in `apps/web/node_modules/@rocicorp/zero` contains **no `.wasm` files** (verified locally 2026-12-05).

### DX trade-offs [INFERENCE]
- **Wins:** Single `alchemy dev` / `alchemy deploy` for R2 + DOs + Workflows + Hyperdrive + Axiom; full-stack per-PR stages; eliminates `hatchet-lite` for self-hosters; if `apps/web` also moves to Cloudflare later, `apps/web` and `apps/engine` share one domain, one Better Auth cookie, and 0ms Service Bindings.
- **Friction:** Moving `apps/web` off Vercel onto `@cloudflare/vite-plugin` requires verifying `varlock`, `evlog`, `@better-auth/passkey`, Vite 8, and SSR bundle size under the 128 MB limit—none of which is necessary to build `apps/engine` on Cloudflare right now. Self-host parity also requires keeping Cloudflare bindings behind thin service interfaces (`ObjectStore`, `WorkflowEngine`) rather than importing CF bindings directly in shared code.

### Unverified items (must be tested in spike)
- `Unverified:` Exact exports and DO/Workflow/Hyperdrive/Containers stability in `@alchemy.run/cloudflare@2.0.0-beta.85` (not yet installed in `packages/infra`).
- `Unverified:` Exact `effect@4.1.2` `WorkflowEngine` implementation for Cloudflare Durable Objects (`layerDurableObjectEngine` vs `ClusterWorkflowEngine` over DO SQLite) and its behavior on crash/resume and `locationHint: "enam"`.
- `Unverified:` `packages/core` + `drizzle-orm` (`1.0.0-rc.5`) + `jobs` role login through Cloudflare Hyperdrive → PlanetScale Postgres 18.6 (PS-5).
- `Unverified:` `apps/web` build compatibility and memory footprint on `@cloudflare/vite-plugin` + `vite@8.3.5` (deferred unless/until moving `apps/web` off Vercel).

---

## 6. Next step: 1-day validation spike

Before writing an ADR to supersede Hatchet in [ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md) and [ADR 0007](../adr/0007-self-hosting-is-one-docker-compose-file.md), run a time-boxed spike in a branch with a single `apps/engine` package proving four things:

1. **Alchemy + Cloudflare provisioning:** `@alchemy.run/cloudflare` deploys `apps/engine` with a Durable Object (`locationHint: "enam"`), an R2 bucket, and a Hyperdrive config to PlanetScale.
2. **Durable workflow → `packages/core` → Zero:** One `effect/workflow` sleeps, executes a step that moves a deal via `packages/core` over Hyperdrive (`jobs` role), writes an `audit_row`, and updates an open browser tab via Zero in `<1s`.
3. **Self-host parity:** The exact same workflow runs in `apps/engine/src/node.ts` against local Docker Postgres 18 via `SingleRunner` + `SqlMessageStorage` with no external service.
4. **Kyla resumable stream:** One `KylaThreadDO` runs `packages/kyla` (`@tanstack/ai`), streams over SSE, survives a page reload mid-turn by replaying buffered chunks, and persists the finalized message + usage row to Postgres.

**Decision gate:**
- **All 4 pass cleanly** → Write the superseding ADR and build POC exit tests #4 and #9 directly on `apps/engine` (Cloudflare hosted, Postgres self-hosted).
- **Cloudflare DO + Effect v4 beta hits blocking bugs** → Run the exact same `apps/engine` on **Fly.io + Postgres** (`ClusterWorkflowEngine`, deployed via `@alchemy.run/fly`) while still provisioning **Cloudflare R2** via Alchemy, keeping the Cloudflare DO backend as a drop-in layer swap later.
