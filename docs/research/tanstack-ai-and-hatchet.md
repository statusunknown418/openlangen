## Answers (2026-11-05)

Scope: TanStack AI as published on npm today: `@tanstack/ai` **1.2.0** (published 2026-11-05), `@tanstack/ai-client` 1.1.0, `@tanstack/ai-react` 1.0.2, `@tanstack/ai-anthropic` / `-openai` / `-gemini` 1.1.1, and `@tanstack/ai-mcp` 1.1.0. Hatchet TypeScript SDK `@hatchet-dev/typescript-sdk` **1.46.0** (2026-10-28, still the latest on npm). Vitest 5.1.0 and `@playwright/test` 1.65.0 (N). None of these packages are installed in the repo yet. This builds on [tanstack-ai-generative-ui.md](tanstack-ai-generative-ui.md) (UI parts, client tools, approvals) and [hatchet-vs-trigger-dev.md](hatchet-vs-trigger-dev.md) (pricing, regions, terms); facts already recorded there are not repeated.

Sources (fetched 2026-11-05, GET only):
- **A**: `TanStack/ai` at `main` commit `644a780` (2026-11-05), `https://github.com/TanStack/ai/blob/644a780/<path>`. Docs live in `A:docs/<page>.md`, canonical URL `https://tanstack.com/ai/latest/docs/<page>`. The commit is about an hour newer than the 1.2.0 publish. Every API this file relies on was also checked in the published tarballs (`dist/esm/testing.js`, `dist/esm/byok*`, `ai-mcp` `server/create-server.d.ts:108` `handle`) or exercised in P.
- **H**: `hatchet-dev/hatchet` at `79f07e2` (2026-11-05), `https://github.com/hatchet-dev/hatchet/blob/79f07e2/<path>`. SDK code is under `sdks/typescript/src/…`. Docs are under `frontend/docs/content/docs/v1/<page>.mdx`, canonical URL `https://docs.hatchet.run/v1/<page>`.
- **M**: `modelcontextprotocol/typescript-sdk` at `1e608ca` (2026-10-31). npm `@modelcontextprotocol/server` is 2.4.0.
- **BA**: `better-auth/better-auth` at tag `v1.7.12`, `docs/content/docs/<page>.mdx`.
- **R**: this repo.
- **N**: npm registry (`npm view`, `npm pack`).
- **V**: Vercel docs, `https://vercel.com/docs/<page>.md`.
- **P**: probe `/tmp/kyla-probe/probe.mjs`, outside the repo. It runs against the published `@tanstack/ai@1.2.0`, `@tanstack/ai-mcp@1.1.0` and `@modelcontextprotocol/server@2.4.0`, under Node 26.13.0 and again under Bun 1.4.4, with identical results. The probe defines one tool and runs it through `chat()` with `fakeText` and an `onUsage` middleware. It then serves the same tool through `createMCPServer`, called with `server.fetch`/`server.handle` and real `Request`s. Output is quoted verbatim below.

| # | Question | Short answer |
|---|---|---|
| 1 | Chat API | Server side: `chat({ adapter, messages, threadId, runId, tools, context, middleware, abortController })` returns an async iterable of AG-UI chunks, and `toServerSentEventsResponse(stream, { abortController })` turns it into a response. In Start, put it in a `createFileRoute('/api/chat')({ server: { handlers: { POST } } })` route. Client side: `useChat({ connection: fetchServerSentEvents('/api/chat'), threadId })` returns `messages`, `sendMessage`, `stop` and `interrupts`. Tools: `toolDefinition({...}).server(fn)`, `.client(fn)`, `needsApproval: true`. The tool loop defaults to `maxIterations(5)`. Abort with `stop()` on the client, plus a shared `AbortController` on the server. |
| 2 | Adapters, keys, model | `createAnthropicChat(model, key)`, `createOpenaiChat(model, key)` and `createGeminiChat(model, key)` never read env vars. `keyedAdapter(anthropicByok, key => createAnthropicChat(model, key))` plus `storedProviderKeys(store, { tenantId })` resolves a key per workspace. **It falls back to the provider env var** when no key is saved. The model is a string per call, so it can be chosen per request. |
| 3 | Usage and cost | Yes. A middleware `onUsage(ctx, usage)` fires **once per model call**, with `ctx.provider`, `ctx.model`, `ctx.runId` and `ctx.iteration`, plus `promptTokens`, `completionTokens`, and `promptTokensDetails.{cachedTokens,cacheWriteTokens,cacheWrite1hTokens}` (verified in P). `RUN_FINISHED.usage` carries the same data. **No built-in pricing.** `usage.cost` is only what the provider reports, which in practice means gateways such as OpenRouter. We need our own price table. |
| 4 | Time to first token on Vercel | Streaming is on for Node functions, and nitro's preset sets `supportsResponseStreaming: true`. The controllable delays are cold starts (Fluid pre-warm and bytecode cache, production only), function region against DB region, **two session lookups per chat request** (our evlog middleware plus the handler), and thinking before text. Keep the system prompt stable for the default prompt cache, and keep durable streams off (they add up to 50 ms of batching). |
| 5 | Test adapter | `fakeText()` from `@tanstack/ai/testing`. It answers from a script (`text`, `toolCalls`, `error`, `finishReason`), runs real tools, reports token usage as `ceil(chars/4)`, and can simulate streaming speed. Verified in P. |
| 6 | MCP | Yes, with the same tool objects. `createMCPServer({ tools })` from `@tanstack/ai-mcp/server` is built on MCP SDK v2's `createMcpHandler`. It handles bearer auth (`verifier`, `requiredScopes` → 403) and `server.handle(req, { authInfo, context })`. **Passing `authInfo` to `handle` skips the scope gate** (verified in P). |
| 7 | Hatchet tasks | `hatchet.task({ name, fn, inputValidator?, retries, backoff, concurrency, rateLimits, executionTimeout })`. The web app triggers with `HatchetCore` (`/core`, fetch-based), `runNoWait(name, input)`, then `ref.workflowRunId`. The worker is `hatchet.worker(name, { workflows, slots })` on **Node ≥22**: the SDK declares `engines.node >=22`, and the Docker docs use `node:22`. The default execution timeout is 60 s. |
| 8 | Progress | `ctx.putStream` is ephemeral: events published before a consumer subscribes are dropped, and reading needs the gRPC Node client, which `/core` can't do. Logs are a dashboard feature capped at 1000 lines per task. Run status is a unary poll. **Write a progress row to our DB** and let Zero sync it. That fits the plan and costs one DB write plus Zero fan-out. |
| 9 | Cloud free tier, connectivity | No card: 2,000 runs/day, 10 workers, 2,000 slots, a 10,000-task backlog, **1 tenant**, 1-day retention. The worker opens one outbound bidirectional gRPC connection and accepts nothing inbound. The only required env var is `HATCHET_CLIENT_TOKEN`, because the host and API URL come from the token's claims. |
| 10 | Hatchet testing | The TS SDK has **no `mockRun`** (it is Python-only), so test the plain function. For end to end: `HatchetEmbeddedClient.init()` (early beta since 1.29.0, downloads a sidecar binary, bundled or your own Postgres) or `hatchet-lite` / `hatchet-lite-dev` in Docker for CI. |
| 11 | Test runner | **Vitest 5.1 on Node, run through `bun run`**, plus Playwright on Node for the multi-tab tests. Reasons: production runs on Node (Vercel and Fly). `bun test` runs in the Bun runtime and skips the Vite plugin pipeline. `@better-auth/cimd/node` is Node-only. Better Auth's own test docs use Vitest and Playwright. Playwright supports only Node. |

---

### 1. Chat API: server, client, tools, loop, abort

**Server route (TanStack Start).** `chatParamsFromRequest(request)` returns `messages`, `threadId`, `runId`, `parentRunId`, `resume` and `forwardedProps`. `chat({...})` returns the stream, and `toServerSentEventsResponse(stream)` wraps it in a response (`A:docs/getting-started/quick-start.md#L67-L88`). The Start wiring comes from the official tutorial (`A:docs/tutorials/basic-chat.md#L177-L208`):

```ts
// src/routes/api.chat.ts
export async function POST({ request }: { request: Request }) {
  const params = await chatParamsFromRequest(request)
  const abortController = new AbortController()
  const stream = chat({
    adapter, messages: params.messages, threadId: params.threadId, runId: params.runId,
    parentRunId: params.parentRunId, ...(params.resume ? { resume: params.resume } : {}),
    tools, context: { actor, db }, middleware: [usageRow], abortController,
  })
  return toServerSentEventsResponse(stream, { abortController })
}
export const Route = createFileRoute('/api/chat')({ server: { handlers: { POST } } })
```

- Options are listed in `A:docs/api/ai.md#L55-L103`: `tools`, `systemPrompts`, `context`, `middleware`, `abortController`, `agentLoopStrategy`, `toolChoice`, `toolExecution` (`"parallel"` by default), `retry`, `mcp`, `promptCache` (default `"short"`), and `stream: false`. With `stream: false`, the call returns `{ text, chunks }`, which is what a Hatchet task would use (`#L105-L114`).
- SSE format: each event is `data: <json>\n\n`, and the last event is `RUN_FINISHED` or `RUN_ERROR` (`A:docs/api/ai.md#L289-L291`).
- Alternative transport: a Start server function returning `toServerSentEventsResponse(...)`, passed to `useChat({ fetcher })`. An oRPC procedure returning an async iterable can be passed through `rpcStream()` (`A:docs/transports/server-functions.md#L17-L24`, `#L30-L50`).

**Client hook.** `useChat({ connection: fetchServerSentEvents('/api/chat'), threadId })` returns `messages` (each with `parts`), `sendMessage`, `isLoading` and `stop` (`A:docs/getting-started/quick-start.md#L101-L148`). The full surface (`status`, `reload`, `append`, `addToolResult`, `interrupts`) is in `A:docs/api/ai-react.md#L27-L111`.

**Tools.**
- **Server tools.** `toolDefinition({ name, description, inputSchema, outputSchema }).server(fn)`. `chat()` validates the input against `inputSchema` and the output against `outputSchema` (`A:docs/tools/server-tools.md#L35-L53`, `#L113-L117`). Request data reaches the tool as `chat({ context })` → `ctx.context` (typed via `.server<AppContext>()`), and a typed tool makes `context` required (`#L121-L177`). A thrown error becomes a tool error the model sees, with a message we don't control. To control the message, return `{ error }` (`#L214-L215`).
- **Client tools.** `def.client(fn)` is passed to `useChat({ tools })`. "The browser runs your `.client()` function and sends the result back" (`A:docs/tools/client-tools.md#L18`, `#L85-L109`). The server must forward `parentRunId` and `resume` (`#L74-L83`).
- **Approval.** With `needsApproval: true`, "the run pauses before the tool runs" (`A:docs/tools/tool-approval.md#L16-L18`). The server forwards `parentRunId`/`resume` (`#L82-L96`). The client renders `interrupts` and calls `interrupt.resolveInterrupt(true|false)` (`#L101-L140`). `approvalSchema` lets the user edit arguments (`#L227-L237`).

**Multi-step loop.** The default is `combineStrategies([maxIterations(5), untilFinishReason(["length"])])`. Override it with `agentLoopStrategy` (`A:docs/chat/agentic-cycle.md#L166-L206`). `maxIterations` counts model turns, not tool calls, and there is "no built-in `maxToolCalls` strategy" (a middleware example is given) (`#L290-L292`).

**Abort.** `stop()` on the client aborts the fetch. To stop the model as well, "give the same `AbortController` to `chat()` and to `toServerSentEventsResponse`" (`A:docs/chat/streaming.md#L109-L143`). When the client disconnects and the body is cancelled, the helper aborts that controller (`A:packages/ai/src/stream-to-response.ts#L307-L330`). Exactly one of `onFinish`, `onAbort` or `onError` runs, and `onAbort` sees `info.cancelRequested === false` for a plain disconnect (`A:docs/advanced/middleware-advanced.md#L781-L793`).

### 2. Adapters, per-request keys, model selection

- **Keys passed in code.** The `create*` factories take the key as an argument: `createAnthropicChat("claude-sonnet-5-5", key)`. They "never read a credential from the environment" (`A:docs/adapters/anthropic.md#L42-L53`). The short `anthropicText()` reads `ANTHROPIC_AUTH_TOKEN`, then `ANTHROPIC_OAUTH_TOKEN`, then `ANTHROPIC_API_KEY` (`#L42-L46`). Gemini's short factories read `GOOGLE_API_KEY`, then `GEMINI_API_KEY`, and the same `create*` pattern applies (`A:docs/adapters/gemini.md#L45-L50`). Each provider ships a BYOK descriptor: `anthropicByok`, `geminiByok` and `openaiByok` (`A:packages/ai-{anthropic,gemini,openai}/src/byok.ts#L3`). The packages export `./byok` (N, package `exports`).
- **Keys stored per workspace.** `keyedAdapter(openaiByok, key => createOpenaiChat(model, key))`, then `storedProviderKeys(credentials, scope).get(openaiByok)`, then `adapter.create(apiKey)`. If no key is found, `byokMissing(...)` returns the response (`A:docs/advanced/server-keys.md#L98-L136`).
  - Lookup order: the user's key, then the **tenant's** key when `tenantId` is in the scope, then **the provider's env var** (`#L138-L142`).
  - `CredentialStore` is a four-method interface for our own table. Its rules: encrypt at rest, `list` never returns secrets, keep secrets out of logs (`#L147-L214`).
  - [INFERENCE] Use `{ tenantId: workspaceId }` as the scope. Record whether the key came from the workspace or the platform env in the usage row, because the env fallback would silently bill our own key.
- **Model selection.** The adapter and model are chosen per request. The documented pattern keeps a server-side map of adapter factories and picks one from `params.forwardedProps.provider`, validated on the server (`A:docs/advanced/runtime-adapter-switching.md#L17-L57`). Model IDs are typed per adapter: `ANTHROPIC_MODELS` is exported as an ID list (`A:packages/ai-anthropic/src/model-meta.ts#L761-L769`, `src/index.ts#L44-L48`).

### 3. Usage per model call, cost, the hook for one usage row

- **Hook.** In `onUsage(ctx, usage)`, "`onUsage` gets the token usage of each model call. It runs one time per call". It fires on `RUN_FINISHED`, and also on `RUN_ERROR` "after the provider billed it" (`A:docs/advanced/middleware-advanced.md#L726-L757`; type `A:packages/ai/src/activities/chat/middleware/types.ts#L926-L933`). The `ctx` it receives carries the fields a row needs: `requestId`, `runId`, `threadId`, `iteration`, `provider`, `model`, `context` (our actor and workspace), and `defer(promise)`. `defer` is "a non-blocking side-effect promise … awaited after the terminal hook" (`…/middleware/types.ts#L194-L282`).
- **Fields.** `TokenUsage` has `promptTokens`, `completionTokens`, `totalTokens`, `promptTokensDetails`, `completionTokensDetails.reasoningTokens`, `billed`, `providerUsageDetails`, `cost?` and `costDetails?` (`A:packages/ai-event-client/src/index.ts#L270-L298`). `promptTokens` includes cached tokens. The cache split is `cachedTokens` (read), `cacheWriteTokens` and `cacheWrite1hTokens` (`A:docs/chat/stream-events.md#L243-L260`). The Anthropic adapter maps all three from `message_start`/`message_delta` (`A:packages/ai-anthropic/src/usage.ts#L64-L89`).
- **Stream and result.** `RUN_FINISHED.usage` is on the stream (`A:docs/chat/stream-events.md#L39-L41`, `#L81`). With `stream: false`, `chunks` includes the usage chunks (`A:docs/api/ai.md#L111-L112`). OTel spans carry `gen_ai.usage.*` per iteration (`A:docs/advanced/otel.md#L149-L175`).
- **Cost.** `cost` is "the cost that the provider reports, when it reports one" (`A:docs/advanced/middleware-advanced.md#L753`). Only gateway adapters fill it (for example `A:packages/ai-openrouter/src/adapters/cost.ts`).
  - The Anthropic, OpenAI and Gemini `model-meta.ts` files contain `pricing` objects (`A:packages/ai-anthropic/src/model-meta.ts#L108`), but they are not exported (only ID lists are) and no cost code reads them.
  - Some entries are placeholders: `// todo find this info` with `normal: 0` (`A:packages/ai-gemini/src/model-meta.ts#L461-L464`), and `// todo fix for images` (`A:packages/ai-openai/src/model-meta.ts#L602`).
  - **We need our own price table**, keyed by `(provider, model)`, that prices cache reads and writes separately. Claude bills cache writes, at about 2× for the 1-hour cache (`A:docs/advanced/prompt-caching.md#L121-L128`).
- **P (verified).** Fake model, one tool call, then a text answer. `onUsage` fired twice, once per model call:
  ```
  usage rows: [{"iteration":0,"provider":"fake","model":"fake-model","runId":"chat-1793911739826-itibt5w","promptTokens":5,"completionTokens":11,"totalTokens":16},{"iteration":1,"provider":"fake","model":"fake-model","runId":"chat-1793911739826-itibt5w","promptTokens":23,"completionTokens":2,"totalTokens":25}]
  ```
- **Gap.** "A failed call has usage only when the provider sent usage before the failure" (`A:docs/advanced/middleware-advanced.md#L757`). [INFERENCE] A user `stop()` mid-stream may produce no `onUsage` for that call, even though the provider billed input tokens. Decide whether to estimate those calls or accept the gap.

### 4. Time to first token from Vercel Node functions

- **Streaming works end to end.** Vercel streams Node function responses ("Streaming now enabled by default for all Node.js Vercel Functions", V `functions/streaming-functions`, Related pages). Nitro's Vercel preset writes `supportsResponseStreaming: true` and builds one catch-all function (R: `node_modules/.bun/nitro@3.0.260903-beta/node_modules/nitro/dist/_presets.mjs:1403-1410`). `toServerSentEventsResponse` writes each chunk as it arrives, and `RUN_STARTED` is the first event (P chunk order). Our nitro config adds no compression (R: `apps/web/nitro.config.ts`).
- **Cold start.** Fluid compute reduces cold starts "through automatic bytecode optimization, and function pre-warming on production deployments". Bytecode caching "is only applied to production environments", and the first request after a deploy is uncached (V `fluid-compute` L50, L110-L114). [INFERENCE] Measure the under-2 s target on a warmed production deployment, not on a preview.
- **Region.** Functions default to `iad1` (V `functions/configuring-functions/region` L49, L56). [INFERENCE] Pin the function to the PlanetScale region, because every pre-model DB round trip adds to time to first token.
- **Pre-model work in our code.** `apps/web/server/middleware/evlog-auth.ts:7-14` runs `auth.api.getSession` on every request outside `/api/auth/**` (evlog 2.34.0 `dist/better-auth/index.mjs:148`). [INFERENCE] The chat handler's own permission check then makes a second lookup. Either have the chat route reuse one lookup, or exclude `/api/chat` from evlog identification.
- **Prompt cache.** It is on by default (`"short"`), and "a repeated system prompt, tool list, and history then cost less and answer sooner". Text that changes per call, such as the current time, "ends the match there" (`A:docs/advanced/prompt-caching.md#L5`, `#L85`). Claude caches only prefixes longer than 512–4096 tokens (`#L150`).
- **Thinking.** Thinking text streams before the answer (`A:docs/advanced/testing.md#L135`). [INFERENCE] Set `reasoning: "off"` or `"low"` on chat turns where the first word matters.
- **Durable streams add batching.** Chunks are forwarded only after they are appended, with a default batch wait of 50 ms (`A:packages/ai/src/stream-to-response.ts#L508-L519`). Leave durability off for the POC.
- **Measure.** [INFERENCE] Record time from request start to the first `TEXT_MESSAGE_CONTENT` chunk in a middleware `onChunk`. `fakeText({ tokensPerSecond })` exercises the streaming path deterministically (`A:docs/advanced/testing.md#L127`).

### 5. Testing: official fake adapter

`fakeText()` from `@tanstack/ai/testing` (present in the 1.2.0 tarball as `dist/esm/testing.js`, exports `./testing`):
- `setResponses([...])` queues answers. A queued function can build an answer from `request`/`state`, and an empty queue causes `RUN_ERROR` (`A:docs/advanced/testing.md#L23-L49`, `#L105-L118`).
- An answer with `toolCalls: [{ name, input }]` makes `chat()` run the real tool. `fake.state.callCount` counts model calls (`#L51-L81`). An answer with `error` produces a `RUN_ERROR` (`#L83-L101`).
- It reports usage on every call as `ceil(characters / 4)`, and `cache` simulates cached tokens per thread (`#L49`, `#L128`). That is enough to test the usage-row writer without a provider.
- P confirms the full loop with a real tool:
  ```
  chat chunk types: RUN_STARTED,TOOL_CALL_START,TOOL_CALL_ARGS,TOOL_CALL_END,RUN_FINISHED,TOOL_CALL_RESULT,TEXT_MESSAGE_START,TEXT_MESSAGE_CONTENT,TEXT_MESSAGE_END
  fake callCount: 2
  ```

### 6. Serving the same tools over MCP

- **First-party MCP server.** "`createMCPServer` exposes your TanStack server tools over MCP." It takes the same `toolDefinition(...).server(...)` objects. The Start route forwards GET, POST and DELETE to `server.fetch(request)`, and the server is stateless by default (`A:docs/mcp/server.md#L16-L96`). Annotations such as `readOnlyHint` and `destructiveHint` go in `metadata.annotations` (`#L118-L140`). It depends on `@modelcontextprotocol/server` ^2.0.0 (N).
- **Built on MCP SDK v2 `createMcpHandler`.** `createMcpHandler(factory, { legacy: 'reject', … })` handles the 2026 era. Spec-2025 requests go through `legacyStatelessFallback` (`A:packages/ai-mcp/src/server/create-server.ts#L301-L308`). The SDK exports both (`M:packages/server/src/index.ts#L20-L21`). Hand-wiring `createMcpHandler` would mean re-implementing the tool adapter, so use `createMCPServer`. P sent `mcp-protocol-version: 2025-06-18` and got a 200, so the spec-2025 concern in [better-auth-plugins.md](better-auth-plugins.md) (§6, "`legacy: "reject"` would refuse it") does not apply to this server.
- **Auth.** `auth: { verifier, requiredScopes, resourceMetadataUrl }`. A missing or bad token gets 401, and "a token without one of those scopes gets 403 with `insufficient_scope`" (`A:docs/mcp/server-auth.md#L21`, `#L144-L163`). The verifier can be `jwtVerifier` (JWKS), `introspectionVerifier`, or a custom `OAuthTokenVerifier.verifyAccessToken` whose result must include `expiresAt` (`#L31-L65`, `#L167-L221`). `oauthMetadataResponse` serves the RFC 9728 and RFC 8414 documents (`#L67-L115`).
- **Using our own auth.** `server.handle(request, { authInfo, context })` "skips its `auth` gate for that request". Tools read `ctx.context.authInfo` plus our values (`A:docs/mcp/server-auth.md#L223-L264`). The scope gate is server-wide (`requireBearerAuth(options.auth)`, `create-server.ts#L279-L280`).
- **P (verified).** One `move_deal` tool used by both `chat()` and `createMCPServer`, with a verifier that grants `deals:read` or `deals:write`:
  ```
  fetch token=undefined: 401 {"error":"invalid_token","error_description":"Missing Authorization header"}
  fetch token=read: 403 {"error":"insufficient_scope","error_description":"Insufficient scope"}
  fetch token=write: 200 event: message data: {"result":{"content":[{"type":"text","text":"{\"ok\":true}"}],"structuredContent":{"ok":true}},"jsonrpc":"2.0","id":1}
  handle(read scope, own authInfo): 200 event: message data: {"result":{…"structuredContent":{"ok":true}},"jsonrpc":"2.0","id":1}
  tool calls seen: [{"input":{"dealId":"d1","stageId":"won"},"actor":"chat-user"},{"input":{"dealId":"d2","stageId":"lost"},"authSub":"mcp-user"},{"input":{"dealId":"d2","stageId":"lost"},"actor":"mcp-actor","authSub":"mcp-user"}]
  ```
- **What this means for the exit tests** [INFERENCE]:
  1. A write tool written as `.server<{ actor, db }>()` that reads `ctx.context.actor` works in both hosts: chat passes `context`, and MCP passes `handle(…, { context })`. Both should call the one `packages/core` function behind `can()`.
  2. To get the 403 for a token without the write scope, either use `auth.verifier` (a Better Auth-backed `OAuthTokenVerifier`) with `requiredScopes`, which blocks read-only tokens from every tool, or check scopes ourselves before `handle` and return 403 with `insufficient_scope`. Passing `authInfo` to `handle` bypasses `requiredScopes`.
  3. A custom verifier runs on every request, so it is also the place to re-check workspace membership. That covers "removing a member stops their MCP calls on the next request".
- **Known issue.** MCP *client* tools gated with `createMCPClient({ needsApproval })` show up as generic interrupts ([#1924](https://github.com/TanStack/ai/issues/1924), per [tanstack-ai-generative-ui.md](tanstack-ai-generative-ui.md)). Our server side is unaffected.
- `@better-auth/cimd/node` is the Node transport for CIMD. "Bun, Deno, Workers … must inject an equivalent transport" (`BA:plugins/mcp.mdx#L56`, `BA:plugins/cimd.mdx#L52-L54`).

### 7. Hatchet tasks, triggering, the worker, typing, retries, concurrency, rate limits

**Defining a task.** `hatchet.task({ name, retries, fn: async (input: T, ctx) => output })` (`H:sdks/typescript/src/v1/examples/simple/workflow.ts#L9-L17`). Runtime validation is `inputValidator: zodSchema` (`…/simple/zod.ts#L12-L21`). Other options:
- `executionTimeout` and `scheduleTimeout` (`H:sdks/typescript/src/v1/task.ts#L238-L246`). Defaults are "Scheduling Timeouts (Default 5m)" and "Execution Timeouts (Default 60s)" (`H:…/v1/timeouts.mdx#L16-L17`). [INFERENCE] Kyla tasks that call a model need a larger `executionTimeout`.
- **Retries:** `retries: n`, `backoff: { factor, maxSeconds }`, and `ctx.retryCount()` (`H:…/examples/retries/workflow.ts#L57-L101`).
- **Concurrency:** `concurrency: { expression: 'input.GroupKey', maxRuns, limitStrategy: ConcurrencyLimitStrategy.GROUP_ROUND_ROBIN }` (`H:…/examples/concurrency_limit_rr/workflow.ts#L21-L28`). Other strategies are `CANCEL_IN_PROGRESS` and `CANCEL_NEWEST` (`H:…/v1/concurrency.mdx#L63`, `#L105`, `#L146`).
- **Rate limits:** a static `rateLimits: [{ staticKey, units }]` after `hatchet.ratelimits.upsert({ key, limit, duration })`, or a dynamic `{ dynamicKey: 'input.userId', units, limit, duration }` (`H:…/examples/rate_limit/workflow.ts#L106-L146`).

**Starting a run from a web request and getting its ID.**
- From Vercel, use `HatchetCore` from `@hatchet-dev/typescript-sdk/core`, which issues unary calls over `fetch` ([hatchet-vs-trigger-dev.md](hatchet-vs-trigger-dev.md) §2). `runNoWait(workflow, input, options)` returns a `WorkflowRunRef` whose `workflowRunId` comes from the trigger response (`H:sdks/typescript/src/core/client.ts#L225-L260`, `core/run-ref.ts#L76-L104`). A duplicate idempotency key raises `IdempotencyCollisionError` carrying the existing run ID (`client.ts#L255-L257`).
- `ref.result()` polls `runs.getDetails` (`run-ref.ts#L132-L160`).
- The web app need not import worker code. Declare a typed stub with `hatchet.workflow<Input, Output>({ name })` and call `runNoWait` on it (`H:…/examples/simple/stub-workflow.ts#L43-L52`). The documented flow is `runNoWait`, then `getWorkflowRunId()`, then "store the run ID … in a database" (`H:…/examples/simple/enqueue.ts#L51-L59`).

**Worker process (Fly).**
- `const worker = await hatchet.worker('name', { workflows: [...], slots: 100 }); await worker.start()` (`H:…/examples/simple/worker.ts#L29-L36`).
- The SDK declares `"engines": { "node": ">=22" }` (published 1.46.0 `package.json`). The official Dockerfiles build on `node:22` and run `CMD ["node", "dist/worker.js"]` (`H:…/v1/docker.mdx#L81-L106`).
- **Bun.** Hatchet's TS CI has a `bun` matrix leg (`H:.github/workflows/sdk-typescript.yml#L37-L42`), but its tests run through `jest` (`sdks/typescript/package.json` `test:unit`/`test:e2e`). [INFERENCE] That leg proves installing and building under Bun, not running a worker on the Bun runtime. Bundling broke under `bun build` in 1.22.1–1.22.2 (fixed) ([#3926](https://github.com/hatchet-dev/hatchet/issues/3926)).
- **Recommendation [INFERENCE]:** run the worker on Node 24 in a `node:24-slim` image, and keep Bun as the package manager only.
- **Health checks.** Set `HATCHET_CLIENT_WORKER_HEALTHCHECK_ENABLED=true` to expose `/health` on port 8001. It returns 503 if the event loop is blocked for more than 5 s (`H:…/v1/worker-healthchecks.mdx#L13-L28`). That works as a Fly health check.

### 8. Progress reporting options, and latency

| Option | How it works | Durability and replay | Who can read it, and latency |
|---|---|---|---|
| `ctx.putStream(data)` | The worker publishes a chunk on the run's stream (`H:sdks/typescript/src/v1/client/worker/context.ts#L533`; example `…/examples/streaming/workflow.ts#L17-L27`) | **Ephemeral.** "Any events published before a consumer is initialized will be dropped" (`H:…/v1/streaming.mdx#L77-L82`). A second tab opened later sees nothing earlier | `hatchet.runs.subscribeToStream(runId)` is a gRPC server stream (`…/v1/client/features/runs.ts#L165`). `/core` can't subscribe: "`subscribe()` is not here: it is a server stream, which the unary transport does not carry" (`H:sdks/typescript/src/core/features/streams.ts#L58-L63`). Hatchet's pattern is "your application's backend as a proxy" (`streaming.mdx#L88`). So a Vercel function would hold a gRPC stream open per viewer. Unverified: a latency figure (none is published) |
| Durable streams (`streams.publish` / `subscribe`) | Topic-based, ordered, resumable from a cursor (`H:…/v1/durable-streams.mdx#L24`, `#L72`) | Durable | "In alpha … To enable them for your tenant, contact us" (`#L14`). Not for the POC |
| Logs (`ctx.log()`, BYO logger) | Shown in the dashboard log view (`H:…/v1/logging.mdx#L56`; `context.ts#L457` `putLog`) | Kept for the retention window (1 day without a card) | Meant for humans. "Each task is currently limited to 1000 log lines" (`logging.mdx#L50`, Python tab). Not a UI channel |
| Run status API | `runs.getDetails(runId)` over unary fetch, also how `ref.result()` polls (`core/run-ref.ts#L113-L160`) | Status and output only, with no custom progress | Polling. Dispatch is "often sub-50ms" (`H:…/v1/architecture-and-guarantees.mdx#L127`), but status only changes at task boundaries |
| **Progress row in our DB** | The task updates `job_progress` (`status`, `step`, `pct`, `message`) through the `jobs` role. Zero syncs it to every open tab | Durable, and late tabs see the current state | [INFERENCE] One Postgres write plus Zero's replication fan-out, the same path the 1 s two-tab exit test already measures. No Hatchet dependency in the UI. Matches the plan ("progress shown live from a synced row") |

Recommendation [INFERENCE]: write the progress row, and store the Hatchet run ID on it so a support person can open the run in the dashboard. Do not use `putStream` for UI.

### 9. Hatchet Cloud free tier (no card), connectivity, env vars

- **Limits.** The pricing page, re-fetched 2026-11-05, matches [hatchet-vs-trigger-dev.md](hatchet-vs-trigger-dev.md) §1:
  - No card: task runs "2,000/day", events "2,000/day", workers "10", worker slots "2,000", queue backlog "10,000 tasks", cron jobs "10", retention "1 day", tenants "1", users "3".
  - Card on file: "1M/mo included then $30/M".
  - [INFERENCE] One tenant without a card means CI and production share a tenant. Separate them with `HATCHET_CLIENT_NAMESPACE`, which prefixes workflow names and event keys (`H:sdks/typescript/src/util/config-loader/config-loader.ts#L99-L103`), or add a card before CI runs against Cloud.
- **Connectivity.** "Workers connect to the engine over bidirectional gRPC" (`H:…/v1/architecture-and-guarantees.mdx#L69`). The worker dials out, so Fly needs no inbound port for Hatchet. The only exception is the optional health-check port on Fly's private network.
- **Env vars.** `HATCHET_CLIENT_TOKEN` is the only required one (`H:…/v1/workers.mdx#L56-L66`). The gRPC address and API URL come from the token's JWT claims unless `HATCHET_CLIENT_HOST_PORT` / `HATCHET_CLIENT_API_URL` override them. TLS defaults to `tls` (`config-loader.ts#L46-L97`). Optional ones: `HATCHET_CLIENT_NAMESPACE`, `HATCHET_CLIENT_LOG_LEVEL`, `HATCHET_CLIENT_WORKER_HEALTHCHECK_*`, and `HATCHET_CLIENT_TLS_STRATEGY=none` for a local lite instance (`workers.mdx#L68-L72`). `HatchetCore` on Vercel takes `{ token }` and reads the address from the same claim (`H:sdks/typescript/src/core/types.ts#L31-L57`).

### 10. Testing Hatchet tasks

- **In-process, no engine.** The TS SDK has no `mockRun`; a search of `sdks/typescript/src` found none. `mock_run`/`aio_mock_run` exist only in Python (`H:frontend/docs/content/docs/reference/python/runnables.mdx#L609-L618`). [INFERENCE] Export each task body as a plain `async (input, deps) => …` that calls the `packages/core` function. Unit-test that function directly, and keep `hatchet.task({ fn })` a one-line wrapper. Tests then need neither an engine nor a context stub.
- **Embedded engine (local and CI).** `HatchetEmbeddedClient.init()` from `@hatchet-dev/typescript-sdk/v1/embedded` "downloads and spawns the `hatchet-embedded` sidecar (checksum-verified …), runs a full Hatchet engine locally with a bundled Postgres by default (pass `databaseUrl` to use your own)". It has been "early beta" since TS 1.29.0 (2026-08-24) (`H:frontend/docs/content/docs/reference/changelog/typescript.mdx#L264-L268`). The example: `init()` → `hatchet.task` → `worker.start()` → `greet.run(...)` → `stopEmbedded()` (`H:sdks/typescript/src/v1/examples/embedded/worker.ts#L41-L60`; guide `…/v1/embedded.mdx#L20-L29`).
  - Caveat: it fetches a binary on first use. Pin `version` or `HATCHET_CLIENT_EMBEDDED_VERSION` and cache `~/.hatchet/embedded` in CI.
  - Caveat: a `HATCHET_CLIENT_TOKEN` left in the environment points other clients at Cloud (`H:…/agent-instructions/local-dev-embedded.mdx#L69-L71`).
- **`hatchet-lite` (Docker).** `ghcr.io/hatchet-dev/hatchet/hatchet-lite:latest` with Postgres, serving the UI on 8888 and gRPC on 7077. It is "designed for development and low-volume use-cases" (`H:frontend/docs/content/docs/self-hosting/hatchet-lite.mdx#L13`, `#L72-L91`). The `hatchet-lite-dev` image has auth compiled out and ships a fixed, non-expiring worker token (`hatchet-lite.mdx#L32-L34`; `reference/cli/running-hatchet-locally.mdx#L76-L78`). [INFERENCE] For CI, prefer `hatchet-lite-dev` as a service container next to Postgres: it needs no binary download and is the same image self-hosters run (ADR 0007).

### 11. Test runner for this repo

**Facts.**
- **Prod runtimes are Node.** Vercel runs Nitro's `launcherType: "Nodejs"` (R: nitro `_presets.mjs:1404`). The Fly worker runs Node (§7).
- **`bun test` runs on Bun.** "Tests run in the Bun runtime" (`https://bun.com/docs/test.md` L5). Bun's Node compatibility is broad (for example, `node:http2` client and server are 🟢, `https://bun.com/docs/runtime/nodejs-compat.md` L117-L119), but tests would not run in the production runtime.
- **Bun incompatibilities that matter here:**
  - `@better-auth/cimd/node` is Node-only. "Bun, Deno, Workers, and other runtimes must provide the equivalent secure transport" (`BA:plugins/cimd.mdx#L52-L54`).
  - `pg` on Bun has an open report of sporadic `invalid byte sequence for encoding "UTF8": 0x00` errors from `pg/lib/client.js`. It was filed against Bun 1.1.34 and is still open; unverified on 1.4.4 ([oven-sh/bun#15037](https://github.com/oven-sh/bun/issues/15037)). Our DB layer is `drizzle-orm/node-postgres` on a `pg.Pool` (R: `packages/db/src/index.ts:1-21`).
  - Open Playwright-on-Bun issues include a `recordHar` deadlock ([#30652](https://github.com/oven-sh/bun/issues/30652)) and runner module resolution under `bun run --bun` ([#28609](https://github.com/oven-sh/bun/issues/28609)).
  - P showed TanStack AI and the MCP server behave identically on Bun 1.4.4, so those are not a blocker either way.
- **`bun test` ignores Vite config.** [INFERENCE] It does not run Vite plugins or Vite resolution, which our web app relies on: `tanstackStart()`, `nitro()`, `varlockVitePlugin`, `resolve.tsconfigPaths` (R: `apps/web/vite.config.ts:8-19`). Vitest uses the Vite pipeline and accepts `vite ^8.0.0` as a peer (N: `vitest@5.1.0` `peerDependencies`). It requires "Vite >=v6.4.0 and Node >=v22.12.0" (https://vitest.dev/guide/, Getting Started).
- **Bun as package manager.** Vitest docs: "If you are using Bun as your package manager, make sure to use `bun run test` command instead of `bun test`, otherwise Bun will run its own test runner" (https://vitest.dev/guide/). Turborepo documents Vitest per package, or Vitest Projects (https://turborepo.com/docs/guides/tools/vitest.md L24-L32, L246-L286).
- **Better Auth tooling.** The `testUtils()` plugin (`createUser`, `saveUser`, `login`, `getAuthHeaders`, `captureOTP` + `getOTP`) documents its examples as "Integration Test (Vitest)" and "E2E Test (Playwright)". Keep it in a test-only auth config (`BA:plugins/test-utils.mdx#L13-L48`, `#L155-L264`, `#L268`, `#L301`).
- **Playwright.** System requirements are "Node.js: latest 22.x, 24.x or 26.x" (https://playwright.dev/docs/intro, System requirements). Multiple tabs are separate `page`s or `browser.newContext()`s in one test.
- **Env.** `apps/web/bunfig.toml` sets `env = false`, so env vars come from varlock, as in the existing `varlock run -- bun x auth …` script (R: `apps/web/bunfig.toml:1`, `apps/web/package.json:6`). [INFERENCE] `varlock run -- vitest` works the same way.

**Recommendation: Vitest 5.1 (Node) for unit and integration tests, Playwright (Node) for browser tests.** Bun stays the package manager and script runner: `bun run test`, `turbo run test`.
- Integration tests call fetch handlers in-process against a real Postgres. Nothing listens on a port, and no nitro is involved:
  - `auth.handler(new Request(…))`, with `testUtils({ captureOTP: true })` for email codes.
  - `rpcHandler.handle(request, { prefix: '/api/rpc', context })` (R: `apps/web/src/routes/api/rpc/$.ts:32-36`).
  - `server.handle(request, { authInfo, context })` for MCP.
  - `chat({ adapter: fakeText(), … })` for Kyla.
- One Postgres per CI job: the self-host compose image or a service container. Each test file uses its own workspace ID, which avoids truncation races [INFERENCE].
- Playwright covers what needs a browser and the deployed stack: the second-tab move within 1 s, the live sidebar rename, and passkey (virtual authenticator) [INFERENCE]. It runs against `vite build && vite preview` locally, or a Vercel preview URL.
- Why not `bun test`: tests would run on a runtime production never uses. It bypasses Vite resolution and plugins, and it puts the Node-only CIMD transport and `pg`-on-Bun reports in the test path. The only gain is startup speed, which doesn't matter for DB-bound integration tests.

### Unverified
- Hatchet `putStream` end-to-end latency and Cloud API rate limits: no published figure (tried streaming.mdx, architecture-and-guarantees.mdx, FAQ).
- Whether TanStack AI emits any usage for a Claude call aborted mid-stream: not probed against a real provider (no key used).
- `pg` behaviour on Bun 1.4.4: only the open issue above, not reproduced.
- Real time-to-first-token numbers: nothing deployed. The causes listed in §4 are documented, but their sizes are not measured.
