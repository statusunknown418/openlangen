import { auditRow, labelOverride } from "@openlangen/db/schema/app";
import { newId } from "@openlangen/id";
import { and, eq, sql } from "drizzle-orm";
import { can } from "./can";
import { auditActor, checkId } from "./helpers";
import { type Actor, ForbiddenError, InvalidInputError, type Transaction } from "./types";

export const DEFAULT_MODULE_LABELS = {
	deals: "Deals",
} as const;

export type ModuleKey = keyof typeof DEFAULT_MODULE_LABELS;

const MAX_LABEL_LENGTH = 40;
const CUSTOMIZATION_UPDATE = { customization: ["update"] } as const;

export async function renameModule(
	tx: Transaction,
	actor: Actor,
	{
		workspaceId,
		moduleKey,
		label,
		id,
	}: {
		workspaceId: string;
		moduleKey: string;
		label: string;
		id: string;
	}
) {
	checkId("organization", workspaceId, "workspaceId");
	checkId("labelOverride", id, "id");
	if (moduleKey !== "deals") {
		throw new InvalidInputError("moduleKey", "must be deals");
	}
	const trimmed = typeof label === "string" ? label.trim() : "";
	if (trimmed.length < 1 || trimmed.length > MAX_LABEL_LENGTH) {
		throw new InvalidInputError("label", `must be 1 to ${MAX_LABEL_LENGTH} characters`);
	}
	// Settings rule: only human members and Kyla acting on their behalf may rename modules.
	if (actor.kind !== "member" && actor.kind !== "kyla") {
		throw new ForbiddenError(CUSTOMIZATION_UPDATE);
	}
	const member = await can(tx, actor, CUSTOMIZATION_UPDATE, workspaceId);

	const match = and(eq(labelOverride.workspaceId, workspaceId), eq(labelOverride.moduleKey, moduleKey));
	const [current] = await tx.select().from(labelOverride).where(match).for("update");
	const previousLabel = current?.label ?? DEFAULT_MODULE_LABELS[moduleKey];
	if (trimmed === previousLabel) {
		return { labelOverride: current ?? null, previousLabel };
	}

	const [saved] = current
		? await tx
				.update(labelOverride)
				.set({ label: trimmed, updatedAt: sql`clock_timestamp()` })
				.where(eq(labelOverride.id, current.id))
				.returning()
		: await tx
				.insert(labelOverride)
				.values({ id, workspaceId, moduleKey, label: trimmed })
				.onConflictDoUpdate({
					target: [labelOverride.workspaceId, labelOverride.moduleKey],
					set: { label: trimmed, updatedAt: sql`clock_timestamp()` },
				})
				.returning();
	if (!saved) {
		throw new Error("Label override write returned no row");
	}

	await tx.insert(auditRow).values({
		id: newId("auditRow"),
		workspaceId,
		action: "module.renamed",
		recordId: saved.id,
		changes: { label: { from: previousLabel, to: trimmed } },
		actorKind: actor.kind,
		...auditActor(actor, member),
	});

	return { labelOverride: saved, previousLabel };
}
