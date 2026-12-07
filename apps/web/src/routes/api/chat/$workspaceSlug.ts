import { createKylaModel } from "@openlangen/kyla";
import { createFileRoute } from "@tanstack/react-router";
import { createRequestLogger } from "evlog";
import { useNitroHooks as getNitroHooks } from "nitro/app";
import { useRequest as getNitroRequest } from "nitro/context";
import { type ChatLog, createChatHandler } from "../../../chat/handler";
import { ENV } from "../../../env.server";
import { auth, db } from "../../../services";

const handleChat = createChatHandler({
	auth,
	db,
	kylaModel: createKylaModel({
		apiKey: ENV.AI_GATEWAY_API_KEY,
		model: ENV.KYLA_MODEL,
	}),
	maxIterations: ENV.KYLA_MAX_ITERATIONS,
	turnBudgetMs: ENV.KYLA_TURN_BUDGET_MS,
});

function createStreamingChatLog(request: Request): ChatLog {
	const { pathname } = new URL(request.url);
	const requestId = getNitroRequest().context?.requestId;
	const logger = createRequestLogger({
		method: request.method,
		path: pathname,
		requestId: typeof requestId === "string" ? requestId : undefined,
	});
	let flushed = false;

	return {
		set(fields) {
			logger.set(fields);
		},
		async flush(status) {
			if (flushed) {
				return;
			}
			flushed = true;
			logger.set({ status });
			const emitted = logger.emit();
			if (!emitted) {
				return;
			}
			try {
				await getNitroHooks().callHook("evlog:drain", {
					event: emitted,
					request: { method: request.method, path: pathname },
				});
			} catch {
				// Drain failures must never break the chat response.
			}
		},
	};
}

export const Route = createFileRoute("/api/chat/$workspaceSlug")({
	server: {
		handlers: {
			POST: ({ request }) => handleChat(request, createStreamingChatLog(request)),
		},
	},
});
