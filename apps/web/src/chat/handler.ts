import type { Auth } from "@openlangen/auth";
import type { Database } from "@openlangen/db";
import { type ChatMessagePart, chatMessage, chatThread } from "@openlangen/db/schema/app";
import { member, organization } from "@openlangen/db/schema/auth";
import { isId, newId } from "@openlangen/id";
import {
	createKylaChatOptions,
	createKylaTimingMiddleware,
	createKylaUsageMiddleware,
	type KylaActor,
	type KylaModelResolver,
	type KylaModelResult,
	type KylaTimingMiddleware,
	type KylaToolContext,
	type KylaUsageMiddleware,
	kylaTools,
} from "@openlangen/kyla";
import {
	type ChatMiddleware,
	type ChatMiddlewareContext,
	chat,
	type ModelMessage,
	toServerSentEventsResponse,
} from "@tanstack/ai";
import { ImmediateStrategy, StreamProcessor, type UIMessage, uiMessageToModelMessages } from "@tanstack/ai/client";
import { and, asc, eq } from "drizzle-orm";
import { maskEmail } from "evlog/better-auth";

export interface ChatLog {
	/** Flush and drain the wide event once the turn (or refusal) completes. */
	flush?: (status: number) => void | Promise<void>;
	set: (fields: Record<string, unknown>) => void;
}

export interface CreateChatHandlerDeps {
	auth: { api: Pick<Auth["api"], "getSession"> };
	db: Database;
	kylaModel: KylaModelResolver;
	maxIterations?: number;
	turnBudgetMs?: number;
	waitUntil?: (promise: Promise<unknown>) => void;
}

const NOT_A_MEMBER_MESSAGE = "You're no longer a member of this workspace";
const CHAT_ROUTE_PATH = "/api/chat/$workspaceSlug";
const CHAT_SLUG_PREFIX = "/api/chat/";

function noStoreJson(body: unknown, status: number): Response {
	return Response.json(body, {
		status,
		headers: { "Cache-Control": "no-store" },
	});
}

function extractWorkspaceSlug(request: Request): string | null {
	const { pathname } = new URL(request.url);
	if (!pathname.startsWith(CHAT_SLUG_PREFIX)) {
		return null;
	}
	const rest = pathname.slice(CHAT_SLUG_PREFIX.length);
	if (!rest || rest.includes("/")) {
		return null;
	}
	try {
		const decoded = decodeURIComponent(rest).trim();
		return decoded.length > 0 ? decoded : null;
	} catch {
		return null;
	}
}

interface ParsedChatRequest {
	message: string;
	threadId: string;
}

async function parseChatRequest(request: Request): Promise<ParsedChatRequest | { error: string }> {
	let raw: unknown;
	try {
		raw = await request.json();
	} catch {
		return { error: "Invalid JSON body." };
	}
	if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
		return { error: "Request body must be a JSON object." };
	}
	const { threadId, message } = raw as Record<string, unknown>;
	if (typeof threadId !== "string" || !isId("chatThread", threadId)) {
		return { error: "Invalid thread ID." };
	}
	if (typeof message !== "string" || message.trim().length === 0) {
		return { error: "Message cannot be empty." };
	}
	return { threadId, message };
}

function sanitizePartsForHistory(parts: readonly ChatMessagePart[]): UIMessage["parts"] {
	const completedToolCallIds = new Set<string>();
	for (const part of parts) {
		if (
			part.type === "tool-result" &&
			typeof part.toolCallId === "string" &&
			(part.state === "complete" || part.state === "error")
		) {
			completedToolCallIds.add(part.toolCallId);
		}
	}

	const kept: ChatMessagePart[] = [];
	for (const part of parts) {
		if (part.type === "tool-call") {
			if (typeof part.id === "string" && completedToolCallIds.has(part.id)) {
				kept.push(part);
			}
			continue;
		}
		if (part.type === "tool-result") {
			if (typeof part.toolCallId === "string" && completedToolCallIds.has(part.toolCallId)) {
				kept.push(part);
			}
			continue;
		}
		kept.push(part);
	}
	return kept as unknown as UIMessage["parts"];
}

function storedRowsToModelMessages(
	rows: readonly { id: string; role: "user" | "assistant"; parts: ChatMessagePart[]; status: string }[]
): ModelMessage[] {
	const messages: ModelMessage[] = [];
	for (const row of rows) {
		if (row.parts.length === 0) {
			continue;
		}
		if (row.role === "assistant" && row.status === "streaming") {
			const hasContent = row.parts.some(
				(part) => part.type === "text" && typeof part.content === "string" && part.content.length > 0
			);
			if (!hasContent) {
				continue;
			}
		}
		const sanitized = sanitizePartsForHistory(row.parts);
		if (sanitized.length === 0) {
			continue;
		}
		const converted = uiMessageToModelMessages({
			id: row.id,
			role: row.role,
			parts: sanitized,
		});
		messages.push(...converted);
	}
	return messages;
}

function recordSessionUser(
	log: ChatLog | undefined,
	session: { user: { id: string; email?: string | null; name?: string | null } }
): void {
	if (!log) {
		return;
	}
	const user: Record<string, unknown> = { id: session.user.id };
	if (session.user.name) {
		user.name = session.user.name;
	}
	if (session.user.email) {
		user.email = maskEmail(session.user.email);
	}
	log.set({ userId: session.user.id, user });
}

async function logRefusal(
	log: ChatLog | undefined,
	started: number,
	status: number,
	extra?: Record<string, unknown>
): Promise<void> {
	log?.set({
		route: CHAT_ROUTE_PATH,
		actorKind: "kyla",
		outcome: "refused",
		status,
		durationMs: Math.round(performance.now() - started),
		kyla: { model_calls: 0 },
		...extra,
	});
	await log?.flush?.(status);
}

async function ensureOwnedThread(
	db: Database,
	threadId: string,
	workspaceId: string,
	userId: string
): Promise<boolean> {
	const existing = await db.query.chatThread.findFirst({ where: { id: threadId } });
	if (existing) {
		return existing.workspaceId === workspaceId && existing.userId === userId;
	}
	const inserted = await db
		.insert(chatThread)
		.values({ id: threadId, workspaceId, userId })
		.onConflictDoNothing()
		.returning({ id: chatThread.id });
	if (inserted.length > 0) {
		return true;
	}
	const raced = await db.query.chatThread.findFirst({ where: { id: threadId } });
	return Boolean(raced && raced.workspaceId === workspaceId && raced.userId === userId);
}

async function loadThreadHistory(db: Database, threadId: string): Promise<ModelMessage[]> {
	const priorRows = await db
		.select({
			id: chatMessage.id,
			role: chatMessage.role,
			parts: chatMessage.parts,
			status: chatMessage.status,
		})
		.from(chatMessage)
		.where(eq(chatMessage.threadId, threadId))
		.orderBy(asc(chatMessage.createdAt), asc(chatMessage.id));

	return storedRowsToModelMessages(priorRows);
}

async function insertTurnMessages(
	db: Database,
	input: { message: string; runId: string; threadId: string; workspaceId: string }
): Promise<string> {
	const userMessageId = newId("chatMessage");
	const assistantMessageId = newId("chatMessage");
	const now = new Date();
	const assistantCreatedAt = new Date(now.getTime() + 1);

	await db.insert(chatMessage).values([
		{
			id: userMessageId,
			threadId: input.threadId,
			workspaceId: input.workspaceId,
			role: "user",
			parts: [{ type: "text", content: input.message }],
			runId: null,
			status: "complete",
			createdAt: now,
			updatedAt: now,
		},
		{
			id: assistantMessageId,
			threadId: input.threadId,
			workspaceId: input.workspaceId,
			role: "assistant",
			parts: [],
			runId: input.runId,
			status: "streaming",
			createdAt: assistantCreatedAt,
			updatedAt: assistantCreatedAt,
		},
	]);

	return assistantMessageId;
}

function isToolResultFailure(result: unknown): boolean {
	return typeof result === "object" && result !== null && "ok" in result && result.ok === false;
}

function extractKylaParts(processor: StreamProcessor): ChatMessagePart[] {
	const parts: ChatMessagePart[] = [];
	for (const message of processor.getMessages()) {
		if (message.role !== "assistant") {
			continue;
		}
		for (const part of message.parts) {
			parts.push(part as ChatMessagePart);
		}
	}
	return parts;
}

function formatErrorForLog(error: unknown) {
	return error instanceof Error ? { name: error.name, message: error.message } : String(error);
}

function createRunMiddleware(params: {
	assistantMessageId: string;
	db: Database;
	log: ChatLog | undefined;
	onCleanup: () => void;
	onSettled: () => void;
	resolvedModel: KylaModelResult;
	runId: string;
	started: number;
	threadId: string;
	timingMiddleware: KylaTimingMiddleware;
	usageMiddleware: KylaUsageMiddleware;
	workspaceId: string;
}): ChatMiddleware<KylaToolContext> {
	const streamProcessor = new StreamProcessor({ chunkStrategy: new ImmediateStrategy() });
	let totalCoreMs = 0;
	const toolCallsLog: { coreMs: number; name: string; ok: boolean }[] = [];
	let sawRunError = false;
	let finalized = false;

	const finalizeRun = async (
		ctx: ChatMiddlewareContext<KylaToolContext>,
		status: "complete" | "stopped" | "error",
		outcome: "finished" | "aborted" | "error",
		error?: unknown
	) => {
		if (finalized) {
			return;
		}
		finalized = true;
		params.onCleanup();

		const parts = extractKylaParts(streamProcessor);
		const finishedAt = new Date();

		try {
			await Promise.all([
				params.db
					.update(chatMessage)
					.set({ parts, status, updatedAt: finishedAt })
					.where(eq(chatMessage.id, params.assistantMessageId)),
				params.db.update(chatThread).set({ updatedAt: finishedAt }).where(eq(chatThread.id, params.threadId)),
			]);
		} catch (persistError) {
			params.log?.set({
				persistError: formatErrorForLog(persistError),
			});
		}

		const durationMs = Math.round(performance.now() - params.started);
		const timing = params.timingMiddleware.getTelemetry();
		ctx.defer(
			(async () => {
				try {
					const { cacheWrite1h, errors: usageErrors } = await params.usageMiddleware.whenSettled();
					params.log?.set({
						route: CHAT_ROUTE_PATH,
						workspaceId: params.workspaceId,
						threadId: params.threadId,
						runId: params.runId,
						actorKind: "kyla",
						outcome,
						coreMs: totalCoreMs,
						durationMs,
						kyla: {
							model: params.resolvedModel.model,
							key_source: params.resolvedModel.keySource,
							model_calls: timing.modelCalls,
							stopped_by_budget: timing.stoppedByBudget,
							...(timing.maxModelCallMs === undefined ? {} : { model_call_ms: timing.maxModelCallMs }),
							...(timing.firstTextMs === undefined ? {} : { first_text_ms: timing.firstTextMs }),
							...(toolCallsLog.length > 0 ? { tool_calls: toolCallsLog } : {}),
							...(cacheWrite1h ? { cache_write_1h: true } : {}),
						},
						...(usageErrors.length > 0 ? { usageErrors: usageErrors.map(formatErrorForLog) } : {}),
						...(error instanceof Error ? { error: { name: error.name, message: error.message } } : {}),
					});
					await params.log?.flush?.(200);
				} finally {
					params.onSettled();
				}
			})()
		);
	};

	return {
		name: "kyla-telemetry-and-persistence",
		onChunk(_ctx, chunk) {
			streamProcessor.processChunk(chunk);
			if (chunk.type === "RUN_ERROR") {
				sawRunError = true;
			}
		},
		onAfterToolCall(_ctx, info) {
			const coreMs = typeof info.metadata?.coreMs === "number" ? info.metadata.coreMs : Math.round(info.duration);
			const ok = info.ok && !isToolResultFailure(info.result);
			totalCoreMs += coreMs;
			toolCallsLog.push({ name: info.toolName, ok, coreMs });
		},
		async onFinish(ctx) {
			await (sawRunError ? finalizeRun(ctx, "error", "error") : finalizeRun(ctx, "complete", "finished"));
		},
		async onAbort(ctx) {
			await finalizeRun(ctx, "stopped", "aborted");
		},
		async onError(ctx, info) {
			await finalizeRun(ctx, "error", "error", info.error);
		},
	};
}

export function createChatHandler({
	auth,
	db,
	kylaModel,
	maxIterations,
	turnBudgetMs,
	waitUntil,
}: CreateChatHandlerDeps) {
	return async (request: Request, log?: ChatLog): Promise<Response> => {
		const started = performance.now();
		const workspaceSlug = extractWorkspaceSlug(request);

		// 1. One session lookup (cookie cache stays enabled; membership is verified against Postgres below).
		const session = await auth.api.getSession({ headers: request.headers });
		if (!session) {
			await logRefusal(log, started, 401);
			return noStoreJson({ error: "Unauthorized" }, 401);
		}
		recordSessionUser(log, session);

		// 2. Resolve workspace solely from route slug and verify current membership in one indexed query.
		if (!workspaceSlug) {
			await logRefusal(log, started, 403);
			return noStoreJson({ error: NOT_A_MEMBER_MESSAGE }, 403);
		}

		const [membership] = await db
			.select({ workspaceId: organization.id, memberId: member.id })
			.from(organization)
			.innerJoin(member, and(eq(member.organizationId, organization.id), eq(member.userId, session.user.id)))
			.where(eq(organization.slug, workspaceSlug))
			.limit(1);

		if (!membership) {
			await logRefusal(log, started, 403);
			return noStoreJson({ error: NOT_A_MEMBER_MESSAGE }, 403);
		}

		const { workspaceId } = membership;

		// 3. Validate request body (strictly { threadId, message }; ignore any client-sent history or runId).
		const parsed = await parseChatRequest(request);
		if ("error" in parsed) {
			await logRefusal(log, started, 422, { workspaceId });
			return noStoreJson({ error: parsed.error }, 422);
		}

		const { threadId, message } = parsed;

		// 4. Find or create thread and verify per-user, per-workspace ownership before any model call.
		const ownsThread = await ensureOwnedThread(db, threadId, workspaceId, session.user.id);
		if (!ownsThread) {
			await logRefusal(log, started, 404, { workspaceId, threadId });
			return noStoreJson({ error: "Thread not found." }, 404);
		}

		// 5. Server-minted runId, history from storage, and turn rows.
		const runId = newId("chatRun");
		const actor: KylaActor = { kind: "kyla", runId, userId: session.user.id };
		const historyMessages = await loadThreadHistory(db, threadId);
		const assistantMessageId = await insertTurnMessages(db, { message, runId, threadId, workspaceId });

		// 6. Resolve model adapter and stream response with shared AbortController.
		const resolvedModel = await kylaModel(workspaceId);
		const abortController = new AbortController();
		const onRequestAbort = () => {
			if (!abortController.signal.aborted) {
				abortController.abort(request.signal.reason);
			}
		};
		if (request.signal.aborted) {
			onRequestAbort();
		} else {
			request.signal.addEventListener("abort", onRequestAbort, { once: true });
		}

		const usageMiddleware = createKylaUsageMiddleware({
			db,
			keySource: resolvedModel.keySource,
			onBehalfOfMemberId: membership.memberId,
			runId,
			threadId,
			workspaceId,
		});

		const timingMiddleware = createKylaTimingMiddleware({
			maxIterations,
			startedAt: started,
			turnBudgetMs,
		});

		let resolveTurnSettled: (() => void) | undefined;
		const turnSettled = new Promise<void>((resolve) => {
			resolveTurnSettled = resolve;
		});

		const middleware = createRunMiddleware({
			assistantMessageId,
			db,
			log,
			onCleanup: () => request.signal.removeEventListener("abort", onRequestAbort),
			onSettled: () => resolveTurnSettled?.(),
			resolvedModel,
			runId,
			started,
			threadId,
			timingMiddleware,
			usageMiddleware,
			workspaceId,
		});

		let stream: ReturnType<typeof chat>;
		try {
			stream = chat({
				...createKylaChatOptions(resolvedModel),
				agentLoopStrategy: timingMiddleware.agentLoopStrategy,
				tools: [...kylaTools],
				messages: [...historyMessages, { role: "user", content: message }],
				threadId,
				runId,
				context: { actor, db, workspaceId },
				middleware: [usageMiddleware, timingMiddleware, middleware],
				abortController,
			});
		} catch (error) {
			request.signal.removeEventListener("abort", onRequestAbort);
			resolveTurnSettled?.();
			throw error;
		}

		waitUntil?.(turnSettled);
		return toServerSentEventsResponse(stream, { abortController });
	};
}
