import { ID_PREFIXES, type IdModel, isId } from "@openlangen/id";
import { z } from "zod";

function id(model: IdModel) {
	return z
		.string()
		.startsWith(`${ID_PREFIXES[model]}_`)
		.refine((value) => isId(model, value), `Invalid ${model} ID`);
}

export const stageId = id("stage");
export const dealId = id("deal");
export const pipeline = z.object({
	id: id("pipeline"),
	name: z.string(),
	stages: z.array(z.object({ id: stageId, name: z.string(), position: z.int(), isMeetingStage: z.boolean() })),
});
export const deal = z.object({
	id: dealId,
	name: z.string(),
	amount: z.int().describe("Integer minor units of the deal currency"),
	currency: z
		.string()
		.regex(/^[A-Z]{3}$/)
		.describe("ISO 4217 currency code"),
	pipelineId: id("pipeline"),
	stageId,
	result: z.enum(["won", "lost"]).nullable(),
	createdAt: z.iso.datetime(),
	updatedAt: z.iso.datetime(),
});

export const publicErrors = {
	UNAUTHORIZED: { message: "Invalid or disabled API key" },
	FORBIDDEN: { message: "The API key lacks the required permission" },
	NOT_FOUND: { message: "Resource not found in this workspace" },
	UNPROCESSABLE_CONTENT: {
		message: "Invalid request input",
		data: z.object({
			issues: z.array(z.object({ path: z.array(z.union([z.string(), z.number()])), message: z.string() })),
		}),
	},
	TOO_MANY_REQUESTS: { message: "Rate limit exceeded. Retry after the number of seconds in Retry-After." },
};
