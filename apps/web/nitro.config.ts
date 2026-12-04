import evlog from "evlog/nitro/v3";
import { defineConfig } from "nitro";

export default defineConfig({
	serverDir: "./server",
	experimental: {
		asyncContext: true,
	},
	modules: [
		evlog({
			env: { service: "openlangen-web" },
			// Streaming chat flushes its wide event after the SSE run completes so
			// kyla.first_text_ms, model_calls, durationMs, and outcome are recorded.
			exclude: ["/api/chat/**"],
		}),
	],
});
