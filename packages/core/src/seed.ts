import { deal, pipeline, stage } from "@openlangen/db/schema/app";
import { organization } from "@openlangen/db/schema/auth";
import { newId } from "@openlangen/id";
import { eq } from "drizzle-orm";
import { generateNKeysBetween } from "fractional-indexing";
import { NotFoundError, type Transaction } from "./types";

interface SampleStage {
	deals: { name: string; amount: number; currency?: "EUR"; result?: "won" | "lost" }[];
	name: string;
}

// Sample prices in whole major units; ten inherit the workspace currency.
const samples: SampleStage[] = [
	{
		name: "Lead",
		deals: [
			{ name: "Acme", amount: 4500 },
			{ name: "Cedar Labs", amount: 1000 },
			{ name: "Onda", amount: 2400, currency: "EUR" },
		],
	},
	{
		name: "Qualified",
		deals: [
			{ name: "Lumen Studio", amount: 7800 },
			{ name: "Fable Supply", amount: 1500 },
		],
	},
	{
		name: "Meeting booked",
		deals: [
			{ name: "Northstar", amount: 12_000 },
			{ name: "Fieldworks", amount: 25_000 },
		],
	},
	{
		name: "Proposal",
		deals: [
			{ name: "Boreal", amount: 9500, currency: "EUR" },
			{ name: "Granite Systems", amount: 30_000 },
		],
	},
	{
		name: "Negotiation",
		deals: [
			{ name: "Peak Electric", amount: 54_000 },
			{ name: "Vale Foods", amount: 60_000, result: "won" },
			{ name: "Tidewater", amount: 4100, result: "lost" },
		],
	},
];

function minorUnitsPerMajor(currency: string): number {
	const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
	return 10 ** (digits ?? 2);
}

export async function seedWorkspace(tx: Transaction, workspaceId: string): Promise<void> {
	// Lock a row that exists even before the first pipeline; competing seeders then recheck under the lock.
	const [target] = await tx
		.select({ currency: organization.defaultCurrency })
		.from(organization)
		.where(eq(organization.id, workspaceId))
		.for("update");
	if (!target) {
		throw new NotFoundError("workspace");
	}
	const [existing] = await tx
		.select({ id: pipeline.id })
		.from(pipeline)
		.where(eq(pipeline.workspaceId, workspaceId))
		.limit(1);
	if (existing) {
		return;
	}
	const pipelineId = newId("pipeline");
	await tx.insert(pipeline).values({ id: pipelineId, workspaceId, name: "Sales" });
	const positions = generateNKeysBetween(null, null, samples.length);
	const stages = samples.map(({ name, deals }, index) => {
		const position = positions[index];
		if (!position) {
			throw new Error(`Missing position key for stage ${index}`);
		}
		return {
			row: { id: newId("stage"), workspaceId, pipelineId, position, name, isMeetingStage: name === "Meeting booked" },
			deals,
		};
	});
	await tx.insert(stage).values(stages.map(({ row }) => row));
	await tx.insert(deal).values(
		stages.flatMap(({ row, deals }) => {
			const dealPositions = generateNKeysBetween(null, null, deals.length);
			return deals.map(({ name, amount, result, currency }, index) => {
				const position = dealPositions[index];
				if (!position) {
					throw new Error(`Missing position key for deal ${index} in stage ${row.name}`);
				}
				return {
					workspaceId,
					pipelineId,
					stageId: row.id,
					position,
					name,
					result,
					currency: currency ?? target.currency,
					amount: amount * minorUnitsPerMajor(currency ?? target.currency),
				};
			});
		})
	);
}
