import { createServerFn } from "@tanstack/react-start";

import { authMiddleware } from "@/middleware/auth";
import { db } from "@/services";

/** Where `/` sends the visitor: nowhere when signed out, else the slug of their oldest workspace. */
export const getHomeWorkspace = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.handler(async ({ context }) => {
		if (!context.session) {
			return { signedIn: false, slug: null };
		}
		const membership = await db.query.member.findFirst({
			where: { userId: context.session.user.id },
			orderBy: { createdAt: "asc" },
			with: { organization: { columns: { slug: true } } },
		});
		return { signedIn: true, slug: membership?.organization?.slug ?? null };
	});

/** The workspace behind `slug`, only when the signed-in user is a member: a non-member can't tell it exists. */
export const getWorkspace = createServerFn({ method: "GET" })
	.middleware([authMiddleware])
	.validator((slug: string) => slug)
	.handler(async ({ context, data: slug }) => {
		if (!context.session) {
			return null;
		}
		const membership = await db.query.member.findFirst({
			where: { userId: context.session.user.id, organization: { slug } },
			with: { organization: { columns: { id: true, name: true, slug: true } } },
		});
		return membership?.organization ?? null;
	});
