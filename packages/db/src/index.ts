import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { DatabaseConfig } from "./config";
import { relations } from "./relations";

export const createPool = (env: DatabaseConfig) => {
	const pool = new Pool({
		connectionString: env.DATABASE_URL,
		max: 5,
		idleTimeoutMillis: 5000, // Vercel guidance; also how long attachDatabasePool holds the instance
		connectionTimeoutMillis: 5000, // fail fast instead of queueing forever
		maxLifetimeSeconds: 60 * 60, // PlanetScale: recycle connections well under 24h
	});

	pool.on("error", (err) => console.error("pg pool idle client error", err));
	return pool;
};

export function createDb(pool: Pool) {
	return drizzle({ relations, client: pool });
}

export type Database = ReturnType<typeof createDb>;
