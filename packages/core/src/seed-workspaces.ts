import { createDb, createPool } from "@openlangen/db";
import { ENV } from "@openlangen/db/env";
import { pipeline, workspace } from "@openlangen/db/schema/app";
import { eq, notExists } from "drizzle-orm";
import { seedWorkspace } from "./seed";

const pool = createPool(ENV);
try {
	const db = createDb(pool);
	const missing = await db
		.select({ id: workspace.id })
		.from(workspace)
		.where(notExists(db.select({ id: pipeline.id }).from(pipeline).where(eq(pipeline.workspaceId, workspace.id))));
	for (const { id } of missing) {
		// biome-ignore lint/performance/noAwaitInLoops: backfill one workspace at a time without flooding the shared pool.
		await db.transaction((tx) => seedWorkspace(tx, id));
	}
} finally {
	await pool.end();
}
