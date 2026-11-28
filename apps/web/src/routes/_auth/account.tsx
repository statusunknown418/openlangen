import { createFileRoute, Link } from "@tanstack/react-router";
import { type ChangeEvent, type SubmitEvent, useCallback, useState } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const TOO_MANY_REQUESTS = 429;
const USERNAME_TAKEN = "That username is taken. Try another one.";
const PASSKEY_NOT_ADDED = "Passkey not added.";

export const Route = createFileRoute("/_auth/account")({
	component: AccountPage,
});

function AccountPage() {
	const { session } = Route.useRouteContext();

	return (
		<main className="container mx-auto grid max-w-3xl gap-8 px-4 py-8">
			<div className="flex items-center justify-between gap-4">
				<h1 className="font-bold text-2xl">Account settings</h1>
				<Button render={<Link to="/" />} size="sm" variant="outline">
					Back to workspace
				</Button>
			</div>
			<UsernameSection current={session.user.username ?? null} initial={session.user.displayUsername ?? ""} />
			<PasskeysSection />
		</main>
	);
}

function usernameError(error: { code?: string; status: number }): string {
	if (error.status === TOO_MANY_REQUESTS) {
		return "Too many tries. Wait a minute and try again.";
	}
	switch (error.code) {
		case "USERNAME_IS_ALREADY_TAKEN":
			return USERNAME_TAKEN;
		case "USERNAME_TOO_SHORT":
		case "USERNAME_TOO_LONG":
		case "INVALID_USERNAME":
			return "Use 3 to 30 letters, numbers, underscores, dots or #.";
		default:
			return "The username wasn't saved. Try again.";
	}
}

async function saveUsername(wanted: string, current: string | null): Promise<string | null> {
	// The user's own username reads as taken, so only check a different one.
	if (wanted.toLowerCase() !== current) {
		const { data, error: checkError } = await authClient.isUsernameAvailable({ username: wanted });
		if (checkError) {
			return usernameError(checkError);
		}
		if (!data.available) {
			return USERNAME_TAKEN;
		}
	}
	const { error: updateError } = await authClient.updateUser({ username: wanted, displayUsername: wanted });
	return updateError ? usernameError(updateError) : null;
}

function UsernameSection({ initial, current }: { current: string | null; initial: string }) {
	const [username, setUsername] = useState(initial);
	const [error, setError] = useState<string | null>(null);
	const [saved, setSaved] = useState(false);
	const [pending, setPending] = useState(false);

	const handleUsernameChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		setUsername(event.currentTarget.value);
	}, []);

	const handleSubmit = useCallback(
		async (event: SubmitEvent<HTMLFormElement>) => {
			event.preventDefault();
			setPending(true);
			setError(null);
			setSaved(false);
			const failure = await saveUsername(username.trim(), current);
			setPending(false);
			setError(failure);
			setSaved(!failure);
		},
		[username, current]
	);

	return (
		<section aria-labelledby="username-heading" className="grid gap-3">
			<h2 className="font-medium text-lg" id="username-heading">
				Username
			</h2>
			<p className="text-muted-foreground text-sm">Works in place of your email when you sign in.</p>
			<form className="grid gap-3" onSubmit={handleSubmit}>
				<div className="grid gap-2">
					<label htmlFor="username">Username</label>
					<input
						aria-describedby="username-error"
						autoComplete="username"
						id="username"
						name="username"
						onChange={handleUsernameChange}
						required
						value={username}
					/>
				</div>
				<Button className="w-fit" disabled={pending} type="submit">
					{pending ? "Saving…" : "Save"}
				</Button>
			</form>
			<div className="text-destructive text-sm" id="username-error" role="alert">
				{error}
			</div>
			<div className="text-sm" role="status">
				{saved ? "Saved" : null}
			</div>
		</section>
	);
}

const addedOn = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

function PasskeysSection() {
	const passkeys = authClient.useListPasskeys();
	const [name, setName] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	const handleNameChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		setName(event.currentTarget.value);
	}, []);

	const handleSubmit = useCallback(
		async (event: SubmitEvent<HTMLFormElement>) => {
			event.preventDefault();
			setPending(true);
			setError(null);
			const result = await authClient.passkey.addPasskey({ name: name.trim() || undefined });
			setPending(false);
			if (result?.error) {
				setError(PASSKEY_NOT_ADDED);
				return;
			}
			setName("");
		},
		[name]
	);

	return (
		<section aria-labelledby="passkeys-heading" className="grid gap-3">
			<h2 className="font-medium text-lg" id="passkeys-heading">
				Passkeys
			</h2>
			<form className="grid gap-3" onSubmit={handleSubmit}>
				<div className="grid gap-2">
					<label htmlFor="passkey-name">Passkey name</label>
					<input id="passkey-name" name="passkey-name" onChange={handleNameChange} value={name} />
				</div>
				<Button className="w-fit" disabled={pending} type="submit">
					{pending ? "Adding…" : "Add a passkey"}
				</Button>
			</form>
			<div className="text-destructive text-sm" role="alert">
				{error}
			</div>
			{passkeys.data?.length ? (
				<ul aria-label="Your passkeys" className="grid gap-1 text-sm">
					{passkeys.data.map((passkey) => (
						<li key={passkey.id}>
							{passkey.name || "Passkey"}, added {addedOn.format(new Date(passkey.createdAt))}
						</li>
					))}
				</ul>
			) : (
				<p className="text-muted-foreground text-sm">{passkeys.isPending ? "Loading passkeys…" : "No passkeys yet."}</p>
			)}
		</section>
	);
}
