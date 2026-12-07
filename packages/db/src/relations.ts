import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

export const relations = {
	...defineRelations(schema, (r) => ({
		pipeline: {
			workspace: r.one.organization({ from: r.pipeline.workspaceId, to: r.organization.id }),
			stages: r.many.stage({ from: r.pipeline.id, to: r.stage.pipelineId }),
			deals: r.many.deal({ from: r.pipeline.id, to: r.deal.pipelineId }),
		},
		stage: {
			workspace: r.one.organization({ from: r.stage.workspaceId, to: r.organization.id }),
			pipeline: r.one.pipeline({ from: r.stage.pipelineId, to: r.pipeline.id }),
			deals: r.many.deal({ from: r.stage.id, to: r.deal.stageId }),
		},
		deal: {
			workspace: r.one.organization({ from: r.deal.workspaceId, to: r.organization.id }),
			pipeline: r.one.pipeline({ from: r.deal.pipelineId, to: r.pipeline.id }),
			stage: r.one.stage({ from: r.deal.stageId, to: r.stage.id }),
		},
		labelOverride: {
			workspace: r.one.organization({ from: r.labelOverride.workspaceId, to: r.organization.id }),
		},
		auditRow: {
			workspace: r.one.organization({ from: r.auditRow.workspaceId, to: r.organization.id }),
		},
		chatThread: {
			workspace: r.one.organization({ from: r.chatThread.workspaceId, to: r.organization.id }),
			messages: r.many.chatMessage({ from: r.chatThread.id, to: r.chatMessage.threadId }),
		},
		chatMessage: {
			thread: r.one.chatThread({ from: r.chatMessage.threadId, to: r.chatThread.id }),
			workspace: r.one.organization({ from: r.chatMessage.workspaceId, to: r.organization.id }),
		},
		usageRow: {
			workspace: r.one.organization({ from: r.usageRow.workspaceId, to: r.organization.id }),
		},
		creditLedgerEntry: {
			workspace: r.one.organization({ from: r.creditLedgerEntry.workspaceId, to: r.organization.id }),
			usageRow: r.one.usageRow({ from: r.creditLedgerEntry.usageRowId, to: r.usageRow.id }),
		},
		creditBalance: {
			workspace: r.one.organization({ from: r.creditBalance.workspaceId, to: r.organization.id }),
		},
	})),
	...schema.authRelations,
};
