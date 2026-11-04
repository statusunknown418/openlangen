# Kyla runs on TanStack AI, with background work on Hatchet

The build blueprint planned Kyla on the eve runtime (Vercel World). Kyla is instead one TanStack AI function with two hosts:
- the web app runs chat;
- Hatchet tasks run everything nobody watches live: sends, reply sorting, suggestions, research and the daily find loop.

Keeping one function gives Kyla and outside MCP agents a single tool catalog. TanStack AI's keyed adapters let workspaces bring their own model keys.

Hosted openlangen uses Hatchet Cloud at least until Launch, with our own worker on Fly.io. The worker connects out to Hatchet, so Hatchet never receives our code or environment variables. We rejected two alternatives:
- **Trigger.dev:** its terms ban using it to "prepare for sending" unsolicited promotional mail, and it leaked some customers' environment variables on Nov 1 2026.
- **Our own queue:** a managed engine gets us to revenue sooner.

Two rules follow from using Hatchet:
- Job payloads carry IDs only, because Hatchet's terms let it train models on customer content once that content is aggregated and de-identified.
- Each mailbox's daily limit is enforced in our own database, with Hatchet's per-mailbox rate limit only as a backstop. A run that a daily limit holds back would outlast Hatchet's scheduling timeout, which is 5 minutes by default.
