import { defineMutator, defineMutators } from "@rocicorp/zero";
import { z } from "zod";
import { zql } from "./schema";

export const moveToStageArgs = z.object({
	workspaceId: z.string(),
	dealId: z.string(),
	stageId: z.string(),
	position: z.string().optional(),
});

export const renameModuleArgs = z.object({
	workspaceId: z.string(),
	moduleKey: z.string(),
	label: z.string(),
	id: z.string(),
});

export const mutators = defineMutators({
	deal: {
		moveToStage: defineMutator(moveToStageArgs, async ({ tx, args }) => {
			await tx.mutate.deal.update({
				id: args.dealId,
				stageId: args.stageId,
				...(args.position === undefined ? {} : { position: args.position }),
				updatedAt: Date.now(),
			});
		}),
	},
	customization: {
		renameModule: defineMutator(renameModuleArgs, async ({ tx, args }) => {
			const trimmed = args.label.trim();
			const existing = await tx.run(
				zql.labelOverride.where("workspaceId", args.workspaceId).where("moduleKey", args.moduleKey).one()
			);
			const now = Date.now();
			if (existing) {
				await tx.mutate.labelOverride.update({
					id: existing.id,
					label: trimmed,
					updatedAt: now,
				});
			} else {
				await tx.mutate.labelOverride.insert({
					id: args.id,
					workspaceId: args.workspaceId,
					moduleKey: args.moduleKey,
					label: trimmed,
					createdAt: now,
					updatedAt: now,
				});
			}
		}),
	},
});
