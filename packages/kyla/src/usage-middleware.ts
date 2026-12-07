import { type KeySource, type RecordUsageInput, recordUsage, type UsageTokens } from "@openlangen/core";
import type { Database } from "@openlangen/db";
import type { ChatMiddleware, ChatMiddlewareContext, TokenUsage } from "@tanstack/ai";

export interface MappedTokenUsage extends UsageTokens {
	readonly hasCacheWrite1h: boolean;
}

const ZERO_TOKENS: UsageTokens = {
	inputTokens: 0,
	outputTokens: 0,
	cacheReadTokens: 0,
	cacheWriteTokens: 0,
};

/**
 * Maps TanStack AI's `TokenUsage` into the four token buckets stored on `usage_row`:
 * - `cacheReadTokens` = `promptTokensDetails.cachedTokens`
 * - `cacheWriteTokens` = `max(cacheWriteTokens, cacheWrite1hTokens)` because TanStack AI's
 *   `PromptTokensDetails` defines `cacheWrite1hTokens` as the 1-hour retention subset of
 *   `cacheWriteTokens` (while also handling adapters that populate only `cacheWrite1hTokens`)
 * - `inputTokens` = `promptTokens - cacheReadTokens - cacheWriteTokens` (clamped at 0)
 * - `outputTokens` = `completionTokens`
 *
 * Flags `hasCacheWrite1h` whenever unexpected 1-hour cache writes appear so the
 * caller can mark `kyla.cache_write_1h` on the evlog wide event.
 */
export function mapTokenUsage(usage: TokenUsage): MappedTokenUsage {
	const cacheReadTokens = usage.promptTokensDetails?.cachedTokens ?? 0;
	const cacheWriteTotal = usage.promptTokensDetails?.cacheWriteTokens ?? 0;
	const cacheWrite1hTokens = usage.promptTokensDetails?.cacheWrite1hTokens ?? 0;
	const cacheWriteTokens = Math.max(cacheWriteTotal, cacheWrite1hTokens);
	const inputTokens = Math.max(0, usage.promptTokens - cacheReadTokens - cacheWriteTokens);
	const outputTokens = usage.completionTokens;

	return {
		inputTokens,
		outputTokens,
		cacheReadTokens,
		cacheWriteTokens,
		hasCacheWrite1h: cacheWrite1hTokens > 0,
	};
}

export interface KylaUsageTelemetry {
	readonly cacheWrite1h: boolean;
	readonly errors: readonly unknown[];
}

type KylaUsagePersistence =
	| {
			readonly db: Database;
			readonly recordUsageFn?: never;
	  }
	| {
			readonly db?: never;
			readonly recordUsageFn: (input: RecordUsageInput) => Promise<unknown>;
	  };

export type KylaUsageMiddlewareOptions = KylaUsagePersistence & {
	readonly keySource: KeySource;
	readonly onBehalfOfMemberId: string;
	readonly onCacheWrite1h?: () => void;
	readonly onError?: (error: unknown) => void;
	readonly runId: string;
	readonly threadId: string;
	readonly workspaceId: string;
};

export interface KylaUsageMiddleware extends ChatMiddleware<unknown> {
	/** Resolves once every deferred usage and gap-row write queued by this middleware has settled. */
	readonly whenSettled: () => Promise<KylaUsageTelemetry>;
}

export function createKylaUsageMiddleware(options: KylaUsageMiddlewareOptions): KylaUsageMiddleware {
	const persist = options.recordUsageFn
		? options.recordUsageFn
		: (input: RecordUsageInput) => options.db.transaction((tx) => recordUsage(tx, input));
	const unreportedIterations = new Set<number>();
	const pendingWrites: Promise<unknown>[] = [];
	const errors: unknown[] = [];
	let cacheWrite1h = false;
	let gapRowsQueued = false;

	const buildUsageInput = (
		ctx: ChatMiddlewareContext<unknown>,
		iteration: number,
		usageReported: boolean,
		tokens: UsageTokens
	): RecordUsageInput => ({
		workspaceId: options.workspaceId,
		actorKind: "kyla",
		actorId: options.runId,
		onBehalfOfMemberId: options.onBehalfOfMemberId,
		provider: ctx.provider,
		model: ctx.model,
		inputTokens: tokens.inputTokens,
		outputTokens: tokens.outputTokens,
		cacheReadTokens: tokens.cacheReadTokens,
		cacheWriteTokens: tokens.cacheWriteTokens,
		usageReported,
		keySource: options.keySource,
		runId: options.runId,
		threadId: options.threadId,
		iteration,
	});

	const runWrite = async (input: RecordUsageInput): Promise<void> => {
		try {
			await persist(input);
		} catch (error) {
			errors.push(error);
			options.onError?.(error);
		}
	};

	const deferWrite = (ctx: ChatMiddlewareContext<unknown>, input: RecordUsageInput) => {
		const writePromise = runWrite(input);
		pendingWrites.push(writePromise);
		ctx.defer(writePromise);
	};

	const queueGapRows = (ctx: ChatMiddlewareContext<unknown>) => {
		if (gapRowsQueued) {
			return;
		}
		gapRowsQueued = true;
		const missingIterations = [...unreportedIterations].sort((a, b) => a - b);
		unreportedIterations.clear();
		for (const iteration of missingIterations) {
			deferWrite(ctx, buildUsageInput(ctx, iteration, false, ZERO_TOKENS));
		}
	};

	return {
		name: "kyla-usage",
		onIteration(_ctx, info) {
			unreportedIterations.add(info.iteration);
		},
		onUsage(ctx, usage) {
			unreportedIterations.delete(ctx.iteration);
			const mapped = mapTokenUsage(usage);
			if (mapped.hasCacheWrite1h) {
				cacheWrite1h = true;
				options.onCacheWrite1h?.();
			}
			deferWrite(ctx, buildUsageInput(ctx, ctx.iteration, true, mapped));
		},
		onFinish(ctx) {
			queueGapRows(ctx);
		},
		onAbort(ctx) {
			queueGapRows(ctx);
		},
		onError(ctx) {
			queueGapRows(ctx);
		},
		async whenSettled() {
			await Promise.allSettled(pendingWrites);
			return { cacheWrite1h, errors: [...errors] };
		},
	};
}
