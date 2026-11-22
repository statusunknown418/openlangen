import { workspaceMember, workspaceRole } from "@openlangen/db/schema/app";
import { and, eq, sql } from "drizzle-orm";
import { ac, roles } from "./access";
import { type Actor, ForbiddenError, type Permission, type Transaction } from "./types";

type Member = typeof workspaceMember.$inferSelect;
type Key = Extract<Actor, { kind: "api_key" }>;

export function can(tx: Transaction, actor: Key, permission: Permission, workspaceId: string): Promise<null>;
export function can(
	tx: Transaction,
	actor: Exclude<Actor, Key>,
	permission: Permission,
	workspaceId: string
): Promise<Member>;
export function can(tx: Transaction, actor: Actor, permission: Permission, workspaceId: string): Promise<Member | null>;
export async function can(
	tx: Transaction,
	actor: Actor,
	permission: Permission,
	workspaceId: string
): Promise<Member | null> {
	if (actor.kind === "api_key") {
		if (actor.workspaceId !== workspaceId || !ac.newRole(actor.grants).authorize(permission).success) {
			throw new ForbiddenError(permission);
		}
		return null;
	}

	const rows = await tx
		.select({ member: workspaceMember, customRole: workspaceRole })
		.from(workspaceMember)
		.leftJoin(
			workspaceRole,
			and(
				eq(workspaceRole.workspaceId, workspaceMember.workspaceId),
				sql`${workspaceRole.role} = ANY(string_to_array(${workspaceMember.role}, ','))`
			)
		)
		.where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, actor.userId)));
	const member = rows[0]?.member;
	if (!member) {
		throw new ForbiddenError(permission);
	}
	const allowed = member.role.split(",").some((name) => {
		if (name === "owner" || name === "admin" || name === "member") {
			return roles[name].authorize(permission).success;
		}
		const custom = rows.find(({ customRole }) => customRole?.role === name)?.customRole;
		return custom && ac.newRole(custom.permission).authorize(permission).success;
	});
	if (!allowed || (actor.kind === "mcp_client" && !ac.newRole(actor.grants).authorize(permission).success)) {
		throw new ForbiddenError(permission);
	}
	return member;
}
