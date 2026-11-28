import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { auth } from "@/services";
import { signZeroToken } from "@/zero/handlers";

/** Mints the initial Zero JWT on shell load using an uncached session read. */
export const getInitialZeroToken = createServerFn({ method: "GET" }).handler(async () => {
	const session = await auth.api.getSession({
		headers: getRequestHeaders(),
		query: { disableCookieCache: true },
	});
	if (!session) {
		return null;
	}
	const minted = await signZeroToken(auth, session.user.id);
	return { ...minted, userId: session.user.id };
});
