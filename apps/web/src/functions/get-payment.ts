import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";

import { authClient } from "@/lib/auth-client";
import { authMiddleware } from "@/middleware/auth";
import { billingEnabled } from "@/services";

export const getPayment = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.handler(async () => {
		if (!billingEnabled) {
			return { billingEnabled, hasProSubscription: false };
		}
		const { data: customerState } = await authClient.customer.state({
			fetchOptions: {
				headers: getRequestHeaders(),
			},
		});
		return { billingEnabled, hasProSubscription: (customerState?.active_subscriptions.length ?? 0) > 0 };
	});
