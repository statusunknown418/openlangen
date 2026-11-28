import { createFileRoute } from "@tanstack/react-router";
import { DealsBoard } from "@/components/deals-board";

export const Route = createFileRoute("/_auth/w/$workspaceSlug/deals")({
	head: () => ({
		meta: [{ title: "Deals | openlangen" }],
	}),
	component: DealsPage,
});

function DealsPage() {
	const { workspace } = Route.useRouteContext();
	return <DealsBoard workspaceId={workspace.id} workspaceSlug={workspace.slug} />;
}
