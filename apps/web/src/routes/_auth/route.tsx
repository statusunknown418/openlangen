import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { getPayment } from "@/functions/get-payment";
import { getUser } from "@/functions/get-user";

export const Route = createFileRoute("/_auth")({
	component: AuthLayout,
	beforeLoad: async () => {
		const session = await getUser();
		if (!session) {
			throw redirect({
				to: "/login",
			});
		}
		const { billingEnabled, hasProSubscription } = await getPayment();

		return { session, billingEnabled, hasProSubscription };
	},
	loader: ({ context }) => {
		if (!context.session) {
			throw redirect({
				to: "/login",
			});
		}
	},
});

function AuthLayout() {
	return <Outlet />;
}
