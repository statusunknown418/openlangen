import { newId } from "@openlangen/id";
import { useQuery, useZero } from "@rocicorp/zero/react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronsUpDown, Coins, Kanban, LogOut, Settings, User } from "lucide-react";
import { type ChangeEvent, type KeyboardEvent, type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuLinkItem, MenuPopup, MenuTrigger } from "@/components/ui/menu";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui/sidebar";
import { toastManager } from "@/components/ui/toast";
import { authClient, displayName } from "@/lib/auth-client";
import { formatCredits } from "@/lib/money";
import { mutators } from "@/zero/mutators";
import { dealsModuleLabel, queries } from "@/zero/queries";

const MAX_LABEL_LENGTH = 40;
const RENAME_FALLBACK_ERROR = "You don't have permission to rename modules in this workspace.";

async function reportRenameFailure(serverResult: Promise<{ type: string; error?: { message?: string } }>) {
	try {
		const result = await serverResult;
		if (result.type === "error") {
			toastManager.add({
				type: "error",
				title: result.error?.message || RENAME_FALLBACK_ERROR,
			});
		}
	} catch {
		toastManager.add({ type: "error", title: "Couldn't save your change. Try again." });
	}
}

interface WorkspaceSidebarProps {
	fallbackWorkspaceName: string;
	user: {
		displayUsername?: string | null;
		email: string;
		name: string;
		username?: string | null;
	};
	workspaceId: string;
	workspaceSlug: string;
}

export function WorkspaceSidebar({ fallbackWorkspaceName, user, workspaceId, workspaceSlug }: WorkspaceSidebarProps) {
	const zero = useZero();
	const navigate = useNavigate();
	const pathname = useRouterState({ select: (state) => state.location.pathname });

	const [workspaceRow] = useQuery(queries.workspaceBySlug({ slug: workspaceSlug }));
	const [labels] = useQuery(queries.moduleLabels({ workspaceId }));
	const [balanceRow] = useQuery(queries.creditBalance({ workspaceId }));

	const workspaceName = workspaceRow?.name ?? fallbackWorkspaceName;
	const dealsLabel = dealsModuleLabel(labels);

	const [editing, setEditing] = useState(false);
	const [draft, setDraft] = useState(dealsLabel);
	const inputRef = useRef<HTMLInputElement>(null);
	const dealsLinkRef = useRef<HTMLAnchorElement>(null);
	const committedRef = useRef<boolean>(false);

	useEffect(() => {
		if (editing) {
			const input = inputRef.current;
			if (input) {
				input.focus();
				input.select();
			}
		}
	}, [editing]);

	const startEditing = useCallback(() => {
		committedRef.current = false;
		setDraft(dealsLabel);
		setEditing(true);
	}, [dealsLabel]);

	const finishEditing = useCallback(
		(shouldSave: boolean, restoreFocus: boolean) => {
			if (committedRef.current) {
				return;
			}
			committedRef.current = true;
			setEditing(false);

			const trimmed = draft.trim();
			if (shouldSave && trimmed.length > 0 && trimmed !== dealsLabel) {
				const write = zero.mutate(
					mutators.customization.renameModule({
						workspaceId,
						moduleKey: "deals",
						label: trimmed,
						id: newId("labelOverride"),
					})
				);
				reportRenameFailure(write.server);
			}

			if (restoreFocus) {
				window.requestAnimationFrame(() => {
					dealsLinkRef.current?.focus();
				});
			}
		},
		[dealsLabel, draft, workspaceId, zero]
	);

	const handleDealsKeyDown = useCallback(
		(event: KeyboardEvent<HTMLAnchorElement>) => {
			if (event.key.toLowerCase() === "r" && !event.metaKey && !event.ctrlKey && !event.altKey) {
				event.preventDefault();
				startEditing();
			}
		},
		[startEditing]
	);

	const handleDealsDoubleClick = useCallback(
		(event: MouseEvent<HTMLAnchorElement>) => {
			event.preventDefault();
			startEditing();
		},
		[startEditing]
	);

	const handleInputBlur = useCallback(() => {
		finishEditing(true, false);
	}, [finishEditing]);

	const handleDraftChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
		setDraft(event.currentTarget.value);
	}, []);

	const handleInputKeyDown = useCallback(
		(event: KeyboardEvent<HTMLInputElement>) => {
			if (event.key === "Enter") {
				event.preventDefault();
				finishEditing(true, true);
			} else if (event.key === "Escape") {
				event.preventDefault();
				finishEditing(false, true);
			}
		},
		[finishEditing]
	);

	const handleSignOut = useCallback(
		() =>
			authClient.signOut({
				fetchOptions: {
					onSuccess: () => navigate({ to: "/sign-in" }),
				},
			}),
		[navigate]
	);

	const dealsPath = `/w/${workspaceSlug}/deals`;
	const settingsPath = `/w/${workspaceSlug}/settings`;
	const isDealsActive = pathname === dealsPath;
	const isSettingsActive = pathname === settingsPath || pathname.startsWith(`${settingsPath}/`);

	return (
		<Sidebar collapsible="icon">
			<SidebarHeader>
				<div className="flex items-center gap-2 px-2 py-1.5">
					<span className="truncate font-semibold text-sm tracking-tight">{workspaceName}</span>
				</div>
			</SidebarHeader>
			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupContent>
						<SidebarMenu>
							<SidebarMenuItem>
								{editing ? (
									<div className="flex items-center gap-2 px-2 py-1">
										<Kanban aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
										<input
											aria-label="Rename Deals"
											className="h-7 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
											maxLength={MAX_LABEL_LENGTH}
											onBlur={handleInputBlur}
											onChange={handleDraftChange}
											onKeyDown={handleInputKeyDown}
											ref={inputRef}
											type="text"
											value={draft}
										/>
									</div>
								) : (
									<SidebarMenuButton
										isActive={isDealsActive}
										render={
											<Link
												aria-keyshortcuts="R"
												onDoubleClick={handleDealsDoubleClick}
												onKeyDown={handleDealsKeyDown}
												params={{ workspaceSlug }}
												ref={dealsLinkRef}
												to="/w/$workspaceSlug/deals"
											/>
										}
									>
										<Kanban aria-hidden="true" />
										<span>{dealsLabel}</span>
									</SidebarMenuButton>
								)}
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton isActive={isSettingsActive} render={<a href={settingsPath} />}>
									<Settings aria-hidden="true" />
									<span>Settings</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarFooter>
				<div className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-muted-foreground text-xs group-data-[collapsible=icon]:hidden">
					<span className="flex items-center gap-2 truncate">
						<Coins aria-hidden="true" className="size-4 shrink-0" />
						<span>Credits</span>
					</span>
					<output aria-label="Credit balance" className="font-medium font-mono text-foreground tabular-nums">
						{balanceRow === undefined ? "—" : formatCredits(balanceRow.balance)}
					</output>
				</div>
				<SidebarMenu>
					<SidebarMenuItem>
						<Menu>
							<MenuTrigger aria-label={`User menu for ${displayName(user)}`} render={<SidebarMenuButton size="lg" />}>
								<User aria-hidden="true" className="size-4 shrink-0" />
								<span className="truncate">{displayName(user)}</span>
								<ChevronsUpDown aria-hidden="true" className="ms-auto size-4 shrink-0 text-muted-foreground" />
							</MenuTrigger>
							<MenuPopup align="start" side="top">
								<MenuGroup>
									<MenuGroupLabel>{user.email}</MenuGroupLabel>
									<MenuLinkItem render={<Link to="/account" />}>Account settings</MenuLinkItem>
									<MenuItem onClick={handleSignOut} variant="destructive">
										<LogOut aria-hidden="true" className="size-4" />
										Sign out
									</MenuItem>
								</MenuGroup>
							</MenuPopup>
						</Menu>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
		</Sidebar>
	);
}
