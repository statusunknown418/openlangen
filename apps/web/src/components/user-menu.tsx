import { Link, useNavigate } from "@tanstack/react-router";

import { authClient, displayName } from "@/lib/auth-client";

export default function UserMenu() {
	const navigate = useNavigate();
	const { data: session, isPending } = authClient.useSession();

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
			<Link className="button button-outline" to="/sign-in">
				Sign in
			</Link>
		);
	}

	return (
		<details className="relative">
			<summary className="button button-outline cursor-pointer list-none">{displayName(session.user)}</summary>
			<div className="absolute top-full right-0 z-10 mt-2 grid min-w-56 gap-3 rounded-md border bg-card p-3">
				<p className="break-all text-muted-foreground text-sm">{session.user.email}</p>
				<Link className="text-button text-sm" to="/account">
					Account settings
				</Link>
				<button className="text-left text-button text-destructive text-sm" onClick={handleSignOut} type="button">
					Sign out
				</button>
			</div>
		</details>
	);
}
