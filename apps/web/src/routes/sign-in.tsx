import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { type SubmitEvent, useEffect, useRef, useState } from "react";

import { getUser } from "@/functions/get-user";
import { authClient } from "@/lib/auth-client";

const GOOGLE_FAILED = "Google sign-in didn't work. Try again or use a code.";
const PASSKEY_FAILED = "Passkey sign-in didn't work. Try again or use a code.";
const CODE_LENGTH = 6;
const TOO_MANY_REQUESTS = 429;

export const Route = createFileRoute("/sign-in")({
	validateSearch: (search: Record<string, unknown>): { error?: string } =>
		typeof search.error === "string" ? { error: search.error } : {},
	beforeLoad: async () => {
		if (await getUser()) {
			throw redirect({ to: "/" });
		}
	},
	component: SignInScreen,
});

function errorMessage(error: { code?: string; status: number }): string {
	if (error.status === TOO_MANY_REQUESTS) {
		return "Too many tries. Wait a minute and try again.";
	}
	switch (error.code) {
		case "INVALID_OTP":
			return "That code didn't work. Check it or send a new one.";
		case "TOO_MANY_ATTEMPTS":
		case "OTP_EXPIRED":
			return "This code can't be used anymore. Send a new code.";
		case "INVALID_EMAIL":
			return "That email doesn't look right. Check it and try again.";
		default:
			return "Something went wrong. Try again.";
	}
}

function SignInScreen() {
	const search = Route.useSearch();
	const navigate = useNavigate();
	const [identifier, setIdentifier] = useState("");
	const [sentTo, setSentTo] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(search.error ? GOOGLE_FAILED : null);
	const [notice, setNotice] = useState<string | null>(null);
	const [pending, setPending] = useState(false);

	async function sendCode(to: string): Promise<boolean> {
		setPending(true);
		setError(null);
		setNotice(null);
		const { error: sendError } = await authClient.emailOtp.sendVerificationOtp({ email: to, type: "sign-in" });
		setPending(false);
		if (sendError) {
			setError(errorMessage(sendError));
			return false;
		}
		return true;
	}

	async function handleIdentifier(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		const to = identifier.trim();
		if (await sendCode(to)) {
			setSentTo(to);
		}
	}

	async function handleResend() {
		if (sentTo && (await sendCode(sentTo))) {
			setNotice("We sent a new code.");
		}
	}

	async function handleCode(code: string) {
		if (!sentTo) {
			return;
		}
		setPending(true);
		setError(null);
		setNotice(null);
		const { error: signInError } = await authClient.signIn.emailOtp({ email: sentTo, otp: code });
		if (signInError) {
			setPending(false);
			setError(errorMessage(signInError));
			return;
		}
		await navigate({ to: "/" });
	}

	async function handleGoogle() {
		setPending(true);
		setError(null);
		// On failure Better Auth returns here with `?error=…`.
		const { error: googleError } = await authClient.signIn.social({
			provider: "google",
			callbackURL: "/",
			errorCallbackURL: "/sign-in",
		});
		if (googleError) {
			setPending(false);
			setError(GOOGLE_FAILED);
		}
	}

	async function handlePasskey() {
		setPending(true);
		setError(null);
		const { error: passkeyError } = await authClient.signIn.passkey();
		if (passkeyError) {
			setPending(false);
			setError(PASSKEY_FAILED);
			return;
		}
		await navigate({ to: "/" });
	}

	function handleChangeIdentifier() {
		setSentTo(null);
		setError(null);
		setNotice(null);
	}

	return (
		<main className="mx-auto mt-10 grid w-full max-w-md gap-6 p-6">
			<h1 className="text-center font-bold text-3xl">Sign in to openlangen</h1>

			{sentTo ? (
				<CodeStep
					onChangeIdentifier={handleChangeIdentifier}
					onResend={handleResend}
					onSubmit={handleCode}
					pending={pending}
					sentTo={sentTo}
				/>
			) : (
				<form className="grid gap-4" onSubmit={handleIdentifier}>
					<div className="grid gap-2">
						<label htmlFor="identifier">Email or username</label>
						<input
							autoComplete="username"
							id="identifier"
							name="identifier"
							onChange={(event) => setIdentifier(event.target.value)}
							required
							value={identifier}
						/>
					</div>
					<button className="button w-full" disabled={pending} type="submit">
						{pending ? "Sending…" : "Send code"}
					</button>
				</form>
			)}

			<div className="text-destructive text-sm" role="alert">
				{error}
			</div>
			<div className="text-muted-foreground text-sm" role="status">
				{notice}
			</div>

			{sentTo ? null : (
				<div className="grid gap-2">
					<button className="button button-outline w-full" disabled={pending} onClick={handleGoogle} type="button">
						Continue with Google
					</button>
					<button className="button button-outline w-full" disabled={pending} onClick={handlePasskey} type="button">
						Sign in with a passkey
					</button>
				</div>
			)}
		</main>
	);
}

function CodeStep({
	sentTo,
	pending,
	onSubmit,
	onResend,
	onChangeIdentifier,
}: {
	onChangeIdentifier: () => void;
	onResend: () => void;
	onSubmit: (code: string) => void;
	pending: boolean;
	sentTo: string;
}) {
	const [code, setCode] = useState("");
	const codeInput = useRef<HTMLInputElement>(null);

	useEffect(() => {
		codeInput.current?.focus();
	}, []);

	function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		onSubmit(code);
	}

	return (
		<form className="grid gap-4" onSubmit={handleSubmit}>
			<p className="text-sm">
				{sentTo.includes("@")
					? `We sent a code to ${sentTo}.`
					: `If ${sentTo} has an account, we sent a code to its email.`}
			</p>
			<div className="grid gap-2">
				<label htmlFor="code">Code</label>
				<input
					autoComplete="one-time-code"
					id="code"
					inputMode="numeric"
					maxLength={CODE_LENGTH}
					name="code"
					onChange={(event) => setCode(event.target.value)}
					pattern={`[0-9]{${CODE_LENGTH}}`}
					ref={codeInput}
					required
					value={code}
				/>
			</div>
			<button className="button w-full" disabled={pending} type="submit">
				{pending ? "Signing in…" : "Sign in"}
			</button>
			<button className="button button-outline w-full" disabled={pending} onClick={onResend} type="button">
				Send a new code
			</button>
			<button className="text-button text-sm" onClick={onChangeIdentifier} type="button">
				Use a different email or username
			</button>
		</form>
	);
}
