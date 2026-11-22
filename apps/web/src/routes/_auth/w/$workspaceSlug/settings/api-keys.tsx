import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useHydrated } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";

import { CreateApiKeyDialog } from "@/components/create-api-key-dialog";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toastManager } from "@/components/ui/toast";
import { type ApiKeySummary, workspaceKeysQuery } from "@/functions/api-keys";
import { authClient } from "@/lib/auth-client";

export const Route = createFileRoute("/_auth/w/$workspaceSlug/settings/api-keys")({
	loader: async ({ context: { queryClient, workspace, session } }) => {
		await queryClient.fetchQuery({ ...workspaceKeysQuery(workspace.id, session.user.id), staleTime: 0 });
	},
	component: ApiKeysPage,
});

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const columns = ["Name", "Key", "Created", "Last used", "Status", "Action"];

function LocalDate({ iso }: { iso: string }) {
	const hydrated = useHydrated();
	return <time dateTime={iso}>{hydrated ? dateFormat.format(new Date(iso)) : iso.split("T", 1)[0]}</time>;
}

function KeyRow({ entry }: { entry: ApiKeySummary }) {
	const { workspace, session } = Route.useRouteContext();
	const queryClient = useQueryClient();
	const { mutate, isPending, variables } = useMutation({
		mutationFn: async (next: boolean) => {
			const { error } = await authClient.apiKey.update({ configId: "workspace", keyId: entry.id, enabled: next });
			if (error) {
				throw new Error(error.message ?? "Could not update this API key.");
			}
		},
	});
	useEffect(() => () => toastManager.close(entry.id), [entry.id]);

	const toggle = useCallback(
		(next: boolean) => {
			toastManager.close(entry.id);
			mutate(next, {
				onSuccess() {
					queryClient.setQueryData(
						workspaceKeysQuery(workspace.id, session.user.id).queryKey,
						(keys) => keys?.map((key) => (key.id === entry.id ? { ...key, enabled: next } : key)) ?? keys
					);
					toastManager.add({
						id: entry.id,
						type: "success",
						title: next ? "Key enabled" : "Key disabled",
						description: entry.name,
						actionProps: { children: "Undo", onClick: () => toggle(!next) },
					});
				},
				onError(error) {
					toastManager.add({ id: entry.id, type: "error", title: "Key not updated", description: error.message });
				},
			});
		},
		[entry.id, entry.name, mutate, queryClient, workspace.id, session.user.id]
	);

	const enabled = isPending ? variables : entry.enabled;
	const handleToggle = useCallback(() => toggle(!enabled), [toggle, enabled]);
	const action = enabled ? "Disable" : "Enable";
	return (
		<TableRow>
			<TableHead className="text-foreground" scope="row">
				{entry.name}
			</TableHead>
			<TableCell className="font-mono">{entry.start}…</TableCell>
			<TableCell>
				<LocalDate iso={entry.createdAt} />
			</TableCell>
			<TableCell>{entry.lastUsed ? <LocalDate iso={entry.lastUsed} /> : "Never"}</TableCell>
			<TableCell>{enabled ? "Enabled" : "Disabled"}</TableCell>
			<TableCell>
				<Button
					aria-label={`${action} key ${entry.name}`}
					disabled={isPending}
					onClick={handleToggle}
					size="sm"
					variant="outline"
				>
					{action}
				</Button>
			</TableCell>
		</TableRow>
	);
}

function ApiKeysPage() {
	const { workspace, session } = Route.useRouteContext();
	const queryClient = useQueryClient();
	const query = workspaceKeysQuery(workspace.id, session.user.id);
	const { data: keys } = useSuspenseQuery(query);

	const handleCreated = useCallback(async () => {
		try {
			await queryClient.invalidateQueries(
				{ queryKey: workspaceKeysQuery(workspace.id, session.user.id).queryKey },
				{ throwOnError: true }
			);
		} catch {
			toastManager.add({ type: "error", title: "API key created. Reload to refresh the list." });
		}
	}, [queryClient, workspace.id, session.user.id]);

	return (
		<main className="container mx-auto flex min-w-0 max-w-5xl flex-col gap-6 px-4 py-8">
			<header className="flex flex-wrap items-center justify-between gap-4">
				<h1 className="font-bold text-2xl">API keys</h1>
				{keys ? (
					<CreateApiKeyDialog
						key={`${workspace.id}:${session.user.id}`}
						onCreated={handleCreated}
						workspaceId={workspace.id}
					/>
				) : null}
			</header>
			{keys === null && <p>Only admins can manage API keys.</p>}
			{keys?.length === 0 && <p>No API keys yet.</p>}
			{keys && keys.length > 0 && (
				<Table aria-label="Workspace API keys">
					<TableHeader>
						<TableRow>
							{columns.map((column) => (
								<TableHead key={column} scope="col">
									{column}
								</TableHead>
							))}
						</TableRow>
					</TableHeader>
					<TableBody>
						{keys.map((entry) => (
							<KeyRow entry={entry} key={entry.id} />
						))}
					</TableBody>
				</Table>
			)}
		</main>
	);
}
