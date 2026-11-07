import { createMiddleware } from "@tanstack/react-start";

import { auth } from "../services";

// Server functions called while one page renders share its request, so they share one session lookup.
const sessionsByRequest = new WeakMap<Request, ReturnType<typeof auth.api.getSession>>();

export const authMiddleware = createMiddleware().server(async ({ next, request }) => {
	let session = sessionsByRequest.get(request);
	if (!session) {
		session = auth.api.getSession({ headers: request.headers });
		sessionsByRequest.set(request, session);
	}
	return next({
		context: { session: await session },
	});
});
