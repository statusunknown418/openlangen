import {
	type AgentLoopStrategy,
	type ChatMiddleware,
	type ChatMiddlewareContext,
	combineStrategies,
	EventType,
	maxIterations,
	type StreamChunk,
	untilFinishReason,
} from "@tanstack/ai";

export const DEFAULT_KYLA_MAX_ITERATIONS = 25;
export const DEFAULT_KYLA_TURN_BUDGET_MS = 240_000;
export const KYLA_OUT_OF_TIME_MESSAGE =
	'I ran out of time on this turn. Say "continue" and I\'ll pick up where I stopped.';

export interface KylaTimingTelemetry {
	readonly firstTextMs: number | undefined;
	readonly maxModelCallMs: number | undefined;
	readonly modelCalls: number;
	readonly stoppedByBudget: boolean;
}

export type KylaBudgetExhaustedHandler = (
	ctx: ChatMiddlewareContext<unknown>
) => StreamChunk[] | undefined | Promise<StreamChunk[] | undefined>;

export interface KylaTimingMiddlewareOptions {
	readonly maxIterations?: number;
	readonly now?: () => number;
	readonly onBudgetExhausted?: KylaBudgetExhaustedHandler;
	readonly startedAt?: number;
	readonly turnBudgetMs?: number;
}

export interface KylaTimingMiddleware extends ChatMiddleware<unknown> {
	readonly agentLoopStrategy: AgentLoopStrategy;
	readonly getTelemetry: () => KylaTimingTelemetry;
}

export function createOutOfTimeChunks(ctx: ChatMiddlewareContext<unknown>): StreamChunk[] {
	const messageId = ctx.createId("msg");
	const timestamp = Date.now();
	return [
		{
			type: EventType.TEXT_MESSAGE_START,
			messageId,
			role: "assistant",
			timestamp,
		},
		{
			type: EventType.TEXT_MESSAGE_CONTENT,
			messageId,
			delta: KYLA_OUT_OF_TIME_MESSAGE,
			timestamp,
		},
		{
			type: EventType.TEXT_MESSAGE_END,
			messageId,
			timestamp,
		},
	];
}

export function createKylaTimingMiddleware(options: KylaTimingMiddlewareOptions = {}): KylaTimingMiddleware {
	const now = options.now ?? (() => performance.now());
	const startedAt = options.startedAt ?? now();
	const iterationCap = options.maxIterations ?? DEFAULT_KYLA_MAX_ITERATIONS;
	const turnBudgetMs = options.turnBudgetMs ?? DEFAULT_KYLA_TURN_BUDGET_MS;
	const onBudgetExhausted = options.onBudgetExhausted ?? createOutOfTimeChunks;

	let firstTextMs: number | undefined;
	let modelCalls = 0;
	let currentModelCallStartedAt: number | undefined;
	let maxModelCallMs: number | undefined;
	let budgetExceeded = false;
	let stoppedByBudget = false;
	let budgetHandoffEmitted = false;

	const finishModelCall = () => {
		if (currentModelCallStartedAt === undefined) {
			return;
		}
		const elapsedMs = Math.max(0, Math.round(now() - currentModelCallStartedAt));
		currentModelCallStartedAt = undefined;
		maxModelCallMs = maxModelCallMs === undefined ? elapsedMs : Math.max(maxModelCallMs, elapsedMs);
	};

	const budgetStrategy: AgentLoopStrategy = (state) => {
		if (now() - startedAt >= turnBudgetMs) {
			if (state.lastTurnToolCallCount > 0) {
				budgetExceeded = true;
			}
			return false;
		}
		return true;
	};

	const agentLoopStrategy = combineStrategies([
		maxIterations(iterationCap),
		untilFinishReason(["length"]),
		budgetStrategy,
	]);

	return {
		name: "kyla-timing",
		agentLoopStrategy,
		onConfig(ctx) {
			if (ctx.phase === "beforeModel") {
				finishModelCall();
				currentModelCallStartedAt = now();
			}
		},
		onIteration() {
			modelCalls += 1;
		},
		async onChunk(ctx, chunk) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT" && chunk.delta && firstTextMs === undefined) {
				firstTextMs = Math.max(0, Math.round(now() - startedAt));
			}
			if (chunk.type === "RUN_FINISHED" || chunk.type === "RUN_ERROR") {
				finishModelCall();
			}
			if (chunk.type === "RUN_FINISHED" && budgetExceeded && !budgetHandoffEmitted) {
				budgetHandoffEmitted = true;
				stoppedByBudget = true;
				const handoffChunks = await onBudgetExhausted(ctx);
				if (handoffChunks && handoffChunks.length > 0) {
					return [...handoffChunks, chunk];
				}
			}
		},
		onFinish() {
			finishModelCall();
		},
		onAbort() {
			budgetExceeded = false;
			finishModelCall();
		},
		onError() {
			budgetExceeded = false;
			finishModelCall();
		},
		getTelemetry() {
			return {
				firstTextMs,
				maxModelCallMs,
				modelCalls,
				stoppedByBudget,
			};
		},
	};
}
