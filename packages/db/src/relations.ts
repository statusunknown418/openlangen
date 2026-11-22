import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

export const relations = {
	...defineRelations(schema, (r) => ({
		workspace: {
			members: r.many.workspaceMember({ from: r.workspace.id, to: r.workspaceMember.workspaceId }),
			roles: r.many.workspaceRole({ from: r.workspace.id, to: r.workspaceRole.workspaceId }),
			pipelines: r.many.pipeline({ from: r.workspace.id, to: r.pipeline.workspaceId }),
			stages: r.many.stage({ from: r.workspace.id, to: r.stage.workspaceId }),
			deals: r.many.deal({ from: r.workspace.id, to: r.deal.workspaceId }),
			auditRows: r.many.auditRow({ from: r.workspace.id, to: r.auditRow.workspaceId }),
		},
		workspaceMember: {
			workspace: r.one.workspace({ from: r.workspaceMember.workspaceId, to: r.workspace.id }),
		},
		workspaceRole: {
			workspace: r.one.workspace({ from: r.workspaceRole.workspaceId, to: r.workspace.id }),
		},
		pipeline: {
			workspace: r.one.workspace({ from: r.pipeline.workspaceId, to: r.workspace.id }),
			stages: r.many.stage({ from: r.pipeline.id, to: r.stage.pipelineId }),
			deals: r.many.deal({ from: r.pipeline.id, to: r.deal.pipelineId }),
		},
		stage: {
			workspace: r.one.workspace({ from: r.stage.workspaceId, to: r.workspace.id }),
			pipeline: r.one.pipeline({ from: r.stage.pipelineId, to: r.pipeline.id }),
			deals: r.many.deal({ from: r.stage.id, to: r.deal.stageId }),
		},
		deal: {
			workspace: r.one.workspace({ from: r.deal.workspaceId, to: r.workspace.id }),
			pipeline: r.one.pipeline({ from: r.deal.pipelineId, to: r.pipeline.id }),
			stage: r.one.stage({ from: r.deal.stageId, to: r.stage.id }),
		},
		auditRow: {
			workspace: r.one.workspace({ from: r.auditRow.workspaceId, to: r.workspace.id }),
		},
	})),
	...schema.authRelations,
};
