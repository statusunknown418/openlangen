import { defineQueries, defineQuery } from "@rocicorp/zero";
import { z } from "zod";
import { zql } from "./schema";

export const DEFAULT_DEALS_LABEL = "Deals";

export function dealsModuleLabel(labels: readonly { label: string; moduleKey: string }[] | undefined): string {
	return labels?.find((row) => row.moduleKey === "deals")?.label ?? DEFAULT_DEALS_LABEL;
}

export const queries = defineQueries({
	workspaceBySlug: defineQuery(z.object({ slug: z.string().min(1) }), ({ args: { slug }, ctx }) =>
		zql.organization
			.where("slug", slug)
			.whereExists("members", (m) => m.where("userId", ctx.userId))
			.one()
	),
	board: defineQuery(z.object({ workspaceId: z.string().min(1) }), ({ args: { workspaceId }, ctx }) =>
		zql.pipeline
			.where("workspaceId", workspaceId)
			.whereExists("workspace", (w) => w.whereExists("members", (m) => m.where("userId", ctx.userId)))
			.orderBy("createdAt", "asc")
			.orderBy("id", "asc")
			.related("stages", (s) =>
				s
					.where("workspaceId", workspaceId)
					.orderBy("position", "asc")
					.orderBy("id", "asc")
					.related("deals", (d) => d.where("workspaceId", workspaceId).orderBy("position", "asc").orderBy("id", "asc"))
			)
			.one()
	),
	moduleLabels: defineQuery(z.object({ workspaceId: z.string().min(1) }), ({ args: { workspaceId }, ctx }) =>
		zql.labelOverride
			.where("workspaceId", workspaceId)
			.whereExists("workspace", (w) => w.whereExists("members", (m) => m.where("userId", ctx.userId)))
	),
	creditBalance: defineQuery(z.object({ workspaceId: z.string().min(1) }), ({ args: { workspaceId }, ctx }) =>
		zql.creditBalance
			.where("workspaceId", workspaceId)
			.whereExists("workspace", (w) => w.whereExists("members", (m) => m.where("userId", ctx.userId)))
			.one()
	),
});
