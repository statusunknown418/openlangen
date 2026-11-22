import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";

import { getWorkspace } from "@/functions/workspaces";

export const Route = createFileRoute("/_auth/w/$workspaceSlug")({
	beforeLoad: async ({ params }) => {
		const workspace = await getWorkspace({ data: params.workspaceSlug });
		if (!workspace) {
			throw notFound();
		}
		return { workspace };
	},
	notFoundComponent: WorkspaceNotFound,
	component: Outlet,
});

function WorkspaceNotFound() {
	return (
		<main className="container mx-auto max-w-3xl px-4 py-8">
			<h1 className="font-bold text-2xl">Workspace not found</h1>
		</main>
	);
}
