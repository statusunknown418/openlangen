import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import type { Context } from "./context";
import { appRouter } from "./routers/index";

const handler = new RPCHandler(appRouter, {
	interceptors: [
		onError((error) => {
			console.error(error);
		}),
	],
});

export async function handleRpc(request: Request, context: Context): Promise<Response> {
	const result = await handler.handle(request, { prefix: "/api/rpc", context });
	return result.response ?? new Response("Not found", { status: 404 });
}
