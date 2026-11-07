import { createFileRoute, redirect } from "@tanstack/react-router";

import { getHomeWorkspace } from "@/functions/workspaces";

export const Route = createFileRoute("/")({
	beforeLoad: async () => {
		const { signedIn, slug } = await getHomeWorkspace();
		if (!signedIn) {
			throw redirect({ to: "/sign-in" });
		}
		// Every sign-in gives the user a workspace; one removed from all of them still has account settings.
		if (!slug) {
			throw redirect({ to: "/account" });
		}
		throw redirect({ to: "/w/$workspaceSlug", params: { workspaceSlug: slug } });
	},
});
