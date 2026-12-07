import {
	assertModelPriced,
	computeUsageCostMicroCredits,
	ensureIncludedGrant,
	INCLUDED_GRANT_MICRO_CREDITS,
	MODEL_PRICES,
	MODEL_PRICING_DATE,
	recordUsage,
} from "@openlangen/core";
import { creditBalance, creditLedgerEntry, usageRow } from "@openlangen/db/schema/app";
import { isId, newId } from "@openlangen/id";
import { asc, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createSignedInUser, createTestWorkspace, getTestDb } from "../src";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UNPRICED_MODEL_RE = /unpriced-model/i;
const UNKNOWN_PROVIDER_RE = /unknown-provider/i;

describe("model pricing and micro-credit cost math", () => {
	it("exports priced entries for the configured Vercel AI Gateway model and fake test model", () => {
		expect(MODEL_PRICING_DATE).toMatch(ISO_DATE_RE);
		expect(MODEL_PRICES["vercel-gateway"]["anthropic/claude-haiku-5.5"]).toEqual({
			input: 100_000,
			output: 500_000,
			cacheRead: 10_000,
			cacheWrite: 125_000,
		});
		expect(MODEL_PRICES.fake["fake-model"]).toEqual({
			input: 1_000_000,
			output: 5_000_000,
			cacheRead: 100_000,
			cacheWrite: 1_250_000,
		});

		expect(assertModelPriced("vercel-gateway", "anthropic/claude-haiku-5.5")).toEqual(
			MODEL_PRICES["vercel-gateway"]["anthropic/claude-haiku-5.5"]
		);
		expect(() => assertModelPriced("vercel-gateway", "anthropic/unpriced-model")).toThrow(UNPRICED_MODEL_RE);
		expect(() => assertModelPriced("unknown-provider", "fake-model")).toThrow(UNKNOWN_PROVIDER_RE);
	});

	it("rounds token costs half-up to whole micro-credits", () => {
		const fakePrice = MODEL_PRICES.fake["fake-model"];
		// 10 input * 1_000_000 + 4 output * 5_000_000 + 20 cacheRead * 100_000 + 8 cacheWrite * 1_250_000
		// = 10_000_000 + 20_000_000 + 2_000_000 + 10_000_000 = 42_000_000 / 1_000_000 = 42
		expect(
			computeUsageCostMicroCredits(
				{ inputTokens: 10, outputTokens: 4, cacheReadTokens: 20, cacheWriteTokens: 8 },
				fakePrice
			)
		).toBe(42);

		// 4 * 100_000 = 400_000 -> 0.4 -> rounds down to 0.
		expect(
			computeUsageCostMicroCredits(
				{ inputTokens: 0, outputTokens: 0, cacheReadTokens: 4, cacheWriteTokens: 0 },
				fakePrice
			)
		).toBe(0);

		// 5 * 100_000 = 500_000 -> 0.5 -> rounds half-up to 1.
		expect(
			computeUsageCostMicroCredits(
				{ inputTokens: 0, outputTokens: 0, cacheReadTokens: 5, cacheWriteTokens: 0 },
				fakePrice
			)
		).toBe(1);

		// 15 * 100_000 = 1_500_000 -> 1.5 -> rounds half-up to 2.
		expect(
			computeUsageCostMicroCredits(
				{ inputTokens: 0, outputTokens: 0, cacheReadTokens: 15, cacheWriteTokens: 0 },
				fakePrice
			)
		).toBe(2);

		// 25 * 100_000 = 2_500_000 -> 2.5 -> rounds half-up to 3 (not banker's rounding).
		expect(
			computeUsageCostMicroCredits(
				{ inputTokens: 0, outputTokens: 0, cacheReadTokens: 25, cacheWriteTokens: 0 },
				fakePrice
			)
		).toBe(3);

		// Zero tokens -> 0.
		expect(
			computeUsageCostMicroCredits(
				{ inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
				fakePrice
			)
		).toBe(0);
	});
});

describe("ensureIncludedGrant and recordUsage", () => {
	it("grants 10,000,000 micro-credits automatically when a workspace is created via Better Auth", async () => {
		const { headers } = await createSignedInUser();
		const { workspace } = await createTestWorkspace(headers);
		const db = getTestDb();

		const balance = await db.query.creditBalance.findFirst({ where: { workspaceId: workspace.id } });
		expect(balance?.balance).toBe(10_000_000);

		const entries = await db.select().from(creditLedgerEntry).where(eq(creditLedgerEntry.workspaceId, workspace.id));
		expect(entries).toHaveLength(1);
		expect(entries[0]).toMatchObject({
			workspaceId: workspace.id,
			kind: "included_grant",
			amount: 10_000_000,
			usageRowId: null,
			balanceAfter: 10_000_000,
		});

		// Repeated ensureIncludedGrant adds no second grant.
		await db.transaction((tx) => ensureIncludedGrant(tx, workspace.id));
		const afterEntries = await db
			.select()
			.from(creditLedgerEntry)
			.where(eq(creditLedgerEntry.workspaceId, workspace.id));
		expect(afterEntries).toHaveLength(1);
	});

	it("grants 10,000,000 micro-credits once and stays idempotent across repeated and concurrent calls", async () => {
		const { workspace } = await createSignedInUser();
		const db = getTestDb();

		// Clear any existing balance/ledger rows to test ensureIncludedGrant directly.
		await db.delete(creditLedgerEntry).where(eq(creditLedgerEntry.workspaceId, workspace.id));
		await db.delete(creditBalance).where(eq(creditBalance.workspaceId, workspace.id));

		await Promise.all([
			db.transaction((tx) => ensureIncludedGrant(tx, workspace.id)),
			db.transaction((tx) => ensureIncludedGrant(tx, workspace.id)),
		]);
		await db.transaction((tx) => ensureIncludedGrant(tx, workspace.id));

		const balance = await db.query.creditBalance.findFirst({ where: { workspaceId: workspace.id } });
		expect(balance?.balance).toBe(INCLUDED_GRANT_MICRO_CREDITS);
		expect(INCLUDED_GRANT_MICRO_CREDITS).toBe(10_000_000);

		const entries = await db
			.select()
			.from(creditLedgerEntry)
			.where(eq(creditLedgerEntry.workspaceId, workspace.id))
			.orderBy(asc(creditLedgerEntry.createdAt), asc(creditLedgerEntry.id));

		expect(entries).toHaveLength(1);
		expect(entries[0]).toMatchObject({
			workspaceId: workspace.id,
			kind: "included_grant",
			amount: 10_000_000,
			usageRowId: null,
			balanceAfter: 10_000_000,
		});
		expect(isId("creditLedgerEntry", entries[0]?.id ?? "")).toBe(true);
	});

	it("records usage with price snapshot and atomically debits platform spend, initializing grant if missing", async () => {
		const { user, workspace } = await createSignedInUser();
		const db = getTestDb();
		const member = await db.query.member.findFirst({ where: { organizationId: workspace.id, userId: user.id } });
		if (!member) {
			throw new Error("Expected workspace member");
		}

		// Simulate a legacy workspace that predates the credit grant hook.
		await db.delete(creditLedgerEntry).where(eq(creditLedgerEntry.workspaceId, workspace.id));
		await db.delete(creditBalance).where(eq(creditBalance.workspaceId, workspace.id));

		const runId = newId("chatRun");
		const threadId = newId("chatThread");

		// Two concurrent platform debits: 10*1 + 4*5 = 30 micro-credits, and 20*1 + 6*5 = 50 micro-credits.
		const [first, second] = await Promise.all([
			db.transaction((tx) =>
				recordUsage(tx, {
					workspaceId: workspace.id,
					actorKind: "kyla",
					actorId: runId,
					onBehalfOfMemberId: member.id,
					provider: "fake",
					model: "fake-model",
					inputTokens: 10,
					outputTokens: 4,
					cacheReadTokens: 0,
					cacheWriteTokens: 0,
					usageReported: true,
					keySource: "platform",
					runId,
					threadId,
					iteration: 0,
				})
			),
			db.transaction((tx) =>
				recordUsage(tx, {
					workspaceId: workspace.id,
					actorKind: "kyla",
					actorId: runId,
					onBehalfOfMemberId: member.id,
					provider: "fake",
					model: "fake-model",
					inputTokens: 20,
					outputTokens: 6,
					cacheReadTokens: 0,
					cacheWriteTokens: 0,
					usageReported: true,
					keySource: "platform",
					runId,
					threadId,
					iteration: 1,
				})
			),
		]);

		expect(isId("usageRow", first.usageRow.id)).toBe(true);
		expect(first.usageRow).toMatchObject({
			workspaceId: workspace.id,
			actorKind: "kyla",
			actorId: runId,
			onBehalfOfMemberId: member.id,
			provider: "fake",
			model: "fake-model",
			inputTokens: 10,
			outputTokens: 4,
			cacheReadTokens: 0,
			cacheWriteTokens: 0,
			inputPrice: 1_000_000,
			outputPrice: 5_000_000,
			cacheReadPrice: 100_000,
			cacheWritePrice: 1_250_000,
			cost: 30,
			usageReported: true,
			keySource: "platform",
			runId,
			threadId,
			iteration: 0,
		});
		expect(second.usageRow.cost).toBe(50);

		const balance = await db.query.creditBalance.findFirst({ where: { workspaceId: workspace.id } });
		expect(balance?.balance).toBe(10_000_000 - 30 - 50);

		const entries = await db
			.select()
			.from(creditLedgerEntry)
			.where(eq(creditLedgerEntry.workspaceId, workspace.id))
			.orderBy(asc(creditLedgerEntry.createdAt), asc(creditLedgerEntry.id));

		expect(entries).toHaveLength(3);
		expect(entries[0]?.kind).toBe("included_grant");
		expect(entries[0]?.balanceAfter).toBe(10_000_000);
		expect(entries.at(-1)?.balanceAfter).toBe(balance?.balance);
		const debits = entries.filter((entry) => entry.kind === "usage_debit");
		expect(debits).toHaveLength(2);
		expect(debits.map((d) => d.amount).sort((a, b) => a - b)).toEqual([-50, -30]);
	});

	it("records workspace-key usage and gap rows without debiting credits", async () => {
		const { user, workspace } = await createSignedInUser();
		const db = getTestDb();
		const member = await db.query.member.findFirst({ where: { organizationId: workspace.id, userId: user.id } });
		if (!member) {
			throw new Error("Expected workspace member");
		}
		await db.transaction((tx) => ensureIncludedGrant(tx, workspace.id));

		const runId = newId("chatRun");
		const threadId = newId("chatThread");

		// Own workspace key: priced on usage_row, zero debit.
		const ownKeyResult = await db.transaction((tx) =>
			recordUsage(tx, {
				workspaceId: workspace.id,
				actorKind: "kyla",
				actorId: runId,
				onBehalfOfMemberId: member.id,
				provider: "fake",
				model: "fake-model",
				inputTokens: 100,
				outputTokens: 50,
				cacheReadTokens: 0,
				cacheWriteTokens: 0,
				usageReported: true,
				keySource: "workspace",
				runId,
				threadId,
				iteration: 0,
			})
		);
		expect(ownKeyResult.usageRow.cost).toBe(350);
		expect(ownKeyResult.ledgerEntry).toBeNull();

		// Gap row: usageReported=false forces zero tokens, zero cost, no debit.
		const gapResult = await db.transaction((tx) =>
			recordUsage(tx, {
				workspaceId: workspace.id,
				actorKind: "kyla",
				actorId: runId,
				onBehalfOfMemberId: member.id,
				provider: "fake",
				model: "fake-model",
				inputTokens: 0,
				outputTokens: 0,
				cacheReadTokens: 0,
				cacheWriteTokens: 0,
				usageReported: false,
				keySource: "platform",
				runId,
				threadId,
				iteration: 1,
			})
		);
		expect(gapResult.usageRow).toMatchObject({
			usageReported: false,
			inputTokens: 0,
			outputTokens: 0,
			cacheReadTokens: 0,
			cacheWriteTokens: 0,
			cost: 0,
		});
		expect(gapResult.ledgerEntry).toBeNull();

		const balance = await db.query.creditBalance.findFirst({ where: { workspaceId: workspace.id } });
		expect(balance?.balance).toBe(10_000_000);
		const debits = await db.query.creditLedgerEntry.findMany({
			where: { workspaceId: workspace.id, kind: "usage_debit" },
		});
		expect(debits).toHaveLength(0);
		const rows = await db.select().from(usageRow).where(eq(usageRow.workspaceId, workspace.id));
		expect(rows).toHaveLength(2);
	});
});
