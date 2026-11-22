import { Link, useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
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
			<Button render={<Link to="/sign-in" />} variant="outline">
				Sign in
			</Button>
		);
	}

	return (
		<details className="relative">
			<Button render={<summary />} variant="outline">
				{displayName(session.user)}
			</Button>
			<div className="absolute top-full right-0 z-10 mt-2 grid min-w-56 gap-3 rounded-md border bg-card p-3">
				<p className="break-all text-muted-foreground text-sm">{session.user.email}</p>
				<Button render={<Link to="/account" />} variant="link">
					Account settings
				</Button>
				<Button onClick={handleSignOut} variant="destructive-outline">
					Sign out
				</Button>
			</div>
		</details>
	);
}
