import { can, ForbiddenError } from "@openlangen/core";
import { isId } from "@openlangen/id";
import type { RouterClient } from "@orpc/server";
import { ORPCError } from "@orpc/server";
import { z } from "zod";

import { protectedProcedure, publicProcedure } from "../index";

// The API key plugin's default maximum name length.
const API_KEY_NAME_MAX_LENGTH = 32;

export const appRouter = {
	healthCheck: publicProcedure.handler(() => "OK"),
	apiKeys: {
		create: protectedProcedure
			.input(
				z.strictObject({
					workspaceId: z.string().refine((id) => isId("organization", id)),
					name: z.string().trim().min(1).max(API_KEY_NAME_MAX_LENGTH),
					access: z.enum(["read", "read_and_move"]),
				})
			)
			.handler(async ({ context, input }) => {
				const userId = context.session.user.id;
				try {
					const member = await context.db.transaction((tx) =>
						can(tx, { kind: "member", userId }, { apiKey: ["create"] }, input.workspaceId)
					);
					const key = await context.auth.api.createApiKey({
						body: {
							configId: "workspace",
							organizationId: input.workspaceId,
							userId,
							name: input.name,
							permissions: { deal: input.access === "read" ? ["read"] : ["read", "update"] },
							metadata: { createdByMemberId: member.id },
						},
					});
					return { id: key.id, name: input.name, start: key.start, secret: key.key };
				} catch (error) {
					if (error instanceof ForbiddenError) {
						throw new ORPCError("FORBIDDEN", { cause: error, message: error.message });
					}
					throw error;
				}
			}),
	},
};
export type AppRouter = typeof appRouter;
export type AppRouterClient = RouterClient<typeof appRouter>;
