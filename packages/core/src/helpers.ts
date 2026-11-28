import { ID_PREFIXES, type IdModel, isId } from "@openlangen/id";
import { type Actor, InvalidInputError } from "./types";

export function checkId(model: IdModel, value: string, field: string) {
	if (typeof value !== "string" || !isId(model, value)) {
		throw new InvalidInputError(field, `expected an ID starting with ${ID_PREFIXES[model]}_`);
	}
}

export function auditActor(actor: Actor, member: { id: string } | null) {
	if (actor.kind === "api_key") {
		return { actorId: actor.keyId, onBehalfOfMemberId: null };
	}
	if (!member) {
		throw new Error("Authorized person-backed actor has no member");
	}
	switch (actor.kind) {
		case "member":
			return { actorId: member.id, onBehalfOfMemberId: null };
		case "kyla":
			return { actorId: actor.runId, onBehalfOfMemberId: member.id };
		case "mcp_client":
			return { actorId: actor.clientId, onBehalfOfMemberId: member.id };
		case "job":
			return { actorId: actor.jobId, onBehalfOfMemberId: member.id };
		default:
			throw new Error("Unknown actor kind");
	}
}
