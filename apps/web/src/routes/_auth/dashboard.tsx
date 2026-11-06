import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { authClient } from "@/lib/auth-client";
import { orpc } from "@/utils/orpc";

export const Route = createFileRoute("/_auth/dashboard")({
	component: RouteComponent,
});

async function handlePortal() {
	await authClient.customer.portal();
}

async function handleUpgrade() {
	await authClient.checkout({ slug: "pro" });
}

function RouteComponent() {
	const { session, billingEnabled, hasProSubscription } = Route.useRouteContext();

	const privateData = useQuery(orpc.privateData.queryOptions());

	return (
		<div>
			<h1>Dashboard</h1>
			<p>Welcome {session?.user.name}</p>
			<p>API: {privateData.data?.message}</p>
			{billingEnabled ? (
				<>
					<p>Plan: {hasProSubscription ? "Pro" : "Free"}</p>
					{hasProSubscription ? (
						<button className="button" onClick={handlePortal} type="button">
							Manage Subscription
						</button>
					) : (
						<button className="button" onClick={handleUpgrade} type="button">
							Upgrade to Pro
						</button>
					)}
				</>
			) : null}
		</div>
	);
}
