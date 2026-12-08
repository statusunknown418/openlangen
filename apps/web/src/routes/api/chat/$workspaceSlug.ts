import { createKylaModel } from "@openlangen/kyla";
import { createFileRoute } from "@tanstack/react-router";
import { waitUntil } from "@vercel/functions";
import { createRequestLogger } from "evlog";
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
	waitUntil,
});

function createStreamingChatLog(request: Request): ChatLog {
	const { pathname } = new URL(request.url);
	const requestId = getNitroRequest().context?.requestId;
	const logger = createRequestLogger({
		method: request.method,
		path: pathname,
		requestId: typeof requestId === "string" ? requestId : undefined,
		waitUntil,
	});
	let flushed = false;

	return {
		set(fields) {
			logger.set(fields);
		},
		flush(status) {
			if (flushed) {
				return;
			}
			flushed = true;
			logger.set({ status });
			logger.emit();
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
