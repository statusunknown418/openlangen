import { createFileRoute, Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { getPayment } from "@/functions/get-payment";
import { authClient, displayName } from "@/lib/auth-client";

export const Route = createFileRoute("/_auth/w/$workspaceSlug/")({
	loader: () => getPayment(),
	component: WorkspacePage,
});

async function handlePortal() {
	await authClient.customer.portal();
}

async function handleUpgrade() {
	await authClient.checkout({ slug: "pro" });
}

function WorkspacePage() {
	const { session, workspace } = Route.useRouteContext();
	const { billingEnabled, hasProSubscription } = Route.useLoaderData();

	return (
		<main className="container mx-auto grid max-w-3xl gap-4 px-4 py-8">
			<h1 className="font-bold text-2xl">{workspace.name}</h1>
			<p>Signed in as {displayName(session.user)}</p>
			<p>
				<Button render={<Link to="/account" />} variant="link">
					Account settings
				</Button>
			</p>
			{billingEnabled ? (
				<section aria-label="Plan" className="grid gap-2">
					<p>Plan: {hasProSubscription ? "Pro" : "Free"}</p>
					{hasProSubscription ? (
						<Button className="w-fit" onClick={handlePortal}>
							Manage subscription
						</Button>
					) : (
						<Button className="w-fit" onClick={handleUpgrade}>
							Upgrade to Pro
						</Button>
					)}
				</section>
			) : null}
		</main>
	);
}
