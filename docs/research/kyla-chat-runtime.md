# Where Kyla's chat runs

## Answers (2026-11-05)

The questions:
- Should Kyla's interactive chat run on Vercel Workflow (npm `workflow`) for durability and resumability, instead of the plan in ADR-0001 and #8? What does each option cost?
- Is this claim true: "Do not run standard interactive chat streaming through Hatchet. The roundtrip hops and double-streaming overhead will make Kyla feel sluggish"?

Four passes answered them on 2026-11-05:
- **Part 1:** Vercel Workflow as the runtime for Kyla's chat.
- **Part 2:** TanStack AI's own durability and resumability.
- **Part 3:** prices.
- **Part 4:** Kyla's chat streamed through Hatchet, measured on a local engine and on our Hatchet Cloud dev tenant.

Each part lists its own sources. Source keys such as A, W, V and P belong to their part, and P is a different probe in each part. The probes ran in `/tmp`, outside the repo. Nothing was deployed to Vercel or Fly.

Two givens from Alvaro (2026-11-05):
- **Turn length is open.** #8's `maxIterations(5)` is TanStack AI's default, set for the POC, not a product limit. With many tools and long generations, one turn can run for minutes. A thread can last as long as it likes: the limits below apply to one turn, from a member's message to the end of Kyla's answer.
- **Vercel Hobby until MVP launch.** Hobby stops any function at 300 s and can't buy usage past its allowances (Part 3 §4).

### The options

| Option | What it is | Reload or second tab mid-answer | Turn longer than 300 s | Crash or redeploy mid-turn | Changes to ADR-0001 and #8 | Hobby, 9,000 turns a month |
|---|---|---|---|---|---|---|
| **Plan (#8)** | TanStack AI `chat()` in a plain Vercel function. Long work goes to Hatchet through a tool (#9) | The in-flight answer is lost. In the POC the thread lives in the tab | Cut off: Vercel returns a 504 and the turn dies (Part 2 §2) | The turn is lost. Tool writes that already committed stay, and Zero shows them [INFERENCE] | Nothing | Fits: 0.94 of 4 CPU-hours, 20 of 360 GB-hours (Part 3 §7) |
| **+ stored threads** | `@tanstack/ai-persistence` with Postgres stores we write. #8 leaves stored threads to MVP 4 | A reload after the turn shows the full answer. Mid-turn, the answer appears when the turn finishes (Part 2 §5) | Cut off, as in the plan | Lost, as in the plan | Nothing | Fits, plus about 5 DB writes per turn [INFERENCE] (Part 2 §5) |
| **+ resumable streams** | A Postgres `StreamDurability` adapter we write, plus a resume `GET` | Live resume. Tested on one process only (Part 2 §2, §6) | Cut off. A reaper must close the log the dead turn leaves open (Part 2 §2) | As a cut-off turn | A chunk table, a reaper, and up to 50 ms more before the first word | Fits, plus about 20 inserts per second of streaming [INFERENCE] (Part 2 §5) |
| **TanStack in one Workflow step** | Keep TanStack AI. One `"use step"` wraps the whole turn | Live resume, through a reconnect route we'd write (Part 1 §4.2) | Cut off: a step can't outlast one function call (Part 1 §1) | A retry reruns the whole turn: tools and usage run twice, and the stream shows both attempts (Part 1 §4.2) | Adds Workflow. TanStack AI stays | Over: about 54,000 events against 50,000 included, so about 8,300 turns [INFERENCE: 6 events per turn] |
| **`WorkflowAgent`** | Replace TanStack AI in chat with AI SDK 7's `WorkflowAgent` | Live resume (Part 1 §3) | Runs on: each model call and each tool is its own step, and only a single step past 300 s fails (Part 1 §1, §3) | Each step resumes, provided every write takes an idempotency key (Part 1 §5) | Replaces most of #8, and ADR-0001's reason for TanStack AI: one tool catalog shared with MCP (Part 1 §4.3) | Over: 153,000 events against 50,000, so about 2,900 turns (Part 3 §7) |
| **Loop on the Hatchet worker** | TanStack AI `chat()` runs in a Hatchet task on Fly. The chat route relays the task's `putStream` chunks (Part 4) | Lost: the stream has no replay, so reloads need stored threads (Part 4 §3) | The worker runs on, up to an `executionTimeout` we set. The relaying route still stops at 300 s, and the browser misses what is sent before it reattaches (Part 4 §3) | Lost, or with retries on, the whole turn reruns [INFERENCE] | Contradicts ADR-0001, which keeps watched work in the web app. #8's route becomes a relay | Fits on Vercel, like the plan. One Hatchet run per turn, inside the free tier (Part 4 §4) |

### Monthly Vercel usage

Assumptions: 300 chat turns a day at MVP, 10× that at Beta, and 10× again after that (Part 3 §7). Hobby until MVP launch, then Pro from Beta (`docs/plan.md:208`). LLM tokens are left out, because they cost the same in every option.

| Scenario | Turns a month | Vercel plan | Plan (#8) | TanStack in one Workflow step | `WorkflowAgent` | Loop on the Hatchet worker |
|---|---|---|---|---|---|---|
| MVP | 9,000 | Hobby | $0, inside the allowances | Over the 50,000-event cap at about 8,300 turns [INFERENCE] | Over the cap at about 2,900 turns | $0, inside the allowances [INFERENCE] |
| Beta | 90,000 | Pro | $3.40 | $18.90 [INFERENCE] | $40.70 | ≈ $3.40 [INFERENCE] |
| 10× Beta | 900,000 | Pro | $34 | $189 [INFERENCE] | $407 | ≈ $34, plus Hatchet runs past 1M a month at $30 per million [INFERENCE] |

- Hobby "cannot purchase additional usage" (Part 3 §1).
- Pro costs $20 a month with $20 of usage credit (Part 3 §3).
- The plan's memory figures are an upper bound: turns that share an instance split its memory cost (Part 3 §3).

### Reading [INFERENCE]

- **The paste's claim, measured (Part 4).** Our Hatchet Cloud dev tenant is in AWS us-east-1, next to Vercel `iad1` and Fly `iad`. With the round trips to the test machine taken out, streaming a turn through it adds about 0.2 s before the first word at p50 and 0.3–1.0 s at p95, against the 2 s budget of exit test 4. Almost all of that is dispatch, the time from the trigger until the task starts on the worker. Relaying each chunk adds 18–40 ms, about what a local engine adds, so the "double streaming" is cheap and the text doesn't stutter. So "sluggish" overstates the median and is fair at the tail, but not for the reason the paste gives.
- **Other costs of streaming chat through Hatchet** (Part 4 §1, §3):
  - The stream has no replay, so reloads and second tabs still need stored threads.
  - One cloud subscription failed mid-stream with `INTERNAL`. The answer then stops in the browser while the worker keeps going.
  - Every chat turn would depend on Hatchet Cloud being up, not just background work.
  - On Hobby the relaying route still stops at 300 s.
  - The route needs Hatchet's gRPC Node client, because the fetch-based `/core` client can't subscribe (`tanstack-ai-and-hatchet.md` §8).
- **Long turns.** On Hobby, every option that runs the loop inside a Vercel function stops at 300 s, and the Workflow options don't fit Hobby's 50,000 events at MVP volume. Before MVP launch that leaves two ways to let a turn run past 300 s:
  - keep the loop in the web app with a wall-clock budget, and hand anything longer to a Hatchet task, the way #9 hands off bulk moves;
  - run the loop on the Hatchet worker, and pay Part 4's first-word cost on every turn.
- **Resuming** after a reload or in a second tab doesn't need Workflow. Stored threads are rows in our Postgres (PlanetScale when hosted, the compose file's Postgres when self-hosted), and Zero can sync them to every tab. TanStack AI's resumable streams add live resume while the function producing the answer stays alive (Part 2 §2).
- `WorkflowAgent` costs more than its Vercel bill:
  - It replaces TanStack AI in chat. No MCP server for AI SDK tools turned up, and ADR-0001 chose TanStack AI for one tool catalog shared with MCP (Part 1 §4.3).
  - Every write tool and every usage row needs an idempotency key under a unique index (Part 1 §5).
  - Vercel would store the chat, the tool results and every token: readable for 1 day on Hobby or 7 days on Pro, and deleted within 66 or 96 days. A workspace's own model key may end up in step inputs too (Part 1 §8).
  - The first word arrives about 0.3 s later at p75, against a 2 s budget. One open issue reports a 39-minute queue stall (Part 1 §6).
  - Vercel Queues, which Workflow runs on, is still labelled Beta (Part 1 §1), and the vendor hasn't tested Vite 8 (Part 1 §2).
  - For self-hosters, the Postgres World is a "reference implementation" with no auth and no encryption. It would be a second job engine next to `hatchet-lite` (Part 1 §7).
- **Decided (Alvaro, 2026-11-05): the hybrid.** Chat streams from the web app, as ADR-0001 and #8 plan. A turn that outgrows its time budget continues on the Hatchet worker (#11), and stored threads move from MVP 4 into the POC (#8). The figures marked [INFERENCE] in this file give way to what the deployed POC measures (POC map, #1 §10).

### Corrections to earlier research

Row 70 of [job-runners-and-cold-email.md](job-runners-and-cold-email.md) (Vercel Workflow):
- The 50,000 included events are a Hobby allowance only, and Pro pays from the first event. Data written ($0.50/GB), data retained ($0.50/GB-month), function compute and Vercel Queues are billed on top (Part 3 §1).
- "Up to 3 times" means 3 retries, so 4 attempts in all (Part 1 §8).
- The Postgres World is a "reference implementation" with no auth on its routes and no encryption (Part 1 §7).
- Per-key concurrency: one active run per hook token, through `start({ experimental_hook })`. It arrived in 5.4.0 and is experimental (Part 1 §8).
- `DurableAgent` and `@workflow/ai` are deprecated. Their successors are `WorkflowAgent` and `WorkflowChatTransport` in `@ai-sdk/workflow`, on AI SDK 7 (Part 1 §3).

---

## Part 1. Vercel Workflow as the runtime for Kyla's chat

Scope: should Kyla's interactive chat run on Vercel Workflow (npm `workflow`) instead of the plan in ADR-0001 and #8? Background jobs stay on Hatchet. Prices are in Part 3, and TanStack AI's own durable streams are in Part 2.

Versions on npm today (N): `workflow` **5.4.0** (2026-11-04T21:56Z; 5.0.0 shipped 2026-09-30), `@workflow/world-postgres` 5.1.1, `@workflow/world-vercel` 5.4.0, `@workflow/nitro` / `@workflow/vite` 5.0.8. `@ai-sdk/workflow` **2.0.95** (2026-11-05) depends on `ai` **7.0.163** and peers `workflow ^5.1.0`. The old `@workflow/ai` 5.0.3 peers `ai ^6` and is deprecated. There is no `@workflow/tanstack-start` package (npm 404).

Sources (fetched 2026-11-05, GET only):
- **W**: `vercel/workflow` at `main` commit `54f7fd4` (2026-11-05 16:49 −0800), `https://github.com/vercel/workflow/blob/54f7fd4/<path>`. Docs source is `docs/content/docs/v5/<page>.mdx` and `docs/content/worlds/v5/<page>.mdx`.
- **WD**: the Workflow SDK docs site, `https://workflow-sdk.dev/docs/<page>` and `https://workflow-sdk.dev/worlds/<page>`. These pages are rendered from the W sources above (spot-checked: `/docs/getting-started/tanstack-start`, `/docs/performance` and `/worlds/postgres` all return 200). Line numbers below are from the W `.mdx` files.
- **A**: `TanStack/ai` at `main` commit `644a780` (2026-11-05), the same commit as [tanstack-ai-and-hatchet.md](tanstack-ai-and-hatchet.md).
- **AS**: AI SDK docs, `https://ai-sdk.dev/v7/docs/agents/workflow-agent` (fetched as Markdown, 911 lines). The AI SDK owns `WorkflowAgent` and `WorkflowChatTransport` now, so this is their primary source.
- **V**: Vercel docs, `https://vercel.com/docs/<page>.md`, plus changelog and blog entries at `https://vercel.com/changelog/<slug>.md` and `https://vercel.com/blog/<slug>.md`.
- **N**: npm registry (`npm view`, `npm pack`). Tarballs inspected: `nitro@3.0.260903-beta`, `workflow@5.4.0`, `@workflow/nitro@5.0.8`, `@workflow/builders@5.0.8`, `@ai-sdk/workflow@2.0.95`, `@ai-sdk/anthropic@4.0.97`, `@ai-sdk/provider-utils@5.0.75`.
- **R**: this repo.
- **P**: probe `/tmp/wf-probe/app`, outside the repo. It is a Nitro v3 app (`nitro@3.0.260903-beta`, `workflow@5.4.0`, `@tanstack/ai@1.2.0`, `vite@8.3.5`, Node 26.13.0) on the Local World. One workflow runs a whole TanStack AI `chat()` turn inside one `"use step"`. The turn uses `fakeText`, a `moveDeal` server tool and an `onUsage` middleware, and writes every AG-UI chunk to `getWritable()`. A POST route starts the run and relays `run.readable` as SSE. A GET route replays `getReadable({ startIndex })`. Scripts: `ttft.mjs`, `twotabs.mjs`. Side effects are logged to `/tmp/wf-probe/side-effects.log`.

| # | Question | Short answer |
|---|---|---|
| 1 | Status and limits | `workflow` 5.4.0 (2026-11-04). Vercel Workflows has been **GA since 2026-04-16**, but the Vercel Queues it runs on are still labelled **Beta**. You write `"use workflow"` orchestrators that are replayed from an event log, and `"use step"` functions that do the real work. Steps retry 3 times by default (4 attempts). `sleep` has no limit. Hooks resume a run from outside. Runs have no time limit. **One step can last as long as one function invocation: 300 s on Hobby, 800 s on Pro, 1,800 s as an opt-in beta on Pro.** Payloads up to 50 MB. Stream chunks up to 10 MB, 1,000 chunks/s per stream. 25,000 events and 10,000 steps per run. Replay is capped at 240 s. Payloads are kept 1 day after the run ends on Hobby (deleted within 66 days) and 7 days on Pro (deleted within 96). |
| 2 | TanStack Start | **Officially supported since 2026-06-16.** Add `workflow()` from `workflow/vite` as the first Vite plugin. It is really the Nitro module wrapped as a Vite plugin. The vendor runs TanStack Start end-to-end in CI on Vercel and on the Postgres World, but its workbench pins **Vite 7.3** and Nitro `^3.0.260610-beta`. **Vite 8 is untested by them.** Our exact Nitro build ran workflows fine in P (dev only). On Vercel the module adds one function, `/.well-known/workflow/v1/flow`, with `maxDuration: "max"` and a `queue/v2beta` trigger on `__wkf_workflow_*`. That one function runs both orchestration and steps. |
| 3 | AI chat support | `DurableAgent` and `@workflow/ai` are **deprecated**. Their successors are AI SDK 7's `WorkflowAgent` and `WorkflowChatTransport` from `@ai-sdk/workflow`. **Each model call is a durable step.** Each tool is a step if its `execute` has `"use step"`. Tokens go step → `getWritable()` → Redis-backed run stream (written over a WebSocket) → `run.readable` in the route → `useChat` from `@ai-sdk/react`. Reconnecting needs the `x-workflow-run-id` header plus a `GET /{runId}/stream?startIndex=`. Approval is `needsApproval` on the tool: the run suspends until the user answers. |
| 4 | TanStack AI compatibility | **There is no official integration** (searched both repos, both doc sites, issues and npm). In P, TanStack `chat()` runs inside one step and streams AG-UI chunks through Workflow. `keyedAdapter`, `onUsage`, AG-UI events and the shared MCP tool catalog all keep working. `needsApproval` ends the step with an interrupt, and the resume would have to be built by hand. **But one step per turn is coarse: a retry reruns every model call and tool, and the stream then carries both attempts (P: 23 → 46 chunks, `moveDeal` ran twice).** Fine-grained durability means rebuilding the agent loop by hand. For that, the realistic path is to **switch Kyla's chat to AI SDK 7 `WorkflowAgent`**, which replaces most of #8's stack (§4.3). |
| 5 | Durability per failure | Crash or timeout: the step reruns (at least once). Redeploy: the run finishes on the deployment it started on. Reload or network drop: the client reconnects by run ID and `startIndex`, which works only if the run ID is stored somewhere. Second tab: any number of readers can follow one run (P), and `start({ experimental_hook: { token } })` allows only one active turn per thread. **A retried step can apply the deal move twice.** We would need a per-step idempotency key (`stepId`, which is stable across retries) stored under a unique index in the same transaction as the audit row. |
| 6 | Latency | Vercel publishes figures for the Vercel World in `iad1` (v5.2.0, p75): **172 ms from `start()` to the first line of the first step, and 102 ms per chunk from writer to reader.** So expect roughly **+0.3 s before the first token** on a warm deploy [INFERENCE: simply adding them up]. Open issues report bad tails: one queue first delivery waited 39 min, and step gaps grow with the length of the run. P on the Local World: +37 ms p50 against `chat()` in the route. No first-token figure for a chat on Vercel is published, so it has to be measured on a preview (§6). |
| 7 | Self-hosting | There are 3 official Worlds: **Local** ("for development, not production"), **Postgres** (a "reference implementation … not optimized for scale, speed, or security", with no auth on its routes and no encryption) and **Vercel**. There are also 15 community Worlds. Postgres World: any PostgreSQL, **18 is what the docs and CI use**. It needs no extensions (none in its 31 migrations), uses graphile-worker inside the app process, needs a session connection for `LISTEN/NOTIFY` and a `bootstrap` migration on every deploy, and must not run on serverless. It does run under a TanStack Start Node server through a Nitro plugin that calls `world.start()`. The vendor's own workbench and CI do exactly this. |
| 8 | Data | Vercel stores the run input, every step's input and output, hook payloads, the event log and **stream contents**, encrypted with a key per run, **in the run's region** (ours would be `iad1`). Hook records sit in `iad1` and metadata in observability systems that are not pinned to a region. Payloads are readable for 1 day (Hobby) or 7 days (Pro) after the run ends, and every copy is deleted within 66 or 96 days. **Yes, chat messages and tool results would be stored there.** With `WorkflowAgent` and a per-workspace provider object, the **workspace's API key header would be stored in model-step inputs too.** `experimental_retention: 0` cuts readability to the end of the run, but copies are still kept for up to 36 days. |

---

### 1. Status, model, limits

**Status.**
- Vercel declared Workflows GA on April 16, 2026: "Today, Vercel Workflows is generally available" (V `blog/a-new-programming-model-for-durable-execution.md` L3, L15, L295). The open-source kit had gone to public beta on 2025-10-23 (V changelog sitemap, "Open source Workflow Development Kit is now in public beta").
- Vercel's product page has no beta label (V `docs/workflows.md`).
- The engine underneath is Vercel Queues. Its page still says "Vercel Queues are available in Beta on all plans" (V `docs/queues.md` L22, L83), and the generated trigger type is `queue/v2beta` (W `docs/content/docs/v5/how-it-works/framework-integrations.mdx` L222-L233).
- Several features are still marked experimental: the QuickJS VM, dynamic workflows, `experimental_retention`, `start({ experimental_hook })` and 1,800 s steps (V `docs/workflows/pricing.md` L100-L116; V `docs/workflows/retention.md` L152; V changelog `workflow-steps-now-support-extended-function-durations`).
- Licence: Apache-2.0 (W `LICENSE.md`; N).

**Model.**
- A `"use workflow"` function only orchestrates. It runs in a sandbox without Node APIs, and it must be deterministic, because it "gets re-run multiple times … using the event log to resume" (WD `foundations/workflows-and-steps` L22-L52).
- A `"use step"` function has full Node access, and its result is persisted (L54-L83). "The step usually executes inline in the same invocation; when the invocation's inline budget is exhausted or its timeout approaches, the step is handed to the queue" (L129).
- Every change is an event in an append-only log, and state comes from replaying it (WD `how-it-works/event-sourcing` L16-L26).
- Retries: by default `maxRetries = 3`, "up to 4 times total". `FatalError` skips the retries, and `RetryableError` sets the delay (WD `foundations/errors-and-retries` L13-L140).
- `sleep()` suspends the run without compute (WD `foundations/workflows-and-steps` L121-L139).
- Hooks and webhooks resume a run with outside data (WD `foundations/hooks`; V `docs/workflows/concepts.md` L146-L205).
- Streams: `getWritable()` can be used only inside steps, because "streams bypass the event log" (WD `foundations/streaming` L195-L203).

**Limits** (V `docs/workflows/pricing.md` L75-L142 unless noted):
- Run duration "No limit". `sleep` "No limit".
- Step runtime: "see Vercel Functions limits". With Fluid compute that is Hobby 300 s, Pro and Enterprise 800 s, plus an "1800s (30 minutes) Beta" extended maximum (V `docs/functions/limitations.md` L146-L159). Steps opt in to 1,800 s with `VERCEL_ENABLE_WORKFLOW_EXTENDED_MAX_DURATION=1`, on Pro and Enterprise only (V changelog 2026-07-24).
- How a step's limit relates to `maxDuration`: on Vercel the Nitro module sets the flow function to `maxDuration: 'max'` (W `packages/nitro/src/index.ts` L359-L374). Steps therefore get the plan's maximum, not our route's `maxDuration`.
- The **chat route** that relays the stream is an ordinary function with its own limit. When that route hits its limit, "the client should reconnect to the durable stream" (WD `foundations/streaming` L61-L83).
- Payload (run, step or hook input/output): 50 MB. Entity storage per run: 2 GB. Replay: 240 s. Events per run: 25,000. Steps: 10,000. Events per run per second: 200. Run creations per second: 1,000.
- Streams: storage "Unlimited", chunk 10 MB, "1,000" chunks per second per stream.
- Rate limits are 50,000 requests/min on Hobby and 500,000 on Pro. A throttled request is retried with backoff, not failed (L131-L142).
- Workflow handlers default to the `nodejs22.x` Vercel runtime (WD `getting-started/nitro`, module options table).
- Retention: see §8.

### 2. TanStack Start

**Official integration.**
- Changelog, June 16, 2026: "Workflow SDK now supports TanStack Start applications on Vercel … the existing `workflow/vite` plugin works directly" (V `changelog/workflow-sdk-now-supports-tanstack-start.md` L1-L9).
- The guide says to put `workflow()` first, before `tanstackStart()` and `nitro()` (WD `getting-started/tanstack-start` L43-L58).
- `workflow/vite` is just `export { workflow } from '@workflow/nitro/vite'` (W `packages/workflow/src/vite.ts`). That plugin registers the Nitro module from inside Vite (W `packages/nitro/src/vite.ts` L11-L60). So TanStack Start support is Nitro v3 support. The native Nitro v3 integration was itself announced "in beta" on 2026-06-13 (V `changelog/workflow-sdk-now-runs-natively-in-nitro-v3.md` L7).
- Our config is `tanstackStart(), nitro(), viteReact()` behind `varlockVitePlugin` and `tailwindcss` (R `apps/web/vite.config.ts` L15). `workflow()` would go first.

**Versions.**
- The vendor's TanStack Start workbench uses `@tanstack/react-start ^1.168.60`, **`vite ^7.3.6`**, `nitro` from the catalog (`^3.0.260610-beta`) and `ai` 7.0.85 (W `workbench/tanstack-start/package.json`; `pnpm-workspace.yaml` L21, L30-L33). `@workflow/vite` and `@workflow/nitro` declare no peer range for vite or nitro (N).
- TanStack Start is in the vendor's CI on three tracks: Vercel production e2e (W `.github/scripts/vercel-e2e-matrix.js` L69-L71), local dev, and **local Postgres on `postgres:18-alpine`** (W `.github/workflows/tests.yml` L1175-L1205; `scripts/create-test-matrix.mjs` L162-L165).
- Nitro `3.0.260903-beta`, our version, supports the `vercel.functionRules` option the module relies on (N tarball `dist/docs/1.deploy/2.providers/21.vercel.md` L59-L87).
- In P, workflows and steps ran under Nitro `3.0.260903-beta` on Node 26.13.0, with `vite@8.3.5` installed. P is standalone Nitro in dev, not a TanStack Start production build with Vite 8.

**Deploy shape on Vercel.**
- The module bundles the workflow routes into Nitro.
- On the `vercel` preset it gives `/.well-known/workflow/v1/flow` `maxDuration: 'max'` and one trigger, `WORKFLOW_QUEUE_TRIGGER` (W `packages/nitro/src/index.ts` L271-L374). That trigger listens on topic `__wkf_workflow_*`, consumer `default`, with `retryAfterSeconds: 5` (W `docs/content/docs/v5/how-it-works/framework-integrations.mdx` L207-L236).
- "Both orchestration messages and step messages use this topic family." Steps have no route of their own (L45, L236).
- A second route, `webhook/:token`, exists for `createWebhook()`.
- The flow function is reachable only by Vercel Queues (W `docs/content/worlds/v5/vercel.mdx` L540-L546).
- Fluid compute must be on, "otherwise each workflow resume incurs a separate function cold start" (W `docs/components/custom/fluid-compute-callout.tsx` L3-L11).
- A run is pinned to the region of the function that started it. For us that is `iad1`, the same as our functions (V `docs/workflows.md` L130-L158).

**Open issues that touch our stack** (W issues, open on 2026-11-05):
- [#4442](https://github.com/vercel/workflow/issues/4442): with Nitro `3.0.260903-beta` on Node 26, every local step failed (`ERR_IMPORT_ATTRIBUTE_MISSING`). It was reported on workflow 4.8.9 and also reproduced on 5.0.0-beta.57. **P did not reproduce it on 5.4.0 + Node 26.13.0.**
- [#1003](https://github.com/vercel/workflow/issues/1003): a native module (`sharp`) fails inside a step on TanStack Start + Vite + Nitro on Vercel, while the same code works in a plain server function. The user's workaround copies traced `node_modules`.
- [#3004](https://github.com/vercel/workflow/issues/3004): importing `@ai-sdk/workflow` broke the step bundle on Nitro and Nuxt (pnpm, `ajv` dynamic `require`). It was reported on workflow 4.6, and a commenter suggests v5 fixes it, untested.
- [#5123](https://github.com/vercel/workflow/issues/5123): in `@workflow/vite` dev, deleted files queue full rebuilds.
- [#3026](https://github.com/vercel/workflow/issues/3026), [#3753](https://github.com/vercel/workflow/issues/3753): latency, see §6.
- [#3081](https://github.com/vercel/workflow/issues/3081): `step_created` row and event are written non-transactionally, and a crash between the two "wedges the run permanently".

### 3. What Workflow ships for agents and chat

**Packages.**
- `@workflow/ai` is "deprecated in Workflow 5". New code should use `WorkflowAgent` and `WorkflowChatTransport` from `@ai-sdk/workflow` (WD `api-reference/workflow-ai` L10). `DurableAgent` is "Deprecated: use AI SDK's WorkflowAgent" (WD `api-reference/workflow-ai/durable-agent` L12-L16).
- `@ai-sdk/workflow` "requires Workflow 5, as well as the `ai` package" (AS L38-L44). The latest release, 2.0.95, pins `ai` 7.0.163 (N).
- Vercel's own comparison page puts eve, `ToolLoopAgent` and `WorkflowAgent` side by side (V `kb/guide/eve-vs-ai-sdk-agents-vs-workflowagent.md`). eve is the runtime ADR-0001 replaced.

**How tokens reach the browser.**
1. `WorkflowAgent.stream({ writable: getWritable<ModelCallStreamPart>() })` writes raw model parts from inside the model step (AS L94-L138, L176-L188).
2. On Vercel, streams are "backed by a performant Redis-based stream" (WD `foundations/streaming` L143-L148). Writes go over a WebSocket by default (WD `worlds/vercel` L413-L421), and "Writes are flushed immediately by default" (WD `foundations/streaming` L546-L548).
3. The POST route returns `createUIMessageStreamResponse({ stream: run.readable.pipeThrough(createModelCallToUIChunkTransform()) })` (AS L140-L155).
4. The client is `useChat` from `@ai-sdk/react` with the AI SDK UI-message protocol, **not** TanStack's AG-UI.

**Reconnecting.**
- `WorkflowChatTransport` notices a stream that ended without a `finish` chunk. It then reconnects with `GET {api}/{runId}/stream?startIndex=`. The POST must return `x-workflow-run-id` (AS L195-L285).
- After a reload the client has to know the run ID. The docs keep it in `localStorage` and pass `useChat({ resume: true })` (WD `api-reference/workflow-ai/workflow-chat-transport` L122-L160).
- A resume landing mid-part drops the partial part (L257-L294). The reconnect route replays raw parts from index 0 and skips already-delivered UI chunks (WD `ai/chat-session-modeling` L188-L242).
- On Vercel, a client disconnect does not end the relaying function unless `supportsCancellation` is set (WD `foundations/streaming` L61-L83).

**Mapping calls to steps.**
- "The model call runs inside a durable step" (AS L637-L643). Vercel's guide: "Model calls run as durable steps, and tools gain checkpointing and retries when their `execute` function is marked `'use step'`" (V `kb/guide/eve-vs-ai-sdk-agents-vs-workflowagent.md` L54).
- Model retries come from the SDK's `maxRetries`. "The durable model step does not add another retry layer." Completed model and tool steps are reused on replay (AS L836-L842).
- On a retry the agent emits `reset-step`, so clients drop partial parts from the failed attempt (AS L190-L193).
- There is no default step limit. Use `stopWhen: isStepCount(5)` (AS L402-L438).
- Usage arrives per model call in `onStepEnd({ usage })` (AS L594-L628).
- Two chat shapes are documented: **single-turn** (one run per user turn, history owned by the app) and **multi-turn** (one run per thread waiting on a hook between turns) (WD `ai/chat-session-modeling` L20-L264).

**Human approval.**
- `needsApproval: true`, or an async predicate, on the tool. "The agent pauses and emits an approval request … The workflow suspends until the user approves or denies" (AS L323-L357).
- `experimental_toolApprovalSecret` HMAC-signs approvals, so forged client history can't approve a tool (AS L359-L400).
- Without `WorkflowAgent`, the same thing is built from a hook: `createHook()` in the workflow and `resumeHook(token, payload)` from an authenticated route (WD `foundations/hooks` L16-L119, L540-L580).
- Vercel measured hook resume at 425 ms p75 (WD `performance` L122-L127).

### 4. TanStack AI 1.2 compatibility

**4.1 No official integration.**
- A text search of A@`644a780` (code and `docs/`) finds no reference to Vercel Workflow. The only hit is `@workflow/serde` as a lockfile dependency of `@vercel/sandbox`.
- A search of W@`54f7fd4` finds no reference to TanStack AI.
- `npm search` turns up TanStack's own `@tanstack/ai-durable-stream` and `@tanstack/ai-persistence`, and a community `@durable-streams/tanstack-ai-transport`, but no Workflow bridge (N).
- GitHub issue searches of both repos ("workflow", "durable", "tanstack ai") found none either.
- TanStack's own resumable streams cover delivery only: "The `GET` above only *replays*. The `POST` that started the run produces the chunks, so if that host stops, the log stops growing" (A `docs/resumable-streams/overview.md` L192-L196).

**4.2 TanStack `chat()` inside one step (P).** Per item:
- **Streams through Workflow: yes.** 23 AG-UI chunks (`RUN_STARTED` … `TOOL_CALL_*` … `RUN_FINISHED`) went into `getWritable()` and out through `run.readable` as SSE. A GET with `startIndex=20` replayed the rest.
- **`keyedAdapter`: yes** [INFERENCE: P used `fakeText`]. The step gets only IDs (`workspaceId`), resolves the key inside the step and builds the adapter there. The key never crosses a step boundary, so it is never written to the event log.
- **`onUsage`: yes.** It fired once per model call inside the step (P log: 2 `USAGE` lines per attempt).
- **`needsApproval`: partly.** The step ends with `RUN_FINISHED` carrying `outcome: { type: "interrupt", interrupts: [{ reason: "tool_call", … }] }`, and the tool does not run (P). Resuming needs workflow code that awaits a hook, then a second step that calls `chat()` again with TanStack's `resume` [INFERENCE, not built].
- **AG-UI events: yes.** They are plain objects and serialize unchanged.
- **One catalog shared with `createMCPServer`: yes.** Tools stay `toolDefinition(...).server(fn)`. The MCP route calls them outside any workflow. `"use step"` called outside a workflow "is a no-op" (WD `foundations/workflows-and-steps` L89-L118).
- **Client:** `fetchServerSentEvents` reads the SSE. Automatic resume needs a route that maps TanStack's reconnect offset (`Last-Event-ID` / `?offset`, `X-Run-Id`) onto `getRun(runId).getReadable({ startIndex })`. Its rules are in A `docs/resumable-streams/custom-adapter.md` L140-L170 [INFERENCE, not built].

**The catch: the durability unit is the whole turn.**
- With `failFirstAttempt`, the step threw after the turn finished. Workflow retried it.
- On the retry the model calls ran again, so there were 2× `USAGE` rows. `moveDeal` ran again ("attempt=1 TOOL moveDeal", then "attempt=2 TOOL moveDeal").
- The stream then held **46 chunks: both attempts back to back**. The TanStack client has no `reset-step` equivalent, so a user would see the answer twice [INFERENCE].
- Getting one step per model call and per tool means driving TanStack's loop from workflow code: one model call per step, then tools in their own steps. That is a hand-written copy of what `WorkflowAgent` does [INFERENCE].
- The cheap compromise is `maxRetries = 0` on the turn step, which is what we have today. The only gains are a stream that survives a reload and a turn that outlives the request [INFERENCE].

**4.3 If we switch to AI SDK 7 `WorkflowAgent`.** What it would replace:

| ADR-0001 / #8 item | Replaced by |
|---|---|
| "Kyla is one TanStack AI function with two hosts" | Chat on AI SDK 7 `WorkflowAgent`. Hatchet tasks either stay on TanStack AI (two agent stacks) or move to AI SDK too [INFERENCE]. |
| `chat()` + `toServerSentEventsResponse` in `POST /api/chat/$workspaceSlug` | `start(kylaTurn, [...])` + `createUIMessageStreamResponse(run.readable.pipeThrough(createModelCallToUIChunkTransform()))`, plus a `GET …/$runId/stream` route (AS L222-L278). |
| `useChat({ connection: fetchServerSentEvents })` from `@tanstack/ai-react` | `useChat({ transport: new WorkflowChatTransport() })` from `@ai-sdk/react` (AS L195-L220). The UI parts in [tanstack-ai-generative-ui.md](tanstack-ai-generative-ui.md) would need re-mapping to AI SDK UI parts [INFERENCE]. |
| `toolDefinition(...).server<KylaToolContext>(fn)` | `tool({ inputSchema, contextSchema, execute })` with `"use step"` executes, plus `runtimeContext` / `toolsContext`. These must be serializable data, never DB or SDK clients (AS L465-L518). |
| `createMCPServer` from `@tanstack/ai-mcp` over the same tools | No equivalent in the sources read. MCP would need its own adapter over the same core functions. Unverified. |
| `onUsage` middleware + `ctx.defer` | `onStepEnd({ usage })` (AS L594-L628). Writes from a callback run in workflow context, so a DB write would have to happen in a step [INFERENCE]. |
| `keyedAdapter` (workspace keys) | A per-workspace provider instance. **`serializeModelOptions` resolves a function-valued `headers` property and includes it** (N `@ai-sdk/provider-utils@5.0.75` `dist/index.d.ts`, "serialize-model-options"). Anthropic's headers are `{ "x-api-key": … }` (N `@ai-sdk/anthropic@4.0.97` `dist/index.js` L7503-L7515), and `WorkflowAgent` passes the model instance into its model step (W issue #3026, last comment). So the workspace key would be written into step inputs [INFERENCE from these three]. Alternatives: AI Gateway string models, or a custom model class that serializes only a workspace ID [INFERENCE]. |
| `maxIterations(5)` | `stopWhen: isStepCount(5)`. There is no default limit (AS L402-L421). |
| `needsApproval` interrupts | `needsApproval` on `tool()`, plus a signed-approval secret (AS L323-L400). |
| Stop = shared `AbortController` | A stop hook plus `AbortController` in the workflow, or `getRun(runId).cancel()` (WD `cookbook/agent-patterns/agent-cancellation`; WD `foundations/cancellation` L13-L54). |
| `fakeText()` route tests | Not covered here. AI SDK test models are not in the sources read. |
| Durable streams off | Streams are always durable (Redis-backed on Vercel). |

### 5. Durability for each failure

| Failure | What Workflow does | Source |
|---|---|---|
| Flow function crash, OOM or timeout mid-step | The step reruns under its retry policy, and you see two `step_started` events. A model step rerun emits `reset-step`. | WD `errors/step-executed-multiple-times`; AS L190-L193 |
| Chat route (stream relay) times out | The run goes on. The client reconnects to the stream. | WD `foundations/streaming` L61-L83 |
| Redeploy mid-turn | "Workflows keep running on the deployment they were created on". A rollback doesn't stop them. | V `docs/workflows/concepts.md` L207-L216 |
| Tab reload | Reconnect by run ID with `startIndex`. The run ID has to come from `localStorage` or our DB. | AS L195-L285; WD `api-reference/workflow-ai/workflow-chat-transport` L122-L160 |
| Network drop | `WorkflowChatTransport` retries, `maxConsecutiveErrors` defaults to 3. | WD same page L59-L75 |
| Second tab, same thread | **Reading: fine.** P ran three concurrent readers of one run and all got the same 46 chunks. Finding the run ID needs a shared store, for example the thread row synced by Zero [INFERENCE]. **Writing:** single-turn starts a second, racing run unless `start(fn, args, { experimental_hook: { token: "thread:<id>" } })` is used. A duplicate then "throws `HookConflictError` carrying the owner's `conflictingRunId`". Multi-turn: every source resumes the same hook, and messages queue between turns. | P `twotabs.mjs`; V `changelog/atomic-start-hooks-in-the-workflow-sdk.md` L7-L60; WD `foundations/idempotency` L56-L237; WD `ai/chat-session-modeling` L266-L268 |

**Retries against our side-effecting tools.**
- Yes, a retried step can apply the deal move twice. Workflow calls a step that ran but did not record its result a failure, and runs it again. "A connection failure does not prove that the backend rejected a write" (WD `foundations/errors-and-retries` L36-L43, L169-L175). P showed `moveDeal` running on both attempts.
- One narrow case is safe: "A rate-limited write that records a step's result is retried for as long as the function invocation runs, so the step doesn't run again" (V `docs/workflows/pricing.md` L136).
- The documented key is `getStepMetadata().stepId`: "Stable across retries … Globally unique per step" (WD `foundations/idempotency` L18-L54).
- What we would need [INFERENCE]:
  - Each tool as its own step (the `WorkflowAgent` path).
  - The core function takes an idempotency key (`stepId`).
  - In the same transaction it inserts the audit row with that key under a unique index and does the move only if the insert succeeds.
  - On conflict it returns the earlier result.
  - Usage rows need the same treatment, keyed per model step.
- In the one-step TanStack layout, `stepId` is shared by the whole turn. Tool-call IDs also change when the model is called again. So the key would have to be `stepId` plus the tool-call position, which breaks if the rerun model picks different tools [INFERENCE].

### 6. Latency before the first token

**Published** (WD `performance` L41-L185):
- Setup: Vercel World, `iad1`, production, warmed. The figures compare v5.2.0 with v4.8.12, measured 2026-10-08.
- Time to first step: 172 ms p75 and 253 ms for the slowest of 10 runs. This covers creating and queueing the run, replaying, and starting the step.
- Chunk trip time: 102 ms p75, with 0 of 10 runs having a chunk delayed over 1 s.
- Step-to-step overhead: 109 ms p75 and 327 ms p99. This matters for the model → tool → model hops inside one turn.
- Resume after a hook: 425 ms p75.

**For Kyla.**
- First token ≈ our route's work + 172 ms + model time to first token + about 100 ms relay, against today's route + model time to first token. That is roughly +0.3 s at p75 [INFERENCE: adding up the clocks].
- The flow function is a separate function from the chat route. If it is cold, a cold start is added. Fluid pre-warm is production-only, per [tanstack-ai-and-hatchet.md](tanstack-ai-and-hatchet.md) §4.

**Bad tails reported in open issues:**
- #3753: a Vercel Queues first delivery waited 39 minutes with no redelivery. Across that user's 88 samples, child-run dispatch to start had a median of 4.55 s and a p95 of 32.7 s.
- #3026: on long agent runs, step gaps grow roughly linearly with run history. A commenter traced part of it to `WorkflowAgent` serializing the provider model into each model step.

**P (Local World, dev, not representative of Vercel):** 30 requests each to the first SSE chunk.
- `chat()` in the route: p50 1.5 ms, p75 2.4 ms.
- Same turn through a workflow step: p50 38.5 ms, p75 40.7 ms.

**How to measure on a preview** (not done; nothing deployed):
1. A branch adds `/api/chat-wf/$workspaceSlug`: the same handler, but `start()` a one-step workflow wrapping the same `chat()` call.
2. Both routes log time to the first `TEXT_MESSAGE_CONTENT` in evlog, as #8 already plans.
3. A script near `iad1` sends 50 alternating requests to each on a production-target deploy (pre-warm is production-only) and compares p50 and p95.
4. Per-run step `createdAt` / `startedAt` timestamps (`npx workflow inspect runs --backend vercel`) split queue time from model time.

### 7. Self-hosting outside Vercel

**Worlds.**
- The manifest lists three `official` Worlds: Local, Postgres and Vercel. It lists 15 `community` ones, including Turso, MongoDB, Redis, SurrealDB, MySQL, Cloudflare, NATS, Platformatic and Eveland (W `worlds-manifest.json`).
- Local is "designed for development, not production" (WD `worlds/local` L166-L173).
- Postgres: "a **reference implementation**: it implements the complete World spec and is tested, but it is not optimized for scale, speed, or security, and it ships with **no authentication** on the workflow HTTP routes. For production use-cases we recommend cloning it and adapting it" (WD `worlds/postgres` L17-L25).

**What Postgres World needs** (WD `worlds/postgres` unless noted):
- **Postgres:** "Any PostgreSQL database works". The quickstart uses `postgres:18-alpine` (L35-L43), and so does the package's own compose file (W `packages/world-postgres/docker-compose.yaml`). Vendor CI runs the TanStack Start e2e on 18 (§2).
- **Extensions:** none. A grep of the 31 SQL migrations finds no `CREATE EXTENSION` (P grep of W `packages/world-postgres/src/drizzle/migrations`).
- **Queue:** graphile-worker 0.16.6 (N dependency), run as "a background worker" inside the app process, so "it does not work on serverless platforms" (L98-L102, L206-L213).
- **Streams:** stream chunks live in a table and are pushed with `LISTEN/NOTIFY` on "One long-lived dedicated `LISTEN` client" (W `packages/world-postgres/HOW_IT_WORKS.md` L5, L23-L31). The page says "Use a session-capable connection for `LISTEN`" (L485), so it can't go through a transaction pooler [INFERENCE].
- **Operations:**
  - Run `bootstrap` migrations on every deploy (L74-L94, L380-L406).
  - Keep `workflow` and `@workflow/world-postgres` on the same major version (L55).
  - Set `WORKFLOW_POSTGRES_JOB_LOCK_STALE_SECONDS` when more than one process shares the DB (L221, L352-L364).
- **Security:**
  - `POST /.well-known/workflow/v1/flow` accepts "any request whose headers and body are well-formed", so block it at ingress (L227-L251).
  - Data is stored "in readable form", with no encryption (L253-L257).
  - The web UI has no auth (L257).

**Under a TanStack Start Node server in a container.** Yes.
- The vendor's TanStack Start workbench adds a Nitro plugin that calls `(await getWorld()).start()` when `WORKFLOW_TARGET_WORLD=@workflow/world-postgres` (W `workbench/tanstack-start/plugins/start-pg-world.ts`; `vite.config.ts` registers it under `nitro.plugins`).
- CI runs that app's production server against Postgres 18 (W `.github/workflows/tests.yml` L1175-L1259).
- For ADR-0007's compose file this would add a second durable-job engine next to `hatchet-lite`, in the same Postgres [INFERENCE]. The hosted (Vercel World) and self-hosted (Postgres World) runtimes would also differ in auth, encryption and limits.

### 8. Data: where it lives, for how long

**What is stored.**
- "The workflow's input, return value, and error. Each step's input, return value, and error. Hook metadata and the payloads that hooks and webhooks receive … Stream contents" are encrypted run payloads.
- "IDs, workflow and step names, statuses, timestamps … attributes … and hook tokens" are unencrypted run metadata (V `docs/workflows/retention.md` L44-L57).
- Each run has its own AES-256-GCM key. Decrypting follows the project's environment-variable permissions (WD `how-it-works/encryption` L43-L67).

**Region.**
- "A run's payloads, run records, and streams stay in the run's region." Exceptions: hook records sit in `iad1` by default, and metadata goes to observability systems that "aren't pinned to a region". Queue messages expire within 7 days (V `docs/workflows/retention.md` L116-L128).
- Ours: `iad1`.

**How long.**

| Plan | Readable after the run ends | Deleted no later than |
|---|---|---|
| Hobby | 1 day | 66 days |
| Pro | 7 days | 96 days |

- Running and suspended runs keep everything with no time limit.
- Metadata is kept for at least 1 day (Hobby) or 2 days (Pro), and up to 1 year.
- `experimental_retention: 0` ends readability when the run ends, but copies are kept "for up to 36 days".
- Finished runs can't be deleted early (V `docs/workflows/retention.md` L61-L162).

**Would chat messages and tool results be stored there? Yes.**
- In the single-turn `WorkflowAgent` shape, the run input is the full `UIMessage[]` history, sent every turn (WD `ai/chat-session-modeling` L20-L69).
- Model-step outputs hold Kyla's text and tool calls. Tool-step inputs and outputs hold deal data. The stream holds every token.
- With a per-workspace provider instance, the API key header would be in model-step inputs too (§4.3 [INFERENCE]).
- In the TanStack-in-a-step layout, the step input can be IDs only, but every AG-UI chunk is still stored in the stream (P: `.workflow-data/streams` on the Local World).
- On the Postgres World, all of this sits unencrypted in our own database (WD `worlds/postgres` L253-L255).

**Re-check of `job-runners-and-cold-email.md` row 70.**
- These cells still match the sources: "No limit" for sleep and cron, "up to 3 times", run "No limit" with each step held to the Vercel cap, the TanStack Start guide, Apache-2.0, and the Postgres World as the self-host path.
- Two corrections:
  - "up to 3 times" means 3 *retries*, 4 attempts in total.
  - The Postgres World should carry its "reference implementation" warning.
- The "per-key concurrency: none found" cell can now say: one active run per hook token via `start({ experimental_hook })`, added in 5.4.0 and experimental.

---

### Unverified

- **Time to first token for a chat on a real Vercel deploy.** No published chat-specific number. The plan for measuring it is in §6. Tried: WD `/docs/performance`, the W issue search for "latency" and "time to first".
- **Vite 8 + TanStack Start 1.169.4 production build with `workflow()`.** The vendor tests Vite 7.3. P used standalone Nitro dev. Tried: W `workbench/tanstack-start/package.json`, `scripts/create-test-matrix.mjs`, the issue search "vite 8".
- **Interaction with our `varlockVitePlugin` and `ssr.noExternal: true`** (R `apps/web/vite.config.ts` L15-L19). Not tested.
- **A TanStack AI approval resume through a hook and a second `chat()` step, and a TanStack SSE reconnect wired to `getReadable({ startIndex })`.** Designed in §4.2, not built.
- **An MCP server equivalent for AI SDK tools.** Not found in AS or W. Not searched further.
- **Whether `WorkflowAgent` really writes the `x-api-key` header into model-step inputs on the Vercel World.** This is inferred from provider-utils and the Anthropic source plus the #3026 comment. Not observed in a run.
- **AI SDK test doubles that would replace `fakeText()`.** Not checked.
- **Hobby-plan specifics beyond retention and the 300 s step cap.** Pricing was out of scope.
- **graphile-worker's minimum Postgres version.** Not checked. The World docs say "Any PostgreSQL database works". Tried: WD `/worlds/postgres`, W `packages/world-postgres/HOW_IT_WORKS.md`.

---

## Part 2. TanStack AI's own durability and resumability

Scope: what TanStack AI already gives us for resumable chat, and what it costs to use it inside the current design (#8, Postgres, Zero). Vercel Workflow internals and prices are in Parts 1 and 3. In §5, options A, B and C are the summary's "Plan (#8)", "+ stored threads" and "+ resumable streams".

Sources (fetched 2026-11-05, GET only):
- **A**: `TanStack/ai` at `main` commit `644a780` (2026-11-05 13:55 +0100), `https://github.com/TanStack/ai/blob/644a780/<path>`. Docs live in `A:docs/<page>.md`, canonical URL `https://tanstack.com/ai/latest/docs/<page>`. Same commit as `tanstack-ai-and-hatchet.md`.
- **A-issues**: GitHub issues, PRs and discussions of `TanStack/ai`, searched with `gh search issues` and the GraphQL discussion search.
- **N**: npm registry. `@tanstack/ai` 1.2.0, `@tanstack/ai-client` 1.1.0, `@tanstack/ai-react` 1.0.2, `@tanstack/ai-persistence` 1.0.1, `@tanstack/ai-durable-stream` 1.0.0, `@upstash/agentkit-tanstack-ai` 0.2.0, `@durable-streams/tanstack-ai-transport` 0.0.10. `@tanstack/ai-orchestration` and `@tanstack/workflow` return 404.
- **V**: Vercel docs, `https://vercel.com/docs/<page>.md`.
- **P**: probe `/tmp/tsd/probe/probe.mjs`, outside the repo, against the published tarballs above (Node 26.13.0). Output is quoted in §6.
- **R**: this repo.

Every API below was also found in the published 1.2.0 / 1.1.0 / 1.0.1 / 1.0.0 `dist/esm` files: `memoryStream` and `resumeServerSentEventsResponse` in `ai/dist/esm/index.d.ts`; `DEFAULT_DURABILITY_BATCH = 32` and `DEFAULT_DURABILITY_BATCH_WAIT_MS = 50` in `ai/dist/esm/stream-to-response.js:313-322`; `joinRun`, `cancelUrl`, `budgetMs` in `ai-client/dist/esm/connection-adapters.js`; `withPersistence`, `reconstructChat`, `defineMessageStore`, `memoryPersistence` in `ai-persistence/dist/esm/index.d.ts`; `durableStream` in `ai-durable-stream/dist/esm/index.d.ts`; `persistence?:` on the client options in `ai-client/dist/esm/types.d.ts`.

| # | Question | Short answer |
|---|---|---|
| 1 | What TanStack AI offers | Two separate layers. **Delivery durability**: pass `durability: { adapter, batch, batchWaitMs }` to `toServerSentEventsResponse` and add a `GET` that calls `resumeServerSentEventsResponse({ adapter })`. The client reconnects by itself with `Last-Event-ID`, and `connection.joinRun(runId)` attaches from the start. It stores **every chunk of one run** in an ordered log. Adapters that ship: `memoryStream` (core, dev only), `durableStream` (`@tanstack/ai-durable-stream`, needs an external Durable Streams server), `upstashStream` (third party, Upstash Redis). **No Postgres adapter.** A custom adapter implements five methods: `resumeFrom`, `append`, `read`, `close`, `snapshot`. **Persistence** (`@tanstack/ai-persistence`) is the second layer: threads, runs, interrupts. `resume` / `parentRunId` belong to interrupts (approvals, client tools), not to stream resume. |
| 2 | Failure behaviour | Reload, network drop and a second tab all work on one live process: the run keeps going after the response is cancelled, and a rejoin gets the full reply (verified in P). A crash, a timeout or a redeploy **kills the producer**. The log stays open with no terminal. A reader then waits until a reaper you build closes it. Generation continues after disconnect **only if** you don't wire `request.signal` to the run's `abortController`. On Vercel, cancellation is opt-in per path (`supportsCancellation`), `waitUntil` extends the invocation to the given promise, and everything is capped by `maxDuration` (300 s on Hobby, up to 800 s on Pro). |
| 3 | Integrations with durable runtimes | **None shipped.** No package, doc or merged code for Vercel Workflow, Inngest, Trigger.dev, Temporal or Hatchet. There is one open RFC PR, #979 "Add Workflow-backed AI orchestration", built on **TanStack Workflow** (not Vercel's), still open, and its package is not on npm. The docs' comparison page lists "Workflow SDK on Vercel" as the Vercel AI SDK's answer for durable agent runs. TanStack's answer is detach, journal, takeover and reaper for **sandboxed** runs only. |
| 4 | Server-side thread storage | `@tanstack/ai-persistence`: `withPersistence(persistence)` middleware plus `reconstructChat` in the `GET`, and `useChat({ persistence: true })`. Four stores (messages, runs, interrupts, metadata). It writes at run start, at interrupt boundaries and at finish (transcript first, then the run marked `completed`). Optional throttled partial snapshots. Memory store only. Postgres is a recipe (Drizzle, Prisma, raw `pg`), not a package. A conformance testkit ships. |
| 5 | Smallest resumable path | `[INFERENCE]` A Postgres `StreamDurability` adapter over one `chat_run_chunk` table, plus a `GET` on the chat route, plus `waitUntil` around the run. Cost: about one insert per 50 ms of streaming (P: 13 appends for 155 chunks in about 0.5 s). Live tailing from another process needs `LISTEN/NOTIFY` or polling. Crash recovery needs a reaper. It is cheaper to skip delivery durability and get "reload shows the finished answer" from Zero plus stored threads in MVP 4. Details in §5. |

### 1. What TanStack AI 1.2 offers

#### 1.1 Two layers, kept apart on purpose

- **Delivery durability** resumes one live stream. "The log is kept per **run** … not a whole conversation" (`A:docs/resumable-streams/overview.md#L89`).
- **Persistence** keeps the conversation. "This is the delivery layer… To keep the conversation after a reload or on another device, you need persistence, which is a separate layer" (`#L91`).
- The log is not a source of truth: "It answers 'what did this run stream?', not 'what did this user say?'" (`A:docs/resumable-streams/advanced.md#L430-L432`).

#### 1.2 Server API

- `toServerSentEventsResponse(stream, { abortController?, durability?: { adapter, batch?, batchWaitMs? }, debug? })` (`A:packages/ai/src/stream-to-response.ts#L1059-L1086`). The same option exists on `toHttpResponse` (NDJSON) and `toJsonResponse` (`A:docs/resumable-streams/overview.md#L148-L157`).
- The resume `GET` is `resumeServerSentEventsResponse({ adapter })`. "No model call happens here" (`overview.md#L48-L51`). It returns 400 if the request has no resume offset (`advanced.md#L122`).
- **Batching.** `batch` defaults to 32 chunks and `batchWaitMs` to 50 ms. "Chunks reach the client only after their append" (`stream-to-response.ts#L1064-L1073`, `#L508-L519`). `batchWaitMs: 0` appends every chunk alone (`advanced.md#L111-L118`).
- **Fresh vs resume.** If `adapter.resumeFrom() === null`, the run "drains into the durable log under its OWN producer controller, decoupled from the HTTP response: a response cancel (page reload) detaches and keeps draining in the background". "The producer is aborted only by a caller-supplied `abortController`" (`stream-to-response.ts#L1100-L1112`).
- **Guarding side effects.** A reconnect re-sends the same `POST`. Check `durability.resumeFrom() === null` before one-time work such as saving the user message or counting usage (`overview.md#L93-L130`). `[INFERENCE]` Our `onUsage` middleware is not at risk, because a resume never calls `chat()` again. But anything we do in the handler before `chat()` is.
- **Stop.** `cancelUrl` on the client makes `stop()` send `POST cancelUrl { runId, threadId }`. The documented server side keeps a `Map<runId, AbortController>` in **process memory** (`advanced.md#L166-L260`). "The cancel request must reach the process that drives the run" (`#L260`).

#### 1.3 Client API

- `useChat({ connection: fetchServerSentEvents(url) })` reconnects by itself. No client wiring is needed (`overview.md#L56-L81`).
- `connection.joinRun(runId)` sends `GET ?runId=…&offset=-1`. It is on all four HTTP connections (`advanced.md#L120-L135`).
- `reconnect: { maxAttempts: 5, initialDelayMs: 250, maxDelayMs: 5000 }` by default. The client gives up after about 8 s. `budgetMs` (for example 120 000) rides out a restart or a rolling deploy (`advanced.md#L289-L319`).
- It retries 408, 429, 502, 503 and 504, and honours `Retry-After` (`#L303`).

#### 1.4 `resume` and `parentRunId`

These are **not** stream resume. `chatParamsFromRequest` returns `parentRunId` and `resume`, and they are forwarded for client tools and approvals (`tanstack-ai-and-hatchet.md` §1, lines 33, 58-59). Persistence holds interrupts until "a success boundary" (`A:docs/persistence/chat-persistence-advanced.md#L197-L206`). Stream resume uses the adapter offset (`Last-Event-ID` or `?offset=`) and the run id (`X-Run-Id` header or `?runId=`) (`A:docs/resumable-streams/custom-adapter.md#L55-L69`).

#### 1.5 The adapter contract

`StreamDurability<TOffset>` (`A:packages/ai/src/stream-durability.ts#L10-L55`):

| Method | Job |
|---|---|
| `resumeFrom()` | The resume offset of this request, or `null` for a fresh run |
| `append(chunks)` | Store a batch before delivery. Return one offset per chunk, in order |
| `read(offset, signal)` | Replay strictly after `offset`, then **tail** until `close()` |
| `close()` | Mark the run complete and wake readers. Awaited on every producer exit |
| `snapshot()` | Everything stored now, without waiting. `[]` for an unknown run |

Rules (`A:docs/resumable-streams/advanced.md#L335-L344`, `custom-adapter.md#L72-L103`):
- Offsets belong to the adapter. Core rejects a missing, extra or empty offset, or one containing whitespace.
- `'-1'` means from the start and `'now'` means from the tail.
- `read` may end **only** after `close()`: "Do NOT end the response here while the producer is alive."
- Never invent a run id.
- `upsert` is optional (`UpsertableStreamDurability`). `memoryStream` has it and `durableStream` does not (`advanced.md#L371-L376`).

The overview says "four-method" (`overview.md#L144`). The custom-adapter page and the source say five. Trust the source.

#### 1.6 Adapters that ship

| Adapter | Package | Store | Fit for us |
|---|---|---|---|
| `memoryStream(request \| { runId })` | `@tanstack/ai` | Process memory. Completed runs are evicted after 5 min, with at most 1024 runs (`advanced.md#L262-L276`) | Dev only: "A reconnect that reaches a different worker finds nothing" |
| `durableStream(request, { server, streamPrefix, headers, fetch, reconnect, operationTimeoutMs, producerEpoch })` | `@tanstack/ai-durable-stream` 1.0.0 | An external Durable Streams HTTP server (durablestreams.com), with a Cloudflare Workers + Durable Objects backend (`advanced.md#L93-L109`, `#L378-L415`) | A new service and account. Breaks ADR-0007's "no outside account" for self-hosting |
| `upstashStream(request)` | `@upstash/agentkit-tanstack-ai` 0.2.0 (third party) | Upstash Redis Streams (`A:docs/community-adapters/upstash.md#L104-L130`) | A new account |
| — | — | Postgres | **Not shipped.** Build it with the custom adapter |

`@durable-streams/tanstack-ai-transport` 0.0.10 is also on npm ("TanStack AI adapters for Durable Streams", N). It is pre-1.0 and not covered by A.

### 2. Behaviour per failure, with durability on

| Failure | What happens | Source |
|---|---|---|
| Tab reload mid-answer | The response is cancelled and the producer keeps draining into the log. With `persistence: true` the mount `GET` returns `activeRun`, and the client rejoins with `offset=-1`. Without persistence, the client must know the run id to call `joinRun` | `stream-to-response.ts#L1100-L1112`, `A:docs/persistence/internals.md#L86-L124`, P |
| Network drop, page open | Automatic reconnect from the last offset, with backoff. Gives up after about 8 s unless `budgetMs` is set | `advanced.md#L278-L319` |
| Second tab | `joinRun(runId)` replays from the start and tails live. With persistence, the mount `GET` finds the active run by `threadId` | `advanced.md#L120-L135`, `internals.md#L44`, P |
| Server function crashes mid-turn | Producer gone. The log has no terminal. Readers wait until something terminalizes it: "A production backend adds a lease and a reaper… This belongs to the durability service or the deployment" | `advanced.md#L417-L426` |
| Function timeout (`maxDuration`) | Vercel terminates the invocation and `waitUntil` promises with it. Same as a crash for the log | `V:functions/functions-api-reference/vercel-functions-package#waituntil`, `V:functions/limitations#max-duration` |
| Redeploy mid-turn | Not documented by Vercel (see Unverified). With a shared log, the `GET` can land on the new deployment and still read the log. The producer's fate is unknown | `[INFERENCE]` |
| Stop button | Only with `cancelUrl` plus an in-memory `Map`. It must hit the same instance | `advanced.md#L166-L260` |
| WebSocket transport | A dropped socket **aborts** `chat()`, and the replay ends at the drop | `advanced.md#L333` |

Takeover of a dead producer exists only for **sandboxed** runs (`sandboxRunDriver`). It does not exist for a plain `chat()` call (`advanced.md#L428`, `overview.md#L192-L196`).

#### Does generation continue after the client leaves?

- **In TanStack:** yes for a fresh durable run, unless we pass an `abortController` tied to `request.signal`. P shows both cases: detached, the rejoin gets 599/599 chars and `RUN_FINISHED`. Aborted, it gets 56 chars and `RUN_ERROR`.
- **On Vercel:**
  - "Cancellation is opt-in." With `"supportsCancellation": true`, "the signal fires and the function is terminated", and "the execution context can be reclaimed at any time after cancellation". Work that must finish goes in `waitUntil` (`V:functions/functions-api-reference#cancel-requests`).
  - `waitUntil(promise)` "extends the lifetime of the request handler for the lifetime of the given Promise". It has "the same timeout as the function itself" (`V:functions/functions-api-reference/vercel-functions-package#waituntil`).
  - `getDeadline()`-style invocation deadline "includes request processing and asynchronous `waitUntil` tasks" (same page, line 179).
  - Fluid compute lists "background processing… using `waitUntil`" (`V:fluid-compute`).
  - Max duration: Hobby 300 s (default and max); Pro 300 s default, 800 s max, 1800 s beta. Past it you get a 504 `FUNCTION_INVOCATION_TIMEOUT` (`V:functions/limitations#max-duration`).
  - Billing: active CPU only while code runs, provisioned memory "until the last in-flight request finishes" (`V:functions/usage-and-pricing`).
- `[INFERENCE]` TanStack exposes no promise for the background drain on the chat path. `waitUntil` only appears on the sandbox driver (`stream-to-response.ts#L1191-L1192`, `#L1329-L1330`). To keep a Vercel invocation alive after a reload, wrap our own promise: resolve it from a middleware's `onFinish` / `onError` / `onAbort` and pass it to `waitUntil`. Without cancellation enabled, the function may also simply keep running, but Vercel does not document that (Unverified).
- `[INFERENCE]` Turn length is open: `maxIterations(5)` is TanStack AI's default, set for the POC in #8, not a product limit. A turn with many tools and long generations can pass Hobby's 300 s, and then the producer dies as described above.

### 3. Integrations with durable runtimes

- **Code and docs at A:** no package, example or doc mentions Inngest, Trigger.dev, Temporal, Hatchet or Vercel Workflow (searched `docs/` and `packages/`). The only hit is the comparison table row "Durable agent runs | Workflow SDK on Vercel | Detach, journal, takeover, and reaper on any sandbox provider" (`A:docs/comparison/vercel-ai-sdk.md#L186`).
- **A-issues:**
  - PR #979 "Add Workflow-backed AI orchestration", **open** since 2026-07-21. It is an RFC plus the experimental `@tanstack/ai-orchestration`, where "TanStack Workflow owns durable execution". It depends on `TanStack/workflow#15`.
  - It supersedes #542, a generator-based orchestration package that was closed on 2026-07-22.
  - Neither package is on npm (N: 404 for `@tanstack/ai-orchestration` and `@tanstack/workflow`).
  - Searches for "vercel workflow", "inngest", "hatchet" and "use workflow" found nothing relevant. "trigger.dev" and "temporal" only hit unrelated items.
- **Discussion #1922** (2026-10-27, no replies): "Delivery durability for runs that aren't served over HTTP or WebSocket". `durableStreamSource` "isn't exported". The author runs `chat()` in a Convex action that writes chunks to a table, and clients follow it reactively, so "we ended up writing our own copy of `durableStreamSource`". `[INFERENCE]` This is the same shape as a Zero-synced chunk table or a Hatchet-hosted chat, and today it means copying core code.
- **npm:** searches for `tanstack-ai` with workflow, inngest, trigger, temporal and durable found only `@tanstack/ai-durable-stream`, `@durable-streams/tanstack-ai-transport` and unrelated Inngest/Mastra packages (N).

### 4. Server-side thread storage (MVP 4)

- **Package:** `@tanstack/ai-persistence` 1.0.1. Use `withPersistence(persistence)` as `chat()` middleware, `reconstructChat(persistence, request, { authorize })` in the `GET`, and `useChat({ threadId, persistence: true })` (`A:docs/persistence/overview.md#L50-L128`).
- **Stores:** messages, runs, interrupts, metadata. The SQLite walk-through has four tables (`A:docs/persistence/build-your-own-chat-adapter.md#L21-L72`).
  - `saveThread` "always gets the complete, merged history. It replaces the row" (`#L74-L116`).
  - The runnable example is `A:examples/ts-react-chat/src/lib/sqlite-persistence.ts`.
- **Postgres:** recipes only, through Agent Skills for Drizzle, Prisma, D1 and raw `pg`. They are shipped as Markdown in `node_modules/@tanstack/ai-persistence/skills/`.
  - Existing tables can be mapped with your own column names, `jsonb` and `timestamptz` (`A:docs/persistence/build-your-own-adapter.md#L196-L218`).
  - `composePersistence` overrides only `messages` and `runs` (`#L220-L236`).
  - The conformance suite is at `@tanstack/ai-persistence/testkit` (package.json exports).
- **When it writes** (`A:docs/persistence/chat-persistence-advanced.md#L129-L154`):
  - `onStart`: the pending turn, best effort.
  - Interrupt boundary: a snapshot plus the status `interrupted`.
  - `onFinish`: the transcript, then status `completed` and usage.
  - Optional `snapshotStreaming` writes partial text every `snapshotIntervalMs` (1000 ms by default).
  - On errors and aborts the run is marked `failed` or `aborted` (`#L197-L206`).
- **Hooks:** middleware `onFinish`, `onError` and `onAbort` all fire and terminalize the run record (`A:docs/persistence/internals.md#L147-L156`, `#L230`).
- **Merge rule:** "On the same id, the incoming message wins. New ids are appended." In server-authoritative mode with `history: { pageSize }`, "the client posts only the new turn" (`internals.md#L72-L84`). `[INFERENCE]` That is close to MVP 4's rule "accept only the newest user message from the client", but not the same: an incoming message with a stored id can still overwrite. To enforce our rule, strip everything except the last user message before `chat()`.
- **Isolation is ours:** the stores take a bare `threadId`. Derive the scope from the session and authorize before `loadThread` and `reconstructChat` (`internals.md#L62-L70`). `[INFERENCE]` Key threads by workspace.

### 5. Smallest resumable path in the current design `[INFERENCE]` throughout

Option A. **No delivery durability in the POC** (current plan):
- A reload loses the in-flight answer. The tab's thread is gone anyway in the POC.
- Tool writes have already committed in their own transactions. Zero shows the records in every tab.
- Cost: zero writes. Plan exit test 4 is untouched.

Option B. **Persistence only (MVP 4):**
- `withPersistence` with Postgres `messages` and `runs` stores. That is 2 transcript writes plus about 2–3 run-row writes per turn.
- A reload after the turn ends shows the full answer. A reload mid-turn shows the question, and the answer appears when `onFinish` lands, if we add Zero sync or a re-fetch on the thread rows.
- Generation must survive the disconnect: don't abort on `request.signal`, and wrap the run in `waitUntil`.
- No chunk log and no added first-token latency.

Option C. **Full resumable delivery with our own Postgres adapter:**
- One table, for example `chat_run_chunk(run_id, seq, chunk jsonb)`, plus a `closed_at` on the run row.
- `append` makes one multi-row `INSERT` per batch and returns `seq` values as offsets. `snapshot` is one `SELECT`.
- `read` needs `waitForChange`: `LISTEN/NOTIFY` (a long-lived connection inside a function, unverified on PlanetScale Postgres) or polling, for example every 100–250 ms.
- Write count: P shows 13 appends for a 155-chunk reply streamed in about 0.5 s at the 50 ms default. That is about **20 inserts per second of streaming, plus `close()`**. A 3 s answer means about 60 inserts. With `batchWaitMs: 0` it is one insert per chunk (P: 155).
- First-token cost: up to 50 ms of batching plus one Postgres round trip in `iad1` → us-east-1 before every visible batch.
- We would need:
  - a reaper (cron or a Hatchet scheduled task) that closes logs whose run has had no append for N seconds, because a crashed producer never calls `close()` (`advanced.md#L417-L426`);
  - a retention delete;
  - the `resumeFrom()` guard around side effects.
- Self-hosting works with no outside account.

Option C′. **Zero as the tail.** Write chunks to a Zero-synced table and let tabs subscribe, as Convex is used in #1922.
- This drops the `GET` and the long-poll, but needs our own copy of `durableStreamSource` because it is not exported (#1922).
- Zero replication lag adds to every token batch. It only has to meet "other tabs within 1 s", not the 2 s first word, since the sender still reads the SSE.

**Trade-off summary:**
- B gives "reload doesn't lose the answer" for about 5 writes a turn.
- C adds live mid-answer resume for about 20 writes per second of streaming, a polling or LISTEN reader, a reaper, and 50 ms more latency.
- Neither survives a crash mid-turn: the turn is lost and the reaper only ends it cleanly.
- Surviving that needs a re-runnable producer, which TanStack only has for sandboxed runs, or a durable runtime.

### 6. Probe P

`/tmp/tsd/probe/probe.mjs`:
1. `fakeText({ tokensPerSecond: 300 })` streams a 599-char reply.
2. `toServerSentEventsResponse(..., { durability: { adapter: counted(memoryStream(post)) } })` serves it.
3. A second "tab" joins from `offset=-1` at once.
4. The first reader cancels the body after about 400 bytes (a reload).
5. After 2.5 s a third reader rejoins from `-1`.

Output:

```
{"name":"detach","firstTabChars":0,"rejoinChars":599,"rejoinComplete":true,"rejoinTypes":["RUN_STARTED","RUN_FINISHED"],"tab2Complete":true,"appends":13,"chunks":155,"ms":2564}
{"name":"abort","firstTabChars":0,"rejoinChars":56,"rejoinComplete":false,"rejoinTypes":["RUN_STARTED","RUN_ERROR"],"tab2Complete":false,"appends":4,"chunks":18,"ms":2555}
{"name":"nowait","firstTabChars":0,"rejoinChars":599,"rejoinComplete":true,"rejoinTypes":["RUN_STARTED","RUN_FINISHED"],"tab2Complete":true,"appends":155,"chunks":155,"ms":2508}
```

- `detach`: the run finished after the body was cancelled, and both the live join and the later rejoin got the full text.
- `abort`: calling the run's `abortController` on disconnect, as mirroring `request.signal` would, ends the run with `RUN_ERROR`.
- `nowait`: with `batchWaitMs: 0`, every chunk is its own append.
- `firstTabChars` is 0 only because the first 400 bytes were run and message start events.
- This runs in one process and does not show Vercel behaviour.

### Unverified

- **Whether a Vercel Node function keeps running after the client disconnects when `supportsCancellation` is off**, and whether a cancelled-body stream with no `waitUntil` is frozen. The docs only describe the opt-in case. Tried `https://vercel.com/docs/functions/functions-api-reference.md` (#cancel-requests), `.../functions/runtimes/node-js.md` (Cancelled Requests), `.../functions/streaming-functions.md` and `.../fluid-compute.md`.
- **What happens to in-flight invocations of the old deployment on redeploy.** Not found in `https://vercel.com/docs/fluid-compute.md`, `.../deployments/skew-protection.md` or `.../functions/limitations.md`.
- **Whether `LISTEN/NOTIFY` works through PlanetScale Postgres** connections from Vercel. Not checked: out of scope for this pass.
- **Real Haiku streaming speed**, so the inserts per turn for Option C are a range from P, not a measurement.
- **The `@durable-streams/tanstack-ai-transport` 0.0.10 API** (N only, not read).
- **The self-hosting story for a Durable Streams server** (`https://durablestreams.com`, not fetched).
- **Agent Skills recipe contents** in `@tanstack/ai-persistence/skills/` (exists per `A:docs/persistence/build-your-own-adapter.md#L196-L204`; not read).

---

## Part 3. Prices: Kyla's chat in a plain Vercel function (A) vs on Vercel Workflow (B)

Fetched 2026-11-05. Vercel docs were fetched as Markdown (`Accept: text/markdown`).

Sources:
- **VP** `https://vercel.com/pricing` (Workflows table, FAQ).
- **V-wf** `https://vercel.com/docs/workflows/pricing` (page `last_updated: 2026-09-16`).
- **V-fn** `https://vercel.com/docs/functions/usage-and-pricing` (`last_updated: 2026-06-16`).
- **V-iad1** `https://vercel.com/docs/pricing/regional-pricing/iad1`.
- **V-q** `https://vercel.com/docs/queues/pricing`.
- **V-ret** `https://vercel.com/docs/workflows/retention`.
- **V-pro** `https://vercel.com/docs/plans/pro-plan`; **V-hobby** `https://vercel.com/docs/plans/hobby`; **V-fair** `https://vercel.com/docs/limits/fair-use-guidelines`; **V-fluid** `https://vercel.com/docs/fluid-compute`.
- **WD-es** `https://workflow-sdk.dev/docs/how-it-works/event-sourcing.md`; **WD-da** `https://workflow-sdk.dev/docs/api-reference/workflow-ai/durable-agent.md`.
- **W** `github.com/vercel/workflow` @ `54f7fd49bca10252db7691c5c73e74bc9a9f8ebf`.
- **N** npm `workflow` latest = `5.4.0`.
- **R** this repo. **P** my arithmetic below.

Hatchet is out of scope. Background work stays on Hatchet in both options, so its cost is the same in A and B. A is the summary's "Plan (#8)" and B is its "`WorkflowAgent`" option. This part counts steps from the source of `DurableAgent`. Its successor, `WorkflowAgent`, maps calls to steps the same way (Part 1 §3).

### Answers

| Question | Short answer |
| --- | --- |
| 1. Workflow billing units | Three units: Workflow Events ($0.02 per 1K = $20 per 1M), Data Written ($0.50/GB) and Data Retained ($0.50/GB-month). Hobby includes 50K events and 1 GB written. Retained data is not available on Hobby. Row 70 is **correct** but incomplete: it leaves out data written, data retained, and the function and Queues charges on top. (V-wf "Workflow Pricing"; VP "Vercel Workflows") |
| 2. Compute | Steps run as normal Functions, "charged at the existing compute rates". Queues are billed on top at standard rates. Sleeping costs no compute. Each wait still writes events. (V-wf; WD-es "wait_created") |
| 3. Fluid prices (iad1) | $0.128 per Active CPU hour, $0.0106 per GB-hour of memory and $0.60 per 1M invocations. Hobby includes 4 CPU-h, 360 GB-h and 1M invocations. Pro costs $20/mo and includes $20 of usage credit. Memory is billed over wall time, including the time spent waiting on the model. Concurrent requests share an instance. (V-fn; V-iad1; V-pro) |
| 4. Hobby until MVP launch | openlangen stays on Hobby until MVP launch. Hobby "cannot purchase additional usage", and functions stop at 300 s. (VP FAQ; Part 1 §1) |
| 5. Turn → units | One run gives 3 events. Each model call is one step (`doStreamStep` is `'use step'`), and each step gives 3 events. A tool is a step only if its `execute` is marked `'use step'`. `closeStream` adds one more step. (W; WD-da; V-wf "Events") |
| 6. Cost per 1,000 turns | A ≈ **$0.04**. B ≈ **$0.45**. Events are about 75% of B. |
| 7. Monthly | MVP (9K turns) on Hobby: A fits inside the allowances, and B runs out of events at about 2,900 turns a month. Beta (90K) on Pro: A $3.4, B $41. 10× Beta (900K): A $34, B $410. |

### 1. Vercel Workflow pricing

- Workflows bill three resources: **Workflow Events** ("every state transition in a workflow run is persisted as an event"), **Workflow Data Written** ("including stream data") and **Workflow Data Retained** (V-wf "Workflow Pricing and Limits").

| Resource | Hobby included | On-demand (Pro) | Source |
| --- | --- | --- | --- |
| Workflow Events | 50,000 / month | $0.02 per 1K ($20 per 1M) | V-wf table; VP "Vercel Workflows" |
| Workflow Data Written | 1 GB | $0.50 per GB | same |
| Workflow Data Retained | not available | $0.50 per GB-month | same |

- Pro has no included Workflow allowance. Usage is "billed on demand" and the $20 monthly credit can pay for it (V-wf; V-pro "Monthly credit": the credit "applies to all managed infrastructure billable resources from the first unit").
- Hobby "cannot purchase additional usage". You are "limited to the usage caps" (VP FAQ).
- Retention decides how much data is retained. Run payloads are kept 1 day after the run on Hobby and 7 days on Pro. Vercel keeps them "for up to" 66 or 96 days (V-ret table). Retained GB-months = data written × retention period (V-wf "for example, writing 1 GB and … 1 month … 1 GB-month").
- Limits that matter for chat: 25,000 events per run and 10,000 steps per run on the Node runtime. Run creations are capped at 1,000 per second. API requests are capped at 50K a minute on Hobby and 500K a minute on Pro. Requests over the cap are retried with backoff, not failed (V-wf "Workflow run limits", "Rate limits").
- **Row 70 of `docs/research/job-runners-and-cold-email.md`:** "50,000 events/mo included, then $0.02 per 1K events" is **confirmed**. Two corrections:
  - the 50K is a Hobby allowance only, and Pro pays from the first event;
  - Data Written, Data Retained, Function compute and Queues are billed as well.

### 2. How Workflow compute is billed

- "Functions invoked by Workflows continue to be charged at the existing compute rates" (V-wf, after the table). So Active CPU, provisioned memory and invocations are all billed as in §3.
- "Workflow uses Vercel Queues to orchestrate workflow runs. Vercel bills Queues usage at standard rates" (V-wf).
- Queues pricing:
  - Queues bill per API operation: send, receive, delete, visibility change and notify (V-q "Pricing").
  - Messages are metered in 4 KiB chunks. Sends with an idempotency key count 2×.
  - The iad1 price is $0.60 per 1M operations (V-iad1). Hobby includes the first 1M operations (V-q table).
- Sleeping:
  - No function is running, so it costs no CPU or memory. V-fn says "after all requests complete, the instance is paused, and no CPU or memory charges apply".
  - Each sleep still writes `wait_created` and `wait_completed` events (WD-es "Wait").
  - Data written during a wait is retained for the run's retention period.
- Each step is a separate delivery. When it finishes, "recording the step's result, resuming the workflow, and starting the next step" follow (WD llms.txt "step overhead" benchmark text). [INFERENCE] So each step costs at least one extra flow invocation to replay and resume the run.

### 3. Vercel Functions on Fluid compute

| Resource | Hobby | Pro (iad1) | Source |
| --- | --- | --- | --- |
| Active CPU | 4 h included | $0.128 / h | V-fn table; V-iad1 |
| Provisioned memory | 360 GB-h included | $0.0106 / GB-h | same |
| Invocations | 1M included | $0.60 / 1M | V-fn "Invocations" |
| Base price | $0 | $20/mo per deploying seat. Includes 1 seat and $20 usage credit | V-pro "Pricing"; VP |

- Active CPU pauses "when your code is waiting for external services" such as "AI model calls" (V-fn "Active CPU").
- Provisioned memory is "billed for the entire instance lifetime" and "continues billing … even during I/O operations … until the last in-flight request completes" (V-fn "Provisioned Memory"). So a turn that streams for 8 s while it waits on the model is billed for 8 s × 1 GB.
- Concurrency lowers this cost. "Each instance can handle multiple requests". A 1 GB instance alive for an hour is billed 1 GB-h "regardless of how many requests it processed" (V-fn). With optimized concurrency, Fluid "prioritize[s] existing idle resources before allocating new ones" (V-fluid "Optimized concurrency").
- [INFERENCE] The memory figures below assume one turn per instance. They are an upper bound. Overlapping turns on one instance divide the cost by the overlap.

### 4. Vercel Hobby until MVP launch

- openlangen stays on Hobby until MVP launch (Alvaro, 2026-11-05). `docs/plan.md:208` moves to Pro at Beta.
- Hobby "cannot purchase additional usage". You are "limited to the usage caps" (VP FAQ).
- The allowances that matter here are 4 Active CPU hours, 360 GB-hours of memory and 1M invocations (§3), plus 50,000 Workflow events and 1 GB written (§1).
- Functions stop at 300 s on Hobby, and so do Workflow steps (Part 1 §1).

### 5. How one chat turn maps to Workflow units

- Run: `run_created`, `run_started` and `run_completed` = 3 events (WD-es "Run", event table).
- Step: "a normal step function execution produces three events: `step_created`, `step_started`, and `step_completed`". A retry adds `step_retrying` (V-wf "Events").
- DurableAgent model call: `doStreamStep` is marked `'use step'` (W `packages/ai/src/agent/do-stream-step.ts:172-179`). So every model call is one step.
- DurableAgent tools: "Tools can be implemented as workflow steps (using `"use step"` …) or as regular workflow-level logic" (WD-da "Notes"). Our write tools need their own Postgres transaction and Node access, so [INFERENCE] they would be steps.
- End of stream: `closeStream` is `'use step'` (W `packages/ai/src/agent/durable-agent.ts:1514-1519`). It calls `writeFinishChunk`, which is also `'use step'` (line 1503). [INFERENCE] I count this as 1 step and treat any nested step as possibly 2. If no finish chunk is sent, it is 1.
- Stream chunks sent to the client through `getWritable()` count as Data Written (V-wf "including stream data").
- Formula, using the assumptions below:
  - events per turn = 3 + 3 × (model calls + tool calls + 1) = 3 + 3 × (2 + 1.5 + 1) = **16.5**;
  - round up to **17** to allow for occasional retries. [INFERENCE]

### 6. Unit cost per 1,000 chat turns

Assumptions (change them freely):

| Key | Value | Kind |
| --- | --- | --- |
| m | 2 model calls per turn | given |
| t | 1.5 tool calls per turn | given |
| w | 8 s streaming wall time per turn | given |
| c | 150 ms CPU per model call, 50 ms per tool call → 0.375 s per turn | given |
| g | 1 GB memory | given |
| r | iad1 prices: $0.128/CPU-h, $0.0106/GB-h, $0.60/1M invocations, $0.60/1M queue operations | V-iad1; V-fn |
| e | 17 events per turn | §5 |
| oB | +20 ms CPU per workflow resume, 5.5 resumes per turn → +0.11 s | [INFERENCE] |
| iB | 12 invocations per turn: start + 4.5 steps + 5.5 resumes + 1 stream-reader GET | [INFERENCE] |
| wB | 17 GB-s of memory per turn: the 8 s model step, plus an 8 s client stream-reader route, plus ~1 s for the other short invocations | [INFERENCE] |
| q | 30 queue operations per turn: ~10 messages × send/receive/delete | [INFERENCE] |
| d | 30 KB written per turn: stream chunks plus event payloads | [INFERENCE] |
| ret | Pro keeps run data 7 days ≈ 0.23 month | V-ret |

Formulas, with N = 1,000 turns:
- CPU $ = N × CPU-seconds / 3600 × 0.128
- Memory $ = N × GB-seconds / 3600 × 0.0106
- Invocations $ = N × invocations × 0.60 / 1e6
- Events $ = N × e × 0.02 / 1000
- Queue $ = N × q × 0.60 / 1e6
- Written $ = N × d / 1e6 GB × 0.50
- Retained $ = written GB × ret × 0.50

| Line | A: plain function | B: Workflow |
| --- | --- | --- |
| Active CPU | 0.375 s → $0.0133 | 0.485 s → $0.0172 |
| Provisioned memory | 8 GB-s → $0.0236 | 17 GB-s → $0.0501 |
| Invocations | 1 → $0.0006 | 12 → $0.0072 |
| Workflow Events | — | 17,000 → $0.340 |
| Queue operations | — | 30,000 → $0.018 |
| Data written | — | 0.03 GB → $0.015 |
| Data retained (Pro) | — | 0.007 GB-mo → $0.0035 |
| **Total per 1,000 turns** | **≈ $0.038** | **≈ $0.452** |

- B costs about 12× A per turn. Events are 75% of B's cost.
- Memory is an upper bound with no concurrency sharing (§3).

### 7. Monthly totals

Scenarios:
- MVP = 300 turns/day × 30 = 9,000 turns/mo (assumption).
- Beta = 90,000 turns/mo.
- 10× Beta = 900,000 turns/mo.

Base: ~$16/mo now and ~$57–86/mo at Beta (R `docs/plan.md:221`). Those figures assume Hobby until Beta.

| Scenario | Plan | A usage | B usage | B events | A | B |
| --- | --- | --- | --- | --- | --- | --- |
| MVP 9K | Hobby | $0.34 | $4.07 | 153K | Inside the allowances: 0.94 of 4 CPU-h, 20 of 360 GB-h, 9K of 1M invocations | Over: 153K events against the 50K included, and Hobby can't buy more (VP FAQ). Covers about 2,900 turns a month |
| Beta 90K | Pro | $3.4 | $40.7 | 1.53M | +$0 if the $57–86 already includes Pro; usage inside the $20 credit | +~$20.7 (usage past the $20 credit) |
| 10× Beta 900K | Pro | $34 | $407 | 15.3M | +~$14 past the credit | +~$387 past the credit |

- On Hobby, the usage columns show what the same use would cost on Pro. Hobby itself bills nothing inside the allowances.
- Other Vercel usage (CDN, builds and so on) also draws on Pro's $20 credit. [INFERENCE] The "inside the credit" rows hold only if that other usage stays small.

### Unverified

- How many function invocations, queue operations and GB-s each Workflow step really costs. Docs give no per-step figure. Tried: V-wf, V-q, `https://workflow-sdk.dev/llms.txt`. The `oB`, `iB`, `wB` and `q` values are inferences. One `vercel` deploy with usage readings would settle them. Not done (no deploys).
- Bytes written per chat turn. No docs figure.
- Whether Pro includes any Workflow allowance. V-wf and VP list a Hobby allowance only. The Pro column on VP shows only on-demand rates.
- Whether a nested `'use step'` call inside `closeStream` counts as a separate step.

---

## Part 4. Kyla's chat streamed through Hatchet (measured)

Scope: test the claim "Do not run standard interactive chat streaming through Hatchet. The roundtrip hops and double-streaming overhead will make Kyla feel sluggish." The shape tested is the one the claim describes. The chat route triggers a Hatchet task. The task streams chunks with `ctx.putStream`. The route reads them with `hatchet.runs.subscribeToStream(runId)` and passes them on. Hatchet's TypeScript SDK ships this shape as its "NextJS Proxy" example (H `v1/examples/streaming/nextjs-proxy.js`).

Sources (2026-11-05):
- **H**: `@hatchet-dev/typescript-sdk` 1.46.0 from npm, read as installed.
- **P**: a probe in `/tmp/hatchet-probe` on an Apple-silicon Mac, Node 26.13.0. It has three processes: the engine, a worker standing in for Fly, and a client standing in for the Vercel route.
  - The worker's task waits a set time, standing in for the model's time to first token. It then sends one JSON chunk every 20 ms, like text deltas at 50 a second, each stamped with the time it was sent. The client stamps each chunk's arrival.
  - The SDK sends each chunk as its own `PutStreamEvent` call, with no batching on the worker (H `clients/event/event-client.js` L84-L101, `v1/client/worker/context.js` L414-L423).
  - **Local:** the SDK's embedded engine (`startEmbeddedSidecar`, H `v1/embedded.js`): sidecar v0.114.2, with its bundled Postgres 18.3 as the message queue. That is the queue `hatchet-lite` uses when self-hosted (ADR-0007). No network between the processes.
  - **Cloud:** our dev tenant `__dev_openlangen` on `cloud-shard-4.us-east-1.onhatchet.run`, under the namespace `probe_latency_`. The worker and the client both ran on the Mac. The TCP round trip from the Mac to the tenant is 105 ms at p50 (100–110 ms over 15 connects).
  - Nothing ran on Vercel or Fly.
- Scenarios, each after one warm-up run:
  - **Race:** the task sends from the moment it starts, 50 chunks, 15 runs.
  - **Chat:** 500 ms to the first token, then 150 chunks (3 s), 15 runs.
  - **10 at once:** the chat scenario, 10 runs in parallel.

### 1. Answers

| # | Question | Answer |
|---|---|---|
| 1 | Is the claim true? | **Partly.** Relaying chunks, the "double streaming", is cheap: 18–40 ms per chunk once the network is taken out. The cost is dispatch, the time from the trigger until the task starts on the worker. Hatchet Cloud adds about 0.2 s before the first word at p50 and 0.3–1.0 s at p95 [INFERENCE: measured minus two round trips, §3]. That is noticeable at p50 and serious at the tail of a 2 s budget. |
| 2 | Does the text stutter? | No. Chunk delays spread evenly between 0 and about 45 ms on both engines, so text lands at least every ~45 ms [INFERENCE: a flush cadence in the engine]. No chunk arrived out of order. |
| 3 | Are opening chunks lost? | None in 95 runs, the race scenario included. The docs say chunks sent before the subscription starts are dropped (`tanstack-ai-and-hatchet.md` §8), and Hatchet's own example waits 2 s before streaming (H `v1/examples/streaming/workflow.js`). A real model's time to first token gives the subscription a head start. |
| 4 | When does the route learn the answer ended? | The subscription closes 0.56–0.58 s (local) or about 0.68 s (cloud) after the last chunk. [INFERENCE] The route should end its response on TanStack AI's `RUN_FINISHED` chunk instead of waiting for the close. |
| 5 | Did anything fail? | In the first cloud pass, one subscription failed mid-stream with `/Dispatcher/SubscribeToWorkflowEvents INTERNAL: An internal error occurred.`, in the chat scenario after the 15 race runs had finished. The second pass, 40 runs, had no failures. |

### 2. Measurements

Times run from the trigger call. "Added time to first word" is the first chunk's arrival minus the simulated model time; calling the model in the route itself adds 0 ms. Cloud rows include the Mac's round trips: one each in the trigger call, dispatch and chunk delay, and two in the added time to first word.

| Scenario | Engine | Trigger call p50 / p95 | Dispatch p50 / p95 | Added time to first word p50 / p95 | Chunk delay p50 / p95 / max | Chunks lost |
|---|---|---|---|---|---|---|
| Race | local | 11 / 17 ms | 11 / 17 ms | 34 / 39 ms | 22 / 41 / 69 ms | 0 of 750 |
| Chat | local | 9 / 13 ms | 9 / 13 ms | 35 / 47 ms | 22 / 41 / 64 ms | 0 of 2,250 |
| 10 at once | local | 11 / 27 ms | 50 / 66 ms | 54 / 74 ms | 21 / 40 / 43 ms | 0 of 1,500 |
| Race | cloud | 125 / 144 ms | 283 / 1,060 ms | 412 / 1,188 ms | 124 / 144 / 149 ms | 0 of 750 |
| Chat | cloud | 133 / 199 ms | 313 / 659 ms | 439 / 785 ms | 123 / 143 / 152 ms | 0 of 2,250 |
| 10 at once | cloud | 216 / 325 ms | 239 / 387 ms | 439 / 542 ms | 126 / 145 / 208 ms | 0 of 1,500 |

- Cloud rows are the second pass. The first pass's race scenario gave dispatch 259 / 755 ms, added time 389 / 879 ms and chunk delay 122 / 142 ms. Its raw data was lost when the failed subscription crashed the client.

### 3. What it means for Kyla [INFERENCE]

- **Taking the network out.** In production the route on Vercel `iad1`, the worker on Fly `iad` and the tenant in AWS us-east-1 are a few milliseconds apart. Taking 105 ms per round trip out of the cloud rows leaves Hatchet Cloud's own share:
  - dispatch: 134–208 ms at p50, 282–955 ms at p95;
  - added time to first word: about 0.2 s at p50, 0.3–1.0 s at p95;
  - chunk delay: 18–21 ms at p50 and 38–40 ms at p95, the same as the local engine.
- **Dispatch is the cloud's cost.** The local engine dispatched in 9–50 ms at p50, and Hatchet's docs say dispatch is "often sub-50ms" (`tanstack-ai-and-hatchet.md` §8). Self-hosters on `hatchet-lite` would see roughly the local numbers.
- **The stream has no replay.** A reload, a second tab or a failed subscription loses what was sent before the new subscription. Recovering needs the answer stored in Postgres anyway, and Zero can show it.
- **The relaying route keeps Vercel's limit.** On Hobby it stops at 300 s. The worker keeps going, but the browser can only reattach and miss what was sent in between.
- **Not measured: streaming through Zero instead.** The worker would write the partial answer to a Postgres row every 100–200 ms, and Zero would sync it, with no relaying route. That removes the 300 s limit and covers reloads and other tabs, but adds Zero's replication delay to the first word. zero-cache isn't running yet (#7).

### 4. Hatchet runs and money

- Each chat turn would be one Hatchet run. Without a card Hatchet allows 2,000 runs a day; with a card, 1M a month are included, then $30 per million (`hatchet-vs-trigger-dev.md` §1).
- [INFERENCE] At MVP, 300 turns a day plus about 334 background runs a day fits the free tier. At Beta, about 3,000 turns plus 3,337 background runs a day needs the card, and stays inside the 1M included. Background run counts are from `hatchet-vs-trigger-dev.md` §7.
- [INFERENCE] Vercel usage stays about where the plan's is: the relaying route is open as long as the plain chat function would be.

### Unverified

- Production numbers: nothing ran on Vercel or Fly, and the in-region round trips are assumed to be a few ms.
- Why Hatchet Cloud dispatches slower than the local engine. The cloud's queue and scheduler settings aren't published.
- Whether chunks sent before the subscription are really dropped. The docs say so, but 95 runs lost none.
- The cause and rate of the `INTERNAL` subscription error: one occurrence.
- Streaming through Zero (§3).
