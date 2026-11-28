import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_auth/w/$workspaceSlug/")({
	beforeLoad: ({ params }) => {
		throw redirect({
			to: "/w/$workspaceSlug/deals",
			params: { workspaceSlug: params.workspaceSlug },
		});
	},
});
