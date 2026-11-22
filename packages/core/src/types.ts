import type { Database } from "@openlangen/db";
import type { RoleStatements, Statements } from "better-auth/plugins/access";
import type { ac } from "./access";

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Grants = Statements;
export type Permission = RoleStatements<typeof ac.statements>;

export type Actor =
	| { kind: "member"; userId: string }
	| { kind: "kyla"; runId: string; userId: string }
	| { kind: "mcp_client"; clientId: string; userId: string; grants: Grants }
	| { kind: "job"; jobId: string; userId: string }
	| { kind: "api_key"; keyId: string; workspaceId: string; grants: Grants };

export type ApiKeyActor = Extract<Actor, { kind: "api_key" }>;

export class ForbiddenError extends Error {
	readonly permission: Permission;
	constructor(permission: Permission) {
		super(`Missing permission: ${JSON.stringify(permission)}`);
		this.name = "ForbiddenError";
		this.permission = permission;
	}
}

export class NotFoundError extends Error {
	readonly resource: string;
	constructor(resource: string) {
		super(`${resource} not found`);
		this.name = "NotFoundError";
		this.resource = resource;
	}
}

export class InvalidInputError extends Error {
	readonly field: string;
	readonly reason: string;
	constructor(field: string, reason: string) {
		super(`${field}: ${reason}`);
		this.name = "InvalidInputError";
		this.field = field;
		this.reason = reason;
	}
}
