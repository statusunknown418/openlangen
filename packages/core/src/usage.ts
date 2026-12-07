import { creditBalance, creditLedgerEntry, usageRow } from "@openlangen/db/schema/app";
import { newId } from "@openlangen/id";
import { eq, sql } from "drizzle-orm";
import { checkId } from "./helpers";
import { type Actor, InvalidInputError, type Transaction } from "./types";

/** One-time $10 included credit grant (10,000,000 micro-credits). */
export const INCLUDED_GRANT_MICRO_CREDITS = 10_000_000;

export const VERCEL_GATEWAY_PROVIDER = "vercel-gateway";

export type KeySource = "platform" | "workspace";

export interface ModelPrice {
	/** Micro-credits per 1,000,000 cache-read input tokens. */
	readonly cacheRead: number;
	/** Micro-credits per 1,000,000 cache-write input tokens (5-minute TTL). */
	readonly cacheWrite: number;
	/** Micro-credits per 1,000,000 uncached input tokens. */
	readonly input: number;
	/** Micro-credits per 1,000,000 output tokens. */
	readonly output: number;
}

export interface UsageTokens {
	readonly cacheReadTokens: number;
	readonly cacheWriteTokens: number;
	readonly inputTokens: number;
	readonly outputTokens: number;
}

/**
 * Date on which provider list prices below were copied from Anthropic's published
 * pricing page (Vercel AI Gateway passes through upstream token rates at 0% markup).
 */
export const MODEL_PRICING_DATE = "2026-12-06";

/**
 * Provider list prices in micro-credits per million tokens (1 credit = $1 = 1,000,000 micro-credits).
 */
export const MODEL_PRICES = {
	"vercel-gateway": {
		// Claude Haiku 5.5 (prompts up to 100K tokens): $0.10/M input, $0.50/M output, $0.01/M cache read, $0.125/M 5m cache write.
		"anthropic/claude-haiku-5.5": {
			input: 100_000,
			output: 500_000,
			cacheRead: 10_000,
			cacheWrite: 125_000,
		},
		// Claude Haiku 4.5: $1.00/M input, $5.00/M output, $0.10/M cache read, $1.25/M 5m cache write.
		"anthropic/claude-haiku-4.5": {
			input: 1_000_000,
			output: 5_000_000,
			cacheRead: 100_000,
			cacheWrite: 1_250_000,
		},
	},
	fake: {
		// Round test prices: $1/M input, $5/M output, $0.10/M cache read, $1.25/M cache write.
		"fake-model": {
			input: 1_000_000,
			output: 5_000_000,
			cacheRead: 100_000,
			cacheWrite: 1_250_000,
		},
	},
} as const satisfies Record<string, Record<string, ModelPrice>>;

const PRICE_TABLE: Readonly<Record<string, Readonly<Record<string, ModelPrice>>>> = MODEL_PRICES;

const TOKENS_PER_MILLION = 1_000_000n;
const HALF_MILLION = 500_000n;

export function getModelPrice(provider: string, model: string): ModelPrice | undefined {
	if (!Object.hasOwn(PRICE_TABLE, provider)) {
		return undefined;
	}
	const models = PRICE_TABLE[provider];
	if (!(models && Object.hasOwn(models, model))) {
		return undefined;
	}
	return models[model];
}

export function assertModelPriced(provider: string, model: string): ModelPrice {
	const price = getModelPrice(provider, model);
	if (!price) {
		throw new Error(
			`Unpriced model "${model}" for provider "${provider}". Add its list prices to MODEL_PRICES in @openlangen/core before starting.`
		);
	}
	return price;
}

function assertNonNegativeInteger(value: number, field: string): void {
	if (!Number.isSafeInteger(value) || value < 0) {
		throw new InvalidInputError(field, "must be a non-negative safe integer");
	}
}

export function computeUsageCostMicroCredits(tokens: UsageTokens, price: ModelPrice): number {
	assertNonNegativeInteger(tokens.inputTokens, "inputTokens");
	assertNonNegativeInteger(tokens.outputTokens, "outputTokens");
	assertNonNegativeInteger(tokens.cacheReadTokens, "cacheReadTokens");
	assertNonNegativeInteger(tokens.cacheWriteTokens, "cacheWriteTokens");

	const numerator =
		BigInt(tokens.inputTokens) * BigInt(price.input) +
		BigInt(tokens.outputTokens) * BigInt(price.output) +
		BigInt(tokens.cacheReadTokens) * BigInt(price.cacheRead) +
		BigInt(tokens.cacheWriteTokens) * BigInt(price.cacheWrite);

	const rounded = (numerator + HALF_MILLION) / TOKENS_PER_MILLION;
	if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) {
		throw new RangeError("Computed usage cost exceeds MAX_SAFE_INTEGER");
	}
	return Number(rounded);
}

/**
 * Idempotently initializes a workspace's `credit_balance` row and records its
 * single one-time $10 `included_grant` ledger entry. Safe under concurrent calls.
 */
export async function ensureIncludedGrant(tx: Transaction, workspaceId: string): Promise<{ granted: boolean }> {
	checkId("organization", workspaceId, "workspaceId");

	const inserted = await tx
		.insert(creditBalance)
		.values({
			workspaceId,
			balance: INCLUDED_GRANT_MICRO_CREDITS,
			updatedAt: sql`clock_timestamp()`,
		})
		.onConflictDoNothing({ target: creditBalance.workspaceId })
		.returning({ workspaceId: creditBalance.workspaceId });

	if (inserted.length === 0) {
		return { granted: false };
	}

	await tx.insert(creditLedgerEntry).values({
		id: newId("creditLedgerEntry"),
		workspaceId,
		kind: "included_grant",
		amount: INCLUDED_GRANT_MICRO_CREDITS,
		usageRowId: null,
		balanceAfter: INCLUDED_GRANT_MICRO_CREDITS,
		createdAt: sql`clock_timestamp()`,
	});

	return { granted: true };
}

export interface RecordUsageInput {
	readonly actorId: string;
	readonly actorKind: Actor["kind"];
	readonly cacheReadTokens: number;
	readonly cacheWriteTokens: number;
	readonly inputTokens: number;
	readonly iteration: number;
	readonly keySource: KeySource;
	readonly model: string;
	readonly onBehalfOfMemberId: string | null;
	readonly outputTokens: number;
	readonly provider: string;
	readonly runId: string | null;
	readonly threadId: string | null;
	readonly usageReported: boolean;
	readonly workspaceId: string;
}

export async function recordUsage(tx: Transaction, input: RecordUsageInput) {
	checkId("organization", input.workspaceId, "workspaceId");
	if (input.onBehalfOfMemberId !== null) {
		checkId("member", input.onBehalfOfMemberId, "onBehalfOfMemberId");
	}
	if (input.runId !== null) {
		checkId("chatRun", input.runId, "runId");
	}
	if (input.threadId !== null) {
		checkId("chatThread", input.threadId, "threadId");
	}
	assertNonNegativeInteger(input.iteration, "iteration");

	const price = assertModelPriced(input.provider, input.model);
	const tokens: UsageTokens = input.usageReported
		? {
				inputTokens: input.inputTokens,
				outputTokens: input.outputTokens,
				cacheReadTokens: input.cacheReadTokens,
				cacheWriteTokens: input.cacheWriteTokens,
			}
		: {
				inputTokens: 0,
				outputTokens: 0,
				cacheReadTokens: 0,
				cacheWriteTokens: 0,
			};
	const cost = input.usageReported ? computeUsageCostMicroCredits(tokens, price) : 0;

	const [insertedUsage] = await tx
		.insert(usageRow)
		.values({
			id: newId("usageRow"),
			workspaceId: input.workspaceId,
			actorKind: input.actorKind,
			actorId: input.actorId,
			onBehalfOfMemberId: input.onBehalfOfMemberId,
			provider: input.provider,
			model: input.model,
			inputTokens: tokens.inputTokens,
			outputTokens: tokens.outputTokens,
			cacheReadTokens: tokens.cacheReadTokens,
			cacheWriteTokens: tokens.cacheWriteTokens,
			inputPrice: price.input,
			outputPrice: price.output,
			cacheReadPrice: price.cacheRead,
			cacheWritePrice: price.cacheWrite,
			cost,
			usageReported: input.usageReported,
			keySource: input.keySource,
			runId: input.runId,
			threadId: input.threadId,
			iteration: input.iteration,
			createdAt: sql`clock_timestamp()`,
		})
		.returning();

	if (!insertedUsage) {
		throw new Error("Usage row insert returned no row");
	}

	if (input.keySource !== "platform" || cost <= 0) {
		return { usageRow: insertedUsage, ledgerEntry: null, balance: null };
	}

	await ensureIncludedGrant(tx, input.workspaceId);

	const [updatedBalance] = await tx
		.update(creditBalance)
		.set({
			balance: sql`${creditBalance.balance} - ${cost}`,
			updatedAt: sql`clock_timestamp()`,
		})
		.where(eq(creditBalance.workspaceId, input.workspaceId))
		.returning({ balance: creditBalance.balance });

	if (!updatedBalance) {
		throw new Error(`Missing credit_balance row for workspace "${input.workspaceId}"`);
	}

	const [ledgerEntry] = await tx
		.insert(creditLedgerEntry)
		.values({
			id: newId("creditLedgerEntry"),
			workspaceId: input.workspaceId,
			kind: "usage_debit",
			amount: -cost,
			usageRowId: insertedUsage.id,
			balanceAfter: updatedBalance.balance,
			createdAt: sql`clock_timestamp()`,
		})
		.returning();

	if (!ledgerEntry) {
		throw new Error("Credit ledger entry insert returned no row");
	}

	return { usageRow: insertedUsage, ledgerEntry, balance: updatedBalance.balance };
}
