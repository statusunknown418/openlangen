import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuLinkItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import { getHomeWorkspace } from "@/functions/workspaces";
import { authClient, displayName } from "@/lib/auth-client";

export default function UserMenu() {
	const navigate = useNavigate();
	const { data: session, isPending } = authClient.useSession();
	const workspaceSlug = useParams({
		from: "/_auth/w/$workspaceSlug",
		shouldThrow: false,
		select: (params) => params.workspaceSlug,
	});
	const { data: home } = useQuery({
		queryKey: ["home-workspace", session?.user.id],
		queryFn: () => getHomeWorkspace(),
		enabled: Boolean(session && !workspaceSlug),
	});
	const slug = workspaceSlug ?? home?.slug;

	function handleSignOut() {
		return authClient.signOut({
			fetchOptions: {
				onSuccess: () => navigate({ to: "/sign-in" }),
			},
		});
	}

	if (isPending) {
		return <span className="text-muted-foreground text-sm">Loading account...</span>;
	}

	if (!session) {
		return (
			<Button render={<Link to="/sign-in" />} variant="outline">
				Sign in
			</Button>
		);
	}

	return (
		<Menu>
			<MenuTrigger aria-label={`User menu for ${displayName(session.user)}`} render={<Button variant="outline" />}>
				{displayName(session.user)}
			</MenuTrigger>
			<MenuPopup align="end">
				<MenuGroup>
					<MenuGroupLabel>{session.user.email}</MenuGroupLabel>
					<MenuLinkItem render={<Link to="/account" />}>Account settings</MenuLinkItem>
					{slug ? (
						<MenuLinkItem render={<Link params={{ workspaceSlug: slug }} to="/w/$workspaceSlug/settings/api-keys" />}>
							API keys
						</MenuLinkItem>
					) : null}
					<MenuItem onClick={handleSignOut} variant="destructive">
						Sign out
					</MenuItem>
				</MenuGroup>
			</MenuPopup>
		</Menu>
	);
}
