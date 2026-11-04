# TanStack AI and generative / AI-driven UI

Research date: 2026-11-03. Sources: TanStack/ai GitHub (main and branches), npm registry, tanstack.com docs and blog, and the json-render and A2UI repos.

## Answers (2026-11-03)

1. **Generative UI is not shipped.** A model-authored UI package, `@tanstack/ai-generative-ui` 0.1.0 (marked "Experimental"), exists only on the unmerged `generative-ui` branch, in open PR [#1927](https://github.com/TanStack/ai/pull/1927). It is not on npm ([npm 404](https://www.npmjs.com/package/@tanstack/ai-generative-ui)) and has no page on tanstack.com (`/ai/latest/docs/generative-ui/overview` returns 404). Released AI-driven UI covers four things: typed headless rendering of tool-call parts (`@tanstack/ai-react` 1.0.1, [`/ui`](https://tanstack.com/ai/latest/docs/ui/react)), [client tools](https://tanstack.com/ai/latest/docs/tools/client-tools), [`needsApproval` interrupts](https://tanstack.com/ai/latest/docs/tools/tool-approval), and **MCP Apps** widgets that render server-supplied `ui://` HTML in a sandboxed iframe ([docs](https://tanstack.com/ai/latest/docs/mcp/apps)).
2. Each `UIMessage` has `parts`. A part is one of `text`, `tool-call`, `tool-result`, `ui-resource`, `structured-output`, `thinking`, and others ([MessagePart](https://tanstack.com/ai/latest/docs/reference/type-aliases/MessagePart)). You can render parts by hand from `useChat`. Or you can use `createChatHook` from `@tanstack/ai-react/ui`, which maps each tool name to a component that receives a typed `part.input`, `part.output` and `part.state` ([React UI](https://tanstack.com/ai/latest/docs/ui/react)). For client tools, the browser runs `.client()` and returns the result to the model ([client tools](https://tanstack.com/ai/latest/docs/tools/client-tools)). A `needsApproval: true` tool pauses the run. The UI then gets a `tool-approval` interrupt and calls `resolveInterrupt(true|false)` on it ([approval](https://tanstack.com/ai/latest/docs/tools/tool-approval)).
3. **json-render has no official integration or guide.** No TanStack AI doc or code mentions it, and json-render ships only a TanStack *Start* renderer (`@json-render/tanstack-start`) ([README](https://github.com/vercel-labs/json-render)). json-render is v0.21.4, Apache-2.0. **A2UI has no released integration.** Support exists only as an inbound A2UI v0.9 translator in the unmerged PR #1927. A2UI itself is "Early stage public preview", v0.9.1 with v1.0 as an RC, Apache-2.0 ([README](https://github.com/a2ui-project/a2ui)). The only *released* UI schema is MCP Apps (`ui://` resources), shipped in `@tanstack/ai` 0.38.0 ([release](https://github.com/TanStack/ai/releases/tag/%40tanstack/ai%400.38.0)).
4. No 2026 TanStack blog post or release note says "generative UI". The likely sources are three lines. The **AG-UI** post is titled "TanStack AI now fully speaks AG-UI" ([blog, 2026-05-17](https://tanstack.com/blog/ag-ui-compliance)), and AG-UI is easy to misread as "AI UI". The **MCP Apps** release note says "letting MCP server tools return interactive UI widgets that render in the chat" ([0.38.0, 2026-06-26](https://github.com/TanStack/ai/releases/tag/%40tanstack/ai%400.38.0)). The **1.0 post** says "Typed, headless chat UI factories" ([blog, 2026-10-23](https://tanstack.com/blog/tanstack-ai-1-0)). Exact quotes are below.

## 1. What ships (as of 2026-11-03)

### Released on npm

| Package | Version (npm) | Docs | UI capability |
|---|---|---|---|
| `@tanstack/ai` | 1.0.1, 2026-10-29 ([npm](https://www.npmjs.com/package/@tanstack/ai)) | [Overview](https://tanstack.com/ai/latest/docs/getting-started/overview) | `chat()` streams AG-UI events and builds typed message parts. It emits a `ui-resource` part for MCP tools that link a `ui://` resource ([0.38.0 notes](https://github.com/TanStack/ai/releases/tag/%40tanstack/ai%400.38.0)). It also defines tools with `needsApproval` and `.client()` |
| `@tanstack/ai-client` | 1.0.1 ([npm](https://www.npmjs.com/package/@tanstack/ai-client)) | [API](https://tanstack.com/ai/latest/docs/api/ai-client) | Framework-agnostic `ChatClient`: tool-call state machine, interrupts (approvals) and client-tool execution |
| `@tanstack/ai-react` | 1.0.1 ([npm](https://www.npmjs.com/package/@tanstack/ai-react)) | [React Chat UI](https://tanstack.com/ai/latest/docs/ui/react) | `useChat`. Subpath `./ui` holds `createChatHook`, a typed headless factory with `toolsComponents`, `partsComponents`, `interruptsComponents` and `TextPart` markdown. Subpath `./mcp-apps` holds `MCPAppResource`. `useMcpAppBridge` comes from the main entry. Exports seen are `./ui`, `./byok` and `./mcp-apps` (`npm view @tanstack/ai-react exports`) |
| `@tanstack/ai-mcp` | 1.0.0 ([npm](https://www.npmjs.com/package/@tanstack/ai-mcp)) | [MCP Apps](https://tanstack.com/ai/latest/docs/mcp/apps) | MCP client. `@tanstack/ai-mcp/apps` provides `createMcpAppCallHandler`, a server route that lets interactive widgets call MCP tools |
| `@tanstack/ai-react-ui` (and `-solid-ui`, `-vue-ui`) | 0.9.8, **deprecated** ([npm](https://www.npmjs.com/package/@tanstack/ai-react-ui)) | — | Old headless chat components. Deprecation text: "Use @tanstack/ai-react/ui instead". The linked `/docs/migration/create-ui` returns 404, and the live guide is [/docs/migration/v1](https://tanstack.com/ai/latest/docs/migration/v1). The 1.0 post says these "don't have 1.0 releases" ([blog](https://tanstack.com/blog/tanstack-ai-1-0)) |

The other UI frameworks follow the same pattern (`@tanstack/ai-{solid,vue,svelte,preact,angular,octane,remix}`). Each has a `/ui` `createChatHook`. MCP Apps rendering ships only for React and Preact ([MCP Apps docs](https://github.com/TanStack/ai/blob/main/docs/mcp/apps.md); the [ai-octane 0.1.0 notes](https://github.com/TanStack/ai/releases/tag/%40tanstack/ai-octane%400.1.0) say "`./mcp-apps` subpath is not ported").

Related released features that are not "UI from the model":
- **Streaming structured output:** a `structured-output` part fills in progressively from partial JSON ([docs](https://tanstack.com/ai/latest/docs/structured-outputs/streaming), [blog 2026-05-14](https://tanstack.com/blog/streaming-structured-output)). You could stream a component tree this way, but your app would have to define the schema and the renderer.
- **Tool-call input streaming:** a `ToolCallPart` exposes the raw `arguments` while its state is `input-streaming`, and the parsed `input` from `input-complete` onward ([ToolCallPart](https://tanstack.com/ai/latest/docs/reference/interfaces/ToolCallPart)).

### Not released: `@tanstack/ai-generative-ui`

- **Where:** the `generative-ui` branch. On 2026-11-03 it was 30 commits ahead of `main` and 48 behind, with commits from 2026-10-14 to 2026-10-27 (`gh api repos/TanStack/ai/compare/main...generative-ui`). The branch `package.json` says `"name": "@tanstack/ai-generative-ui"`, `"version": "0.1.0"`, `"license": "MIT"`.
- **PRs:** [#1927](https://github.com/TanStack/ai/pull/1927) is OPEN, by jherr, last updated 2026-10-29. [#1838](https://github.com/TanStack/ai/pull/1838) was CLOSED and replaced by #1927. [#1896](https://github.com/TanStack/ai/pull/1896) is OPEN and adds an example-only `/openui` demo route.
- **What it does (PR #1927 body):** "`@tanstack/ai-generative-ui` is a new, experimental package for model-authored UI. During a `chat()` run the model calls a tool, the host renders the result inline, and external MCP hosts render the same UI over the MCP Apps standard (SEP-1865)." The pieces are:
  - `generativeUiArtifacts` chat middleware, which gives the model `create_artifact`, `revise_artifact`, `list_artifacts` and `read_artifact`.
  - A "Tier F" sandboxed-iframe runtime for `html-fragment` and `react-tsx` artifacts that the host builds.
  - `ui://genui/<id>@<rev>` addressing plus an MCP server adapter.
  - Live data sources (`useHostData()`).
  - An A2UI v0.9 inbound translator (`A2uiSurfaceStore` → `GenerativeUIRenderer`).
- **Branch doc** ([docs/generative-ui/index.md @ generative-ui](https://github.com/TanStack/ai/blob/generative-ui/docs/generative-ui/index.md)): "> **Experimental.** This package is a prototype of the Open Generative UI design. The API can change between releases."
- **Status:** not merged, not on npm, and no page on tanstack.com. Treat it as unavailable for planning.

## 2. Rendering tool calls and results in a React chat

**Message parts.** `useChat` returns `messages: UIMessage[]`, and each message carries `parts`. `MessagePart` is the union `TextPart | ImagePart | AudioPart | VideoPart | DocumentPart | ToolCallPart | ToolResultPart | ThinkingPart | ActivityPart | StructuredOutputPart | UIResourcePart | SubagentPart` ([reference](https://tanstack.com/ai/latest/docs/reference/type-aliases/MessagePart)).
- **`ToolCallPart`** (`type: 'tool-call'`) has the fields `id`, `name`, `arguments` (raw string), `input` (parsed), `output` ("Tool execution output (for client tools or after approval)"), `state`, `approval?: { id, needsApproval, approved? }` and `metadata` ([reference](https://tanstack.com/ai/latest/docs/reference/interfaces/ToolCallPart)). Its states are `awaiting-input`, `input-streaming`, `input-complete`, `approval-requested`, `approval-responded`, `complete` and `error` ([ToolCallState](https://github.com/TanStack/ai/blob/main/docs/reference/type-aliases/ToolCallState.md)).
- **`ToolResultPart`** (`type: 'tool-result'`) has the fields `toolCallId`, `content` (a string or content parts), `state`, `error?`, and `outcome?`, which is set when a call was cancelled or denied ([reference](https://github.com/TanStack/ai/blob/main/docs/reference/interfaces/ToolResultPart.md)).
- **`UIResourcePart`** (`type: 'ui-resource'`) has the fields `resource { uri, mimeType, text?, blob? }`, `toolCallId`, `toolName` and `serverId?` ([reference](https://tanstack.com/ai/latest/docs/reference/interfaces/UIResourcePart)).

**Typed headless factory (recommended in 1.0).** Call `createChatHook({ options, components, partsComponents, toolsComponents, interruptsComponents })` from `@tanstack/ai-react/ui` once, at module scope. Then `useAppChat({ threadId })` gives you `<chat.AppChat />`. Under `toolsComponents`, "`part.input` and `part.output` are typed from the tool schemas", and "The factory needs one entry for every tool in `chatOptions`" ([React Chat UI](https://tanstack.com/ai/latest/docs/ui/react); recipe: [Make a tool look right](https://tanstack.com/ai/latest/docs/ui/recipes/format-a-tool)). The docs example:

```tsx
toolsComponents: {
  getWeather: ({ part }) => part.state !== 'complete'
    ? <p>Looking up weather</p>
    : <p>{part.input?.city}: {part.output?.temperature}</p>,
},
```

A widget in its own file types its props with `ToolProps<typeof chatOptions, 'getWeather'>`. The factory ships no markup or style: "You supply every visible component. There is no default markup or style." ([React Chat UI](https://tanstack.com/ai/latest/docs/ui/react)).

**Client tools.** You share a `toolDefinition({ name, inputSchema, outputSchema })` between server and browser. The server passes the definition to `chat({ tools })`. The browser passes `def.client(fn)` to `useChat({ tools })`. "When the model calls it, the browser runs your `.client()` function and sends the result back. Then the model continues." The server must forward `parentRunId` and `resume` on the second request ([client tools](https://tanstack.com/ai/latest/docs/tools/client-tools)). The docs suggest client tools for "UI changes: show a notification, fill a form, open a panel" (same page).

**Approvals (`needsApproval`).** You set `needsApproval: true` on the tool definition. "The run pauses before the tool runs. Your UI shows the call with Approve and Deny buttons." On the client, `useChat` returns `interrupts`. You render the ones with `interrupt.kind === 'tool-approval'` (showing `interrupt.originalArgs`) and call `interrupt.resolveInterrupt(true|false)`, gated on `canResolve` and `resuming` ([tool approval](https://tanstack.com/ai/latest/docs/tools/tool-approval)). With `createChatHook`, the tool component instead gets an `interrupt` prop (`interrupt?.status === 'pending'`) ([React Chat UI](https://tanstack.com/ai/latest/docs/ui/react); recipe: [Ask before a tool runs](https://tanstack.com/ai/latest/docs/ui/recipes/tool-approval)). In 1.0, "`addToolApprovalResponse()` is gone. Resolve the `tool-approval` interrupt instead" ([1.0 blog](https://tanstack.com/blog/tanstack-ai-1-0)). Custom questions use `defineInterrupt` together with `interruptsComponents.generic` (same React doc).

- **Known open bug:** [#1924](https://github.com/TanStack/ai/issues/1924), opened 2026-10-27 against 1.0.0. MCP tools gated with `createMCPClient({ needsApproval })` arrive as `kind: 'generic'` interrupts, "so nothing shows up and the run just sits there". This matters only if Kyla's approvals come from MCP tools. It does not affect tools defined locally with `toolDefinition`.

**MCP Apps widgets.** Render `part.type === 'ui-resource'` with `<MCPAppResource part sandbox={{ url }} bridge? />` from `@tanstack/ai-react/mcp-apps`. You need the optional peer `@mcp-ui/client` and a sandbox proxy page on your own origin. Without a `bridge` the widget is display only. With `useMcpAppBridge` plus a `createMcpAppCallHandler` route it can call tools, send prompts and open links ([MCP Apps](https://tanstack.com/ai/latest/docs/mcp/apps)). The widget comes from an MCP server's `ui://` resource, not from free-form model output.

## 3. UI schemas the model can emit: json-render, A2UI and others

**Searches run on 2026-11-03.** GitHub code search of `TanStack/ai` (default branch) for `json-render`, `A2UI` and `a2ui` found 0 hits. `"generative UI"` also found 0 hits on `main`. Code search of `vercel-labs/json-render` and `a2ui-project/a2ui` for `"@tanstack/ai"` and `"TanStack AI"` found 0 hits. The tanstack.com docs tree on `main` has no generative-UI, json-render or A2UI page ([docs tree](https://github.com/TanStack/ai/tree/main/docs)).

| Project | TanStack AI integration | Project status | License |
|---|---|---|---|
| **json-render** (Vercel Labs) | **None.** No doc, guide or package on either side. json-render's README lists `@json-render/tanstack-start` ("TanStack Start renderer — full apps with routes, layouts, SSR, and head metadata"). That is TanStack Start, not TanStack AI. Its AI-stream transform targets the Vercel "AI SDK" (`@json-render/yaml`: "AI SDK transform") ([README](https://github.com/vercel-labs/json-render)) | "The Generative UI framework". v0.21.4 released 2026-11-01 ([releases](https://github.com/vercel-labs/json-render/releases)); `@json-render/core` and `@json-render/react` are both 0.21.4 on npm. Pre-1.0. Also ships `@json-render/mcp` ("MCP Apps integration") | Apache-2.0 ([LICENSE](https://github.com/vercel-labs/json-render/blob/main/LICENSE)) |
| **A2UI** (Google; repo now `a2ui-project/a2ui`, and `google/A2UI` redirects there) | **Unreleased only.** An inbound A2UI v0.9 translator is in open PR [#1927](https://github.com/TanStack/ai/pull/1927). The PR says it is "implemented clean-room from the A2UI spec (Apache 2.0)" and that "A2UI host detection is flagged off by default". "A docs/ guide for A2UI is a follow-up" (same PR) | "⚠️ Status: Early stage public preview … current production release is **v0.9.1** … The v1.0 specification is a release candidate, while v0.8 is legacy … Expect changes." ([README](https://github.com/a2ui-project/a2ui)). The README lists AG-UI as a transport. npm: `@a2ui/react` 0.15.0 and `@a2ui/web_core` 0.15.0 (2026-11-02) | Apache-2.0 (same README) |
| **MCP Apps** (`ui://` resources, MCP extension) | **Released.** In `@tanstack/ai` ≥0.38.0 and `@tanstack/ai-react` ≥0.16.0, now 1.0.x ([release](https://github.com/TanStack/ai/releases/tag/%40tanstack/ai-react%400.16.0); [docs](https://tanstack.com/ai/latest/docs/mcp/apps)) | The docs say it was "standardized on 2026-01-26" ([docs](https://github.com/TanStack/ai/blob/main/docs/mcp/apps.md)) | Unverified: I did not check the MCP Apps spec license. The renderer `@mcp-ui/client` is a third-party optional peer dependency |
| **AG-UI** | This is the wire protocol between server and client, not a UI schema. TanStack AI is "fully AG-UI compliant in both directions" ([blog](https://tanstack.com/blog/ag-ui-compliance)) | — | Unverified: I did not check the license |

Unverified: CopilotKit, Thesys "C1", OpenUI and other UI-schema projects. Code search found no TanStack AI integration with any of them, apart from the PR #1896 example, which calls its demo "Open Generative UI" and builds it on MCP Apps.

## 4. 2026 posts and release notes that read like "TanStack AI supports AI UI"

All quotes are verbatim. None of them say "generative UI".

- **"TanStack AI now fully speaks AG-UI"** (blog title, 2026-05-17, [link](https://tanstack.com/blog/ag-ui-compliance)). "**TanStack AI is now fully AG-UI compliant in both directions.**" AG-UI is "an open protocol for agent-to-frontend communication". This is the most likely source of "AI UI": it is a protocol, not generated UI.
- **MCP Apps release** (`@tanstack/ai` 0.38.0, `@tanstack/ai-react` 0.16.0, 2026-06-26, [release](https://github.com/TanStack/ai/releases/tag/%40tanstack/ai%400.38.0)): "feat: MCP Apps support — render interactive `ui://` widgets served by MCP servers … letting MCP server tools return interactive UI widgets that render in the chat."
- **TanStack AI Beta** (2026-06-09, [link](https://tanstack.com/blog/tanstack-ai-beta)): "stream typed objects as they're generated, not just tokens, so your UI can render structured results progressively". It also says: "**AG-UI is at its core.**"
- **Streaming structured output** (2026-05-14, [link](https://tanstack.com/blog/streaming-structured-output)): "partial UI previews and chat transcripts live side-by-side without conflict."
- **TanStack AI 1.0** (2026-10-23, [link](https://tanstack.com/blog/tanstack-ai-1-0)): "Typed, headless chat UI factories, with custom adapters for any framework." It also says "eight UI frameworks" and that "`useChat` works against a harness, with approvals".
- **TanStack AI RC** (2026-08-21, [link](https://tanstack.com/blog/tanstack-ai-rc)): "We adopted AG-UI as our official protocol".
- **Pre-2026, for context:** the alpha post (2025-12-04, [link](https://tanstack.com/blog/tanstack-ai-alpha-your-ai-your-way)) promised "**Headless chatbot UI components.** Think Radix, but for AI chat interfaces." Those packages (`ai-*-ui`) were deprecated by 1.0.

**Searches run.** I read all 84 posts in `TanStack/tanstack.com/src/blog` and checked every 2026 post for generative UI, A2UI, json-render, MCP App, ui-resource, createChatHook and component phrasing. I also scanned every 2026 `TanStack/ai` GitHub release body for generative, a2ui, json-render, mcp-apps, ui-resource, MCPAppResource and createChatHook. No release mentions generative UI, A2UI or json-render.

## Implications for Kyla (facts only)

- **Released today:** rich, *app-defined* React components per tool call, typed through `createChatHook`, plus approval UI and client tools. All of this is on stable 1.0.x.
- **Released, model-adjacent UI:** MCP Apps widgets from MCP servers, rendered in a sandboxed iframe.
- **Not released:** UI that the model authors (component trees or code). Using json-render or A2UI today means wiring it yourself, for example through a tool or a `structured-output` part rendered by your own component. TanStack AI has no official guide for this.
