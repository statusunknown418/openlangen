import { Link, useNavigate } from "@tanstack/react-router";

import { authClient } from "@/lib/auth-client";

export default function UserMenu() {
	const navigate = useNavigate();
	const { data: session, isPending } = authClient.useSession();

	function handleSignOut() {
		return authClient.signOut({
			fetchOptions: {
				onSuccess: () => navigate({ to: "/" }),
			},
		});
	}

	if (isPending) {
		return <span className="text-muted-foreground text-sm">Loading account...</span>;
	}

	if (!session) {
		return (
			<Link className="button button-outline" to="/login">
				Sign In
			</Link>
		);
	}

	return (
		<details className="relative">
			<summary className="button button-outline cursor-pointer list-none">{session.user.name}</summary>
			<div className="absolute top-full right-0 z-10 mt-2 min-w-56 rounded-md border bg-card p-3">
				<p className="font-medium text-sm">My Account</p>
				<p className="mt-1 break-all text-muted-foreground text-sm">{session.user.email}</p>
				<button className="mt-3 text-button text-destructive text-sm" onClick={handleSignOut} type="button">
					Sign Out
				</button>
			</div>
		</details>
	);
}
