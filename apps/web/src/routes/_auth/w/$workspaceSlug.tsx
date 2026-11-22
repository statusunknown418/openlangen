import { createFileRoute, Link, notFound } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { getPayment } from "@/functions/get-payment";
import { getWorkspace } from "@/functions/workspaces";
import { authClient, displayName } from "@/lib/auth-client";

// "POC · Deals board on Zero" turns this route into the app shell and replaces this content.
export const Route = createFileRoute("/_auth/w/$workspaceSlug")({
	loader: async ({ params }) => {
		const [workspace, payment] = await Promise.all([getWorkspace({ data: params.workspaceSlug }), getPayment()]);
		if (!workspace) {
			throw notFound();
		}
		return { workspace, ...payment };
	},
	notFoundComponent: WorkspaceNotFound,
	component: WorkspacePage,
});

function WorkspaceNotFound() {
	return (
		<main className="container mx-auto max-w-3xl px-4 py-8">
			<h1 className="font-bold text-2xl">Workspace not found</h1>
		</main>
	);
}

async function handlePortal() {
	await authClient.customer.portal();
}

async function handleUpgrade() {
	await authClient.checkout({ slug: "pro" });
}

function WorkspacePage() {
	const { session } = Route.useRouteContext();
	const { workspace, billingEnabled, hasProSubscription } = Route.useLoaderData();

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
