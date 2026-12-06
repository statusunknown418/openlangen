import { readFileSync } from "node:fs";
import { ForbiddenError, InvalidInputError, NotFoundError } from "@openlangen/core";
import { describe, expect, it } from "vitest";
import { kylaTools, recordTools, withToolErrors } from "./index";
import {
	formatFindDealsLabel,
	formatKylaToolCallLabel,
	formatMoveDealToStageLabel,
	formatRenameModuleLabel,
	mergeKylaToolLabelContext,
} from "./labels";

describe("Kyla tool catalogs", () => {
	it("exports find_deals and move_deal_to_stage in recordTools and excludes rename_module (settings rule)", () => {
		const recordToolNames: string[] = recordTools.map((tool) => tool.name);
		expect(recordToolNames).toEqual(["find_deals", "move_deal_to_stage"]);
		expect(recordToolNames).not.toContain("rename_module");
		expect(kylaTools.map((tool) => tool.name)).toEqual(["find_deals", "move_deal_to_stage", "rename_module"]);
	});

	it("keeps the labels subpath free of server-only dependencies", () => {
		const source = readFileSync(new URL("./labels.ts", import.meta.url), "utf8");
		expect(source).not.toContain("@openlangen/db");
		expect(source).not.toContain("@openlangen/core");
		expect(source).not.toContain("drizzle-orm");
		expect(source).not.toContain("node:");
	});
});

describe("withToolErrors", () => {
	it("maps ForbiddenError into plain-language refusal naming the missing right", async () => {
		const moveDenied = await withToolErrors(() => Promise.reject(new ForbiddenError({ deal: ["update"] })));
		expect(moveDenied).toEqual({
			ok: false,
			error: "You don't have permission to move deals in this workspace.",
		});

		const readDenied = await withToolErrors(() => Promise.reject(new ForbiddenError({ deal: ["read"] })));
		expect(readDenied).toEqual({
			ok: false,
			error: "You don't have permission to view deals in this workspace.",
		});

		const renameDenied = await withToolErrors(() => Promise.reject(new ForbiddenError({ customization: ["update"] })));
		expect(renameDenied).toEqual({
			ok: false,
			error: "Only admins can rename modules. Ask an admin to do it.",
		});
	});

	it("maps NotFoundError and InvalidInputError into plain-language reasons without raw IDs", async () => {
		const missingDeal = await withToolErrors(() => Promise.reject(new NotFoundError("deal")));
		expect(missingDeal).toEqual({ ok: false, error: "That deal wasn't found in this workspace." });

		const missingStage = await withToolErrors(() => Promise.reject(new NotFoundError("stage")));
		expect(missingStage).toEqual({ ok: false, error: "That stage wasn't found in this workspace." });

		const emptyLabel = await withToolErrors(() =>
			Promise.reject(new InvalidInputError("label", "must be 1 to 40 characters"))
		);
		expect(emptyLabel).toEqual({ ok: false, error: "Module names must be between 1 and 40 characters." });

		const wrongPipeline = await withToolErrors(() =>
			Promise.reject(new InvalidInputError("stageId", "stage is not in the deal's pipeline"))
		);
		expect(wrongPipeline).toEqual({ ok: false, error: "That stage belongs to a different pipeline." });
	});

	it("rethrows unexpected errors", async () => {
		const boom = new Error("connection terminated");
		await expect(withToolErrors(() => Promise.reject(boom))).rejects.toThrow("connection terminated");
	});
});

describe("plain-language tool label renderers", () => {
	const context = {
		dealNames: new Map([["del_tz4a98xxat96iws9zmbrgj3a", "Acme"]]),
		stageNames: new Map([["stg_tz4a98xxat96iws9zmbrgj3b", "Proposal"]]),
		moduleLabels: { deals: "Deals" },
	};

	it("formats find_deals for in-flight, completed, and refused states without raw JSON or IDs", () => {
		expect(formatFindDealsLabel({ name: "find_deals", state: "awaiting-input" }, context)).toEqual({
			status: "pending",
			text: "Finding deals…",
		});

		expect(
			formatFindDealsLabel({ name: "find_deals", state: "input-complete", input: { query: "Acme" } }, context)
		).toEqual({
			status: "pending",
			text: 'Finding deals matching "Acme"…',
		});

		expect(
			formatFindDealsLabel(
				{ name: "find_deals", state: "input-complete", input: { stageId: "stg_tz4a98xxat96iws9zmbrgj3b" } },
				context
			)
		).toEqual({
			status: "pending",
			text: "Finding deals in Proposal…",
		});

		// Unknown stageId falls back without exposing the raw stg_ ID.
		const unknownStage = formatFindDealsLabel({
			name: "find_deals",
			state: "input-complete",
			input: { stageId: "stg_unknownid00000000000000" },
		});
		expect(unknownStage).toEqual({ status: "pending", text: "Finding deals…" });
		expect(unknownStage.text).not.toContain("stg_");

		expect(
			formatFindDealsLabel({
				name: "find_deals",
				state: "complete",
				output: { ok: true, deals: [{ id: "del_1" }, { id: "del_2" }, { id: "del_3" }], stages: [] },
			})
		).toEqual({ status: "complete", text: "Found 3 deals" });

		expect(
			formatFindDealsLabel({
				name: "find_deals",
				state: "complete",
				output: { ok: true, deals: [{ id: "del_1" }], stages: [] },
			})
		).toEqual({ status: "complete", text: "Found 1 deal" });

		expect(
			formatFindDealsLabel({
				name: "find_deals",
				state: "complete",
				output: { ok: true, deals: [], stages: [] },
			})
		).toEqual({ status: "complete", text: "No deals found" });

		expect(
			formatFindDealsLabel({
				name: "find_deals",
				state: "complete",
				output: { ok: false, error: "You don't have permission to view deals in this workspace." },
			})
		).toEqual({
			status: "error",
			text: "Couldn't find deals: You don't have permission to view deals in this workspace.",
		});
	});

	it("formats move_deal_to_stage for in-flight, completed, and refused states without raw IDs", () => {
		expect(
			formatMoveDealToStageLabel(
				{
					name: "move_deal_to_stage",
					state: "input-complete",
					input: { dealId: "del_tz4a98xxat96iws9zmbrgj3a", stageId: "stg_tz4a98xxat96iws9zmbrgj3b" },
				},
				context
			)
		).toEqual({ status: "pending", text: "Moving Acme…" });

		// Without lookup context, never exposes dealId.
		const noContext = formatMoveDealToStageLabel({
			name: "move_deal_to_stage",
			state: "input-complete",
			input: { dealId: "del_tz4a98xxat96iws9zmbrgj3a", stageId: "stg_tz4a98xxat96iws9zmbrgj3b" },
		});
		expect(noContext).toEqual({ status: "pending", text: "Moving deal…" });
		expect(noContext.text).not.toContain("del_");

		expect(
			formatMoveDealToStageLabel({
				name: "move_deal_to_stage",
				state: "complete",
				output: {
					ok: true,
					dealId: "del_tz4a98xxat96iws9zmbrgj3a",
					dealName: "Acme",
					fromStageId: "stg_1",
					fromStageName: "Lead",
					toStageId: "stg_tz4a98xxat96iws9zmbrgj3b",
					toStageName: "Proposal",
				},
			})
		).toEqual({ status: "complete", text: "Moved Acme to Proposal" });

		expect(
			formatMoveDealToStageLabel(
				{
					name: "move_deal_to_stage",
					state: "complete",
					input: { dealId: "del_tz4a98xxat96iws9zmbrgj3a", stageId: "stg_tz4a98xxat96iws9zmbrgj3b" },
					output: { ok: false, error: "You don't have permission to move deals in this workspace." },
				},
				context
			)
		).toEqual({
			status: "error",
			text: "Couldn't move Acme: You don't have permission to move deals in this workspace.",
		});
	});

	it("formats rename_module for in-flight, completed, and refused states", () => {
		expect(
			formatRenameModuleLabel(
				{ name: "rename_module", state: "input-complete", input: { moduleKey: "deals", label: "Projects" } },
				context
			)
		).toEqual({ status: "pending", text: "Renaming Deals to Projects…" });

		expect(
			formatRenameModuleLabel({
				name: "rename_module",
				state: "complete",
				output: { ok: true, moduleKey: "deals", previousLabel: "Deals", newLabel: "Projects" },
			})
		).toEqual({ status: "complete", text: "Renamed Deals to Projects" });

		expect(
			formatRenameModuleLabel(
				{
					name: "rename_module",
					state: "complete",
					input: { moduleKey: "deals", label: "Projects" },
					output: { ok: false, error: "Only admins can rename modules. Ask an admin to do it." },
				},
				context
			)
		).toEqual({
			status: "error",
			text: "Couldn't rename Deals: Only admins can rename modules. Ask an admin to do it.",
		});
	});

	it("dispatches by tool name via formatKylaToolCallLabel and handles unknown tools safely", () => {
		expect(
			formatKylaToolCallLabel(
				{
					name: "move_deal_to_stage",
					state: "complete",
					output: {
						ok: true,
						dealName: "Acme",
						fromStageName: "Lead",
						toStageName: "Proposal",
					},
				},
				context
			)
		).toEqual({ status: "complete", text: "Moved Acme to Proposal" });

		const unknown = formatKylaToolCallLabel({
			name: "secret_internal_tool",
			state: "input-complete",
			arguments: '{"secretId":"sec_123"}',
		});
		expect(unknown).toEqual({ status: "pending", text: "Working…" });
		expect(unknown.text).not.toContain("secret_internal_tool");
		expect(unknown.text).not.toContain("sec_123");
	});

	it("parses ContentPart[] tool-result fallback output and merges discovered deal/stage names from thread history", () => {
		expect(
			formatMoveDealToStageLabel({
				name: "move_deal_to_stage",
				state: "complete",
				output: [
					{
						type: "text",
						content: JSON.stringify({
							ok: true,
							dealName: "Acme",
							toStageName: "Proposal",
						}),
					},
				],
			})
		).toEqual({ status: "complete", text: "Moved Acme to Proposal" });

		const merged = mergeKylaToolLabelContext([
			{
				parts: [
					{
						type: "tool-call",
						name: "find_deals",
						output: {
							ok: true,
							deals: [{ id: "del_discovered", name: "Globex" }],
							stages: [{ id: "stg_discovered", name: "Negotiation" }],
						},
					},
				],
			},
		]);
		expect(merged.dealNames?.get("del_discovered")).toBe("Globex");
		expect(merged.stageNames?.get("stg_discovered")).toBe("Negotiation");
	});
});
