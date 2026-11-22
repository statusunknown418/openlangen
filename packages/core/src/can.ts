import { member, organizationRole } from "@openlangen/db/schema/auth";
import { and, eq, sql } from "drizzle-orm";
import { ac, roles } from "./access";
import { type Actor, type ApiKeyActor, ForbiddenError, type Permission, type Transaction } from "./types";

interface Member {
	id: string;
}

export function can(tx: Transaction, actor: ApiKeyActor, permission: Permission, workspaceId: string): Promise<null>;
export function can(
	tx: Transaction,
	actor: Exclude<Actor, ApiKeyActor>,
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
		.select({
			id: member.id,
			role: member.role,
			customRole: organizationRole.role,
			customPermission: organizationRole.permission,
		})
		.from(member)
		.leftJoin(
			organizationRole,
			and(
				eq(organizationRole.organizationId, member.organizationId),
				sql`${organizationRole.role} = ANY(string_to_array(${member.role}, ','))`
			)
		)
		.where(and(eq(member.organizationId, workspaceId), eq(member.userId, actor.userId)));
	const [found] = rows;
	if (!found) {
		throw new ForbiddenError(permission);
	}
	const allowed = found.role.split(",").some((name) => {
		if (name === "owner" || name === "admin" || name === "member") {
			return roles[name].authorize(permission).success;
		}
		const custom = rows.find(({ customRole }) => customRole === name)?.customPermission;
		// Better Auth stores a custom role's statements as JSON text.
		return custom ? ac.newRole(JSON.parse(custom)).authorize(permission).success : false;
	});
	if (!allowed || (actor.kind === "mcp_client" && !ac.newRole(actor.grants).authorize(permission).success)) {
		throw new ForbiddenError(permission);
	}
	return { id: found.id };
}
