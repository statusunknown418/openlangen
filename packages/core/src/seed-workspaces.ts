import { createDb, createPool } from "@openlangen/db";
import { ENV } from "@openlangen/db/env";
import { pipeline } from "@openlangen/db/schema/app";
import { organization } from "@openlangen/db/schema/auth";
import { eq, notExists } from "drizzle-orm";
import { seedWorkspace } from "./seed";

const pool = createPool(ENV);
try {
	const db = createDb(pool);
	const missing = await db
		.select({ id: organization.id })
		.from(organization)
		.where(notExists(db.select({ id: pipeline.id }).from(pipeline).where(eq(pipeline.workspaceId, organization.id))));
	for (const { id } of missing) {
		// biome-ignore lint/performance/noAwaitInLoops: backfill one workspace at a time without flooding the shared pool.
		await db.transaction((tx) => seedWorkspace(tx, id));
	}
} finally {
	await pool.end();
}
