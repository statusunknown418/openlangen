import type { SubmitEvent } from "react";
import { useId, useState } from "react";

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

function focusSecret(input: HTMLInputElement | null) {
	input?.focus();
}

function SecretPanel({ secret }: { secret: string }) {
	const id = useId();
	const [notice, setNotice] = useState("");

	async function copy() {
		try {
			await navigator.clipboard.writeText(secret);
			setNotice("Copied");
		} catch {
			setNotice("Could not copy. Select the API key and copy it manually.");
		}
	}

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
				<Button onClick={copy} variant="outline">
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

	function changeOpen(next: boolean) {
		if (pending) {
			return;
		}
		setOpen(next);
		setError("");
		setSecret(null);
	}

	async function create(event: SubmitEvent<HTMLFormElement>) {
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
	}

	return (
		<Dialog onOpenChange={changeOpen} open={open}>
			<DialogTrigger render={<Button />}>Create API key</DialogTrigger>
			<DialogPopup showCloseButton={false}>
				{secret ? (
					<SecretPanel secret={secret} />
				) : (
					<form onSubmit={create}>
						<DialogHeader>
							<DialogTitle>Create API key</DialogTitle>
						</DialogHeader>
						<DialogPanel className="grid gap-4">
							<div className="grid gap-2">
								<Label htmlFor={nameId}>Name</Label>
								<Input
									autoComplete="off"
									id={nameId}
									maxLength={32}
									minLength={1}
									name="name"
									onInvalid={() => setError("Enter a name between 1 and 32 characters.")}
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
