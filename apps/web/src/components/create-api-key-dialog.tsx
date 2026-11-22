import type { SubmitEvent } from "react";
import { useCallback, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogPanel,
	DialogPopup,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { client } from "@/utils/orpc";

// apiKeys.create's limit: the API key plugin's default maximum.
const NAME_MAX_LENGTH = 32;

function focusSecret(input: HTMLInputElement | null) {
	input?.focus();
}

function SecretPanel({ secret }: { secret: string }) {
	const id = useId();
	const [notice, setNotice] = useState("");

	const handleCopy = useCallback(async () => {
		try {
			await navigator.clipboard.writeText(secret);
			setNotice("Copied");
		} catch {
			setNotice("Could not copy. Select the API key and copy it manually.");
		}
	}, [secret]);

	return (
		<>
			<DialogHeader>
				<DialogTitle>API key created</DialogTitle>
				<DialogDescription id={`${id}-warning`}>
					Copy this key now. You won't be able to see it again.
				</DialogDescription>
			</DialogHeader>
			<DialogPanel className="grid gap-2">
				<Label htmlFor={id}>API key</Label>
				<Input
					aria-describedby={`${id}-warning`}
					autoComplete="off"
					className="font-mono"
					id={id}
					readOnly
					ref={focusSecret}
					spellCheck={false}
					value={secret}
				/>
				<p className="min-h-5 text-sm" role="status">
					{notice}
				</p>
			</DialogPanel>
			<DialogFooter>
				<Button onClick={handleCopy} variant="outline">
					Copy
				</Button>
				<DialogClose render={<Button />}>Done</DialogClose>
			</DialogFooter>
		</>
	);
}

export function CreateApiKeyDialog({ workspaceId, onCreated }: { workspaceId: string; onCreated: () => void }) {
	const nameId = useId();
	const [open, setOpen] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState("");
	const [secret, setSecret] = useState<string | null>(null);

	const handleOpenChange = useCallback(
		(next: boolean) => {
			if (pending) {
				return;
			}
			setOpen(next);
			setError("");
			setSecret(null);
		},
		[pending]
	);

	const handleSubmit = useCallback(
		async (event: SubmitEvent<HTMLFormElement>) => {
			event.preventDefault();
			const fields = new FormData(event.currentTarget);
			const name = String(fields.get("name") ?? "").trim();
			if (!name) {
				setError("Enter a name for the API key.");
				return;
			}
			setPending(true);
			setError("");
			try {
				// Do not put this response in a mutation cache. Closing the dialog drops the only copy.
				const result = await client.apiKeys.create({
					workspaceId,
					name,
					access: fields.get("access") === "read_and_move" ? "read_and_move" : "read",
				});
				setSecret(result.secret);
				onCreated();
			} catch (cause) {
				setError(cause instanceof Error ? cause.message : "Could not create API key.");
			} finally {
				setPending(false);
			}
		},
		[workspaceId, onCreated]
	);

	const handleNameInvalid = useCallback(
		() => setError(`Enter a name between 1 and ${NAME_MAX_LENGTH} characters.`),
		[]
	);

	return (
		<Dialog onOpenChange={handleOpenChange} open={open}>
			<DialogTrigger render={<Button />}>Create API key</DialogTrigger>
			<DialogPopup showCloseButton={false}>
				{secret ? (
					<SecretPanel secret={secret} />
				) : (
					<form onSubmit={handleSubmit}>
						<DialogHeader>
							<DialogTitle>Create API key</DialogTitle>
						</DialogHeader>
						<DialogPanel className="grid gap-4">
							<div className="grid gap-2">
								<Label htmlFor={nameId}>Name</Label>
								<Input
									autoComplete="off"
									id={nameId}
									maxLength={NAME_MAX_LENGTH}
									minLength={1}
									name="name"
									onInvalid={handleNameInvalid}
									required
								/>
							</div>
							<fieldset className="grid gap-3">
								<legend className="mb-2 font-medium text-sm">Access</legend>
								<Label>
									<input defaultChecked name="access" type="radio" value="read" />
									Read deals
								</Label>
								<Label>
									<input name="access" type="radio" value="read_and_move" />
									Read and move deals
								</Label>
							</fieldset>
							<p className="text-destructive text-sm empty:hidden" role="alert">
								{error}
							</p>
						</DialogPanel>
						<DialogFooter>
							<DialogClose disabled={pending} render={<Button variant="outline" />}>
								Cancel
							</DialogClose>
							<Button disabled={pending} type="submit">
								Create
							</Button>
						</DialogFooter>
					</form>
				)}
			</DialogPopup>
		</Dialog>
	);
}
