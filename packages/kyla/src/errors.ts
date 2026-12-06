import { ForbiddenError, InvalidInputError, NotFoundError, type Permission } from "@openlangen/core";

export interface ToolFailure {
	error: string;
	ok: false;
}

export type ToolResult<TSuccess extends Record<string, unknown>> = ({ ok: true } & TSuccess) | ToolFailure;

function formatForbiddenReason(permission: Permission): string {
	if ("customization" in permission) {
		return "Only admins can rename modules. Ask an admin to do it.";
	}
	const dealActions = permission.deal;
	if (dealActions?.includes("update")) {
		return "You don't have permission to move deals in this workspace.";
	}
	if (dealActions?.includes("read")) {
		return "You don't have permission to view deals in this workspace.";
	}
	return "You don't have permission to do that in this workspace.";
}

function formatNotFoundReason(resource: string): string {
	switch (resource) {
		case "deal":
			return "That deal wasn't found in this workspace.";
		case "stage":
			return "That stage wasn't found in this workspace.";
		case "pipeline":
			return "No deals pipeline was found in this workspace.";
		default:
			return "That item wasn't found in this workspace.";
	}
}

function formatInvalidInputReason(field: string, reason: string): string {
	switch (field) {
		case "dealId":
			return "That doesn't look like a valid deal.";
		case "stageId":
			return reason.includes("pipeline")
				? "That stage belongs to a different pipeline."
				: "That doesn't look like a valid stage.";
		case "moduleKey":
			return "Only the Deals module can be renamed right now.";
		case "label":
			return "Module names must be between 1 and 40 characters.";
		case "position":
			return "That card position isn't valid.";
		default:
			return "That input isn't valid.";
	}
}

export function mapCoreError(error: unknown): string | null {
	if (error instanceof ForbiddenError) {
		return formatForbiddenReason(error.permission);
	}
	if (error instanceof NotFoundError) {
		return formatNotFoundReason(error.resource);
	}
	if (error instanceof InvalidInputError) {
		return formatInvalidInputReason(error.field, error.reason);
	}
	return null;
}

export async function withToolErrors<TSuccess extends Record<string, unknown>>(
	fn: () => Promise<TSuccess>
): Promise<ToolResult<TSuccess>> {
	try {
		const value = await fn();
		return { ok: true, ...value };
	} catch (error) {
		const plainReason = mapCoreError(error);
		if (plainReason !== null) {
			return { ok: false, error: plainReason };
		}
		throw error;
	}
}
