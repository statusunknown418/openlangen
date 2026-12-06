"use client";

import { newId } from "@openlangen/id";
import {
	formatKylaToolCallLabel,
	mergeKylaToolLabelContext,
	type ToolLabelContext,
	type ToolLabelResult,
} from "@openlangen/kyla/labels";
import { fetchServerSentEvents, type UIMessage } from "@tanstack/ai-client";
import { useChat } from "@tanstack/ai-react";
import { AlertCircle, ArrowUp, Check, Loader2, Minus, Sparkles, Square } from "lucide-react";
import {
	type ChangeEvent,
	type FormEvent,
	type ReactElement,
	type KeyboardEvent as ReactKeyboardEvent,
	type RefObject,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import { cn } from "@/lib/utils";

const GENERIC_KYLA_ERROR = "Kyla couldn't answer. Try again.";
const DEFAULT_FORBIDDEN_ERROR = "You're no longer a member of this workspace";
const MAX_THREAD_TITLE_LENGTH = 36;

function extractMessageText(content: unknown): string {
	if (typeof content === "string") {
		return content;
	}
	if (!Array.isArray(content)) {
		return "";
	}
	let text = "";
	for (const part of content) {
		if (typeof part !== "object" || part === null) {
			continue;
		}
		if ("content" in part && typeof part.content === "string") {
			text += part.content;
		} else if ("text" in part && typeof part.text === "string") {
			text += part.text;
		}
	}
	return text;
}

function extractLatestUserMessage(rawBody: BodyInit | null | undefined): string {
	if (typeof rawBody !== "string") {
		return "";
	}
	try {
		const parsed = JSON.parse(rawBody) as {
			message?: unknown;
			messages?: { role?: unknown; content?: unknown }[];
		};
		if (typeof parsed.message === "string") {
			return parsed.message;
		}
		if (!Array.isArray(parsed.messages)) {
			return "";
		}
		for (let i = parsed.messages.length - 1; i >= 0; i -= 1) {
			const candidate = parsed.messages[i];
			if (candidate?.role === "user") {
				return extractMessageText(candidate.content);
			}
		}
		return "";
	} catch {
		return "";
	}
}

function extractUiMessageText(message: UIMessage): string {
	let text = "";
	for (const part of message.parts) {
		if (part.type === "text" && typeof part.content === "string") {
			text += part.content;
		}
	}
	return text;
}

function deriveThreadTitle(messages: readonly UIMessage[]): string {
	for (const message of messages) {
		if (message.role !== "user") {
			continue;
		}
		const text = extractUiMessageText(message).trim();
		if (text.length > 0) {
			return text.length > MAX_THREAD_TITLE_LENGTH ? `${text.slice(0, MAX_THREAD_TITLE_LENGTH - 1)}…` : text;
		}
	}
	return "New chat";
}

function collectToolResultsByCallId(message: UIMessage): Map<string, unknown> {
	const results = new Map<string, unknown>();
	for (const part of message.parts) {
		if (part.type === "tool-result" && typeof part.toolCallId === "string") {
			results.set(part.toolCallId, part.content);
		}
	}
	return results;
}

function hasVisibleKylaPart(message: UIMessage): boolean {
	for (const part of message.parts) {
		if (part.type === "tool-call") {
			return true;
		}
		if (part.type === "text" && typeof part.content === "string" && part.content.length > 0) {
			return true;
		}
	}
	return false;
}

function KylaToolStatusIcon({ status }: { status: ToolLabelResult["status"] }) {
	if (status === "pending") {
		return <Loader2 aria-hidden="true" className="size-3 shrink-0 motion-safe:animate-spin" />;
	}
	if (status === "error") {
		return <AlertCircle aria-hidden="true" className="size-3 shrink-0 text-destructive" />;
	}
	return <Check aria-hidden="true" className="size-3 shrink-0 text-muted-foreground/80" />;
}

function KylaToolActionLine({ label }: { label: ToolLabelResult }) {
	const isError = label.status === "error";
	return (
		<div
			className={cn(
				"flex max-w-[92%] items-center gap-1.5 border-l-2 py-0.5 pl-2.5 text-xs leading-snug",
				isError ? "border-destructive/40 text-destructive-foreground" : "border-border/80 text-muted-foreground"
			)}
			data-tool-status={label.status}
		>
			<KylaToolStatusIcon status={label.status} />
			<span className="min-w-0 break-words">{label.text}</span>
		</div>
	);
}

function KylaReplyMessage({ labelContext, message }: { labelContext: ToolLabelContext; message: UIMessage }) {
	const toolResultsByCallId = collectToolResultsByCallId(message);
	const renderedParts: ReactElement[] = [];
	let textIndex = 0;

	for (const part of message.parts) {
		if (part.type === "tool-call") {
			const label = formatKylaToolCallLabel(
				{
					name: part.name,
					state: part.state,
					arguments: part.arguments,
					input: part.input,
					output: part.output ?? toolResultsByCallId.get(part.id),
				},
				labelContext
			);
			renderedParts.push(<KylaToolActionLine key={`tool-${part.id}`} label={label} />);
			continue;
		}
		if (part.type === "text" && typeof part.content === "string" && part.content.length > 0) {
			const key = `text-${textIndex}`;
			textIndex += 1;
			renderedParts.push(
				<div className="max-w-[92%] whitespace-pre-wrap break-words text-foreground text-sm leading-relaxed" key={key}>
					{part.content}
				</div>
			);
		}
	}

	if (renderedParts.length === 0) {
		return null;
	}

	return <div className="flex flex-col gap-1.5">{renderedParts}</div>;
}

function KylaMessageList({
	errorLine,
	labelContext,
	logRef,
	messages,
	waitingForFirstToken,
}: {
	errorLine: string | null;
	labelContext: ToolLabelContext;
	logRef: RefObject<HTMLDivElement | null>;
	messages: readonly UIMessage[];
	waitingForFirstToken: boolean;
}) {
	return (
		<div
			aria-label="Kyla conversation"
			aria-live="polite"
			className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-y-contain px-4 py-3"
			ref={logRef}
			role="log"
		>
			{messages.length === 0 && !errorLine ? (
				<div className="my-auto flex flex-col items-center gap-1.5 px-4 text-center">
					<Sparkles aria-hidden="true" className="size-5 text-muted-foreground/70" />
					<p className="font-medium text-foreground text-sm">Ask Kyla</p>
					<p className="text-muted-foreground text-xs">
						Press Enter to send, Shift+Enter for a new line, or Esc to close.
					</p>
				</div>
			) : null}

			{messages.map((message) => {
				if (message.role === "user") {
					const text = extractUiMessageText(message);
					return (
						<div
							className="ml-auto max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-muted px-3.5 py-2 text-foreground text-sm"
							key={message.id}
						>
							{text}
						</div>
					);
				}
				return <KylaReplyMessage key={message.id} labelContext={labelContext} message={message} />;
			})}

			{waitingForFirstToken ? (
				<div aria-hidden="true" className="flex items-center gap-1 py-1 text-muted-foreground">
					<span className="size-1.5 rounded-full bg-muted-foreground/60 motion-safe:animate-pulse" />
					<span className="size-1.5 rounded-full bg-muted-foreground/45 [animation-delay:150ms] motion-safe:animate-pulse" />
					<span className="size-1.5 rounded-full bg-muted-foreground/30 [animation-delay:300ms] motion-safe:animate-pulse" />
				</div>
			) : null}

			{errorLine ? (
				<p className="rounded-lg border border-destructive/20 bg-destructive/8 px-3 py-2 text-destructive-foreground text-sm">
					{errorLine}
				</p>
			) : null}
		</div>
	);
}

function KylaComposer({
	draft,
	isLoading,
	onDraftChange,
	onKeyDown,
	onStop,
	onSubmit,
	textareaRef,
}: {
	draft: string;
	isLoading: boolean;
	onDraftChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
	onKeyDown: (event: ReactKeyboardEvent<HTMLTextAreaElement>) => void;
	onStop: () => void;
	onSubmit: (event: FormEvent<HTMLFormElement>) => void;
	textareaRef: RefObject<HTMLTextAreaElement | null>;
}) {
	return (
		<form className="shrink-0 border-border/60 border-t p-3" onSubmit={onSubmit}>
			<div className="flex items-end gap-2 rounded-xl border border-input bg-background px-3 py-2 shadow-xs/5 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20">
				<textarea
					aria-label="Message Kyla"
					className="field-sizing-content max-h-32 min-h-6 flex-1 resize-none border-0 bg-transparent py-0.5 text-foreground text-sm outline-none placeholder:text-muted-foreground/75"
					onChange={onDraftChange}
					onKeyDown={onKeyDown}
					placeholder="Ask Kyla…"
					ref={textareaRef}
					rows={1}
					value={draft}
				/>
				{isLoading ? (
					<button
						aria-label="Stop"
						className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-foreground text-background transition-[background-color,transform] hover:bg-foreground/90 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:scale-95"
						onClick={onStop}
						type="button"
					>
						<Square aria-hidden="true" className="size-3 fill-current" />
					</button>
				) : (
					<button
						aria-label="Send"
						className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-[background-color,transform] hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
						disabled={draft.trim().length === 0}
						type="submit"
					>
						<ArrowUp aria-hidden="true" className="size-3.5" />
					</button>
				)}
			</div>
		</form>
	);
}

function KylaChatPanelInner({
	labelContext,
	workspaceSlug,
}: {
	labelContext?: ToolLabelContext;
	workspaceSlug: string;
}) {
	const panelId = useId();
	const [isOpen, setIsOpen] = useState(false);
	const [draft, setDraft] = useState("");
	const [forbiddenMessage, setForbiddenMessage] = useState<string | null>(null);
	const [threadId] = useState(() => newId("chatThread"));

	const textareaRef = useRef<HTMLTextAreaElement | null>(null);
	const logRef = useRef<HTMLDivElement | null>(null);
	const previousFocusRef = useRef<HTMLElement | null>(null);
	const wasOpenRef = useRef<boolean>(false);

	const connection = useMemo(() => {
		const fetchClient: typeof globalThis.fetch = async (input, init) => {
			setForbiddenMessage(null);
			const message = extractLatestUserMessage(init?.body);
			const response = await globalThis.fetch(input, {
				...init,
				body: JSON.stringify({ threadId, message }),
			});
			if (response.status === 403) {
				const body = (await response
					.clone()
					.json()
					.catch(() => null)) as { error?: unknown } | null;
				const serverMessage =
					typeof body?.error === "string" && body.error.trim().length > 0 ? body.error : DEFAULT_FORBIDDEN_ERROR;
				setForbiddenMessage(serverMessage);
			}
			return response;
		};
		return fetchServerSentEvents(`/api/chat/${encodeURIComponent(workspaceSlug)}`, {
			fetchClient,
		});
	}, [threadId, workspaceSlug]);

	const { messages, sendMessage, stop, isLoading, error } = useChat({
		threadId,
		connection,
	});

	const openPanel = useCallback(() => {
		if (isOpen) {
			textareaRef.current?.focus();
		} else {
			previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
			setIsOpen(true);
		}
	}, [isOpen]);

	const closePanel = useCallback(() => {
		if (!isOpen) {
			return;
		}
		setIsOpen(false);
	}, [isOpen]);

	const togglePanel = useCallback(() => {
		if (isOpen) {
			closePanel();
		} else {
			openPanel();
		}
	}, [closePanel, isOpen, openPanel]);

	// Focus input when opening; restore focus to prior board element when closing.
	useEffect(() => {
		if (isOpen) {
			textareaRef.current?.focus();
		} else if (wasOpenRef.current) {
			const previous = previousFocusRef.current;
			previousFocusRef.current = null;
			if (previous?.isConnected) {
				previous.focus();
			}
		}
		wasOpenRef.current = isOpen;
	}, [isOpen]);

	// Global Mod+J shortcut to toggle Kyla, plus Esc while open.
	useEffect(() => {
		const handleWindowKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "j") {
				event.preventDefault();
				togglePanel();
				return;
			}
			if (event.key === "Escape" && isOpen) {
				event.preventDefault();
				if (isLoading) {
					stop();
				} else {
					closePanel();
				}
			}
		};
		window.addEventListener("keydown", handleWindowKeyDown);
		return () => window.removeEventListener("keydown", handleWindowKeyDown);
	}, [closePanel, isLoading, isOpen, stop, togglePanel]);

	// Keep the latest message visible as Kyla streams.
	const lastMessage = messages.at(-1);
	const lastMessageLength = lastMessage ? extractUiMessageText(lastMessage).length : 0;
	const lastMessagePartsCount = lastMessage ? lastMessage.parts.length : 0;
	const scrollKey = `${messages.length}:${lastMessagePartsCount}:${lastMessageLength}:${isLoading}:${Boolean(error)}`;
	useEffect(() => {
		if (!(isOpen && scrollKey)) {
			return;
		}
		const logNode = logRef.current;
		if (logNode) {
			logNode.scrollTop = logNode.scrollHeight;
		}
	}, [isOpen, scrollKey]);

	const handleDraftChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
		setDraft(event.target.value);
	}, []);

	const submitDraft = useCallback(() => {
		const trimmed = draft.trim();
		if (trimmed.length === 0 || isLoading) {
			return;
		}
		setDraft("");
		sendMessage(trimmed).catch(() => {
			// Surfaced through `useChat`'s `error` state inside the message log.
		});
	}, [draft, isLoading, sendMessage]);

	const handleSubmit = useCallback(
		(event: FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			submitDraft();
		},
		[submitDraft]
	);

	const handleTextareaKeyDown = useCallback(
		(event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
			if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
				event.preventDefault();
				submitDraft();
			}
		},
		[submitDraft]
	);

	const handleStop = useCallback(() => {
		stop();
		textareaRef.current?.focus();
	}, [stop]);

	const resolvedLabelContext = useMemo(
		() => mergeKylaToolLabelContext(messages, labelContext),
		[labelContext, messages]
	);
	const threadTitle = useMemo(() => deriveThreadTitle(messages), [messages]);
	const errorLine = error ? (forbiddenMessage ?? GENERIC_KYLA_ERROR) : null;
	const waitingForFirstToken =
		isLoading && (!lastMessage || lastMessage.role === "user" || !hasVisibleKylaPart(lastMessage));

	return (
		<>
			{isOpen ? (
				<section
					aria-label="Kyla"
					className="kyla-popover-open absolute right-3 bottom-12 z-40 flex h-[min(640px,calc(100vh-88px))] w-[min(460px,calc(100vw-24px))] origin-bottom-right flex-col overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-xl/10"
					id={panelId}
				>
					<header className="flex shrink-0 items-center justify-between gap-2 border-border/60 border-b px-4 py-2.5">
						<div className="flex min-w-0 items-center gap-2">
							<Sparkles aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
							<h2 className="truncate font-medium text-foreground text-sm">Kyla</h2>
							<span className="truncate text-muted-foreground text-xs">{threadTitle}</span>
						</div>
						<button
							aria-label="Minimize Kyla"
							className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:scale-95"
							onClick={closePanel}
							type="button"
						>
							<Minus aria-hidden="true" className="size-4" />
						</button>
					</header>

					<KylaMessageList
						errorLine={errorLine}
						labelContext={resolvedLabelContext}
						logRef={logRef}
						messages={messages}
						waitingForFirstToken={waitingForFirstToken}
					/>

					<KylaComposer
						draft={draft}
						isLoading={isLoading}
						onDraftChange={handleDraftChange}
						onKeyDown={handleTextareaKeyDown}
						onStop={handleStop}
						onSubmit={handleSubmit}
						textareaRef={textareaRef}
					/>
				</section>
			) : null}

			<footer className="mt-auto flex h-10 shrink-0 items-center justify-end gap-2 border-border/60 border-t bg-background px-3">
				<button
					className="inline-flex h-7 max-w-52 cursor-pointer items-center gap-1.5 rounded-full border border-border/70 bg-muted/50 px-2.5 text-muted-foreground text-xs transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:scale-[0.98]"
					onClick={openPanel}
					type="button"
				>
					<span
						aria-hidden="true"
						className={cn(
							"size-1.5 shrink-0 rounded-full",
							isLoading ? "bg-info motion-safe:animate-pulse" : "bg-muted-foreground/50"
						)}
					/>
					<span className="truncate">{threadTitle}</span>
				</button>

				<button
					aria-controls={panelId}
					aria-expanded={isOpen}
					aria-keyshortcuts="Meta+J Control+J"
					aria-label={isOpen ? "Close Kyla" : "Open Kyla"}
					className={cn(
						"inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 font-medium text-xs transition-[background-color,border-color,transform] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:scale-[0.98]",
						isOpen
							? "border-border bg-accent text-foreground"
							: "border-border/80 bg-background text-foreground hover:bg-accent"
					)}
					onClick={togglePanel}
					type="button"
				>
					<Sparkles aria-hidden="true" className="size-3.5 text-muted-foreground" />
					<span>Kyla</span>
					<kbd className="hidden rounded bg-muted px-1 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
						⌘J
					</kbd>
				</button>
			</footer>
		</>
	);
}

export function KylaChatPanel({
	labelContext,
	workspaceSlug,
}: {
	labelContext?: ToolLabelContext;
	workspaceSlug: string;
}) {
	return <KylaChatPanelInner key={workspaceSlug} labelContext={labelContext} workspaceSlug={workspaceSlug} />;
}
