import { useQuery } from "@rocicorp/zero/react";
import { createFileRoute, notFound, Outlet, redirect } from "@tanstack/react-router";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { WorkspaceSidebar } from "@/components/workspace-sidebar";
import { ZeroWorkspaceProvider } from "@/components/zero-workspace-provider";
import { getWorkspace } from "@/functions/workspaces";
import { getInitialZeroToken } from "@/functions/zero-token";
import { queries } from "@/zero/queries";

export const Route = createFileRoute("/_auth/w/$workspaceSlug")({
	beforeLoad: async ({ params }) => {
		const workspace = await getWorkspace({ data: params.workspaceSlug });
		if (!workspace) {
			throw notFound();
		}
		return { workspace };
	},
	loader: async () => {
		const tokenData = await getInitialZeroToken();
		if (!tokenData) {
			throw redirect({ to: "/sign-in" });
		}
		return { tokenData };
	},
	notFoundComponent: WorkspaceNotFound,
	component: WorkspaceShell,
});

function WorkspaceNotFound() {
	return (
		<main className="container mx-auto max-w-3xl px-4 py-8">
			<h1 className="font-bold text-2xl">Workspace not found</h1>
		</main>
	);
}

function WorkspaceShellContent({
	fallbackWorkspaceName,
	user,
	workspaceId,
	workspaceSlug,
}: {
	fallbackWorkspaceName: string;
	user: {
		displayUsername?: string | null;
		email: string;
		name: string;
		username?: string | null;
	};
	workspaceId: string;
	workspaceSlug: string;
}) {
	const [workspaceRow, workspaceResult] = useQuery(queries.workspaceBySlug({ slug: workspaceSlug }));

	if (workspaceResult.type === "complete" && !workspaceRow) {
		return <WorkspaceNotFound />;
	}

	return (
		<SidebarProvider>
			<WorkspaceSidebar
				fallbackWorkspaceName={fallbackWorkspaceName}
				user={user}
				workspaceId={workspaceId}
				workspaceSlug={workspaceSlug}
			/>
			<SidebarInset className="min-w-0">
				<Outlet />
			</SidebarInset>
		</SidebarProvider>
	);
}

function WorkspaceShell() {
	const { session, workspace } = Route.useRouteContext();
	const { tokenData } = Route.useLoaderData();

	return (
		<ZeroWorkspaceProvider
			initialExpiresAt={tokenData.expiresAt}
			initialToken={tokenData.token}
			userId={tokenData.userId}
			workspaceId={workspace.id}
			workspaceSlug={workspace.slug}
		>
			<WorkspaceShellContent
				fallbackWorkspaceName={workspace.name}
				user={session.user}
				workspaceId={workspace.id}
				workspaceSlug={workspace.slug}
			/>
		</ZeroWorkspaceProvider>
	);
}
