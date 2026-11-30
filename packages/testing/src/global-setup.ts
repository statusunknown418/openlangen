import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import type { TestProject } from "vitest/node";

declare module "vitest" {
	export interface ProvidedContext {
		testDatabaseUrl: string;
	}
}

const MIGRATIONS_FOLDER = fileURLToPath(new URL("../../db/src/migrations", import.meta.url));

/** Fixed dev/test-only password for the `jobs` role; never used on PlanetScale. */
export const DEV_JOBS_PASSWORD = "openlangen-dev-jobs-password";

/** Sets the local/CI dev password on the server-wide `jobs` role. */
export async function setJobsDevPassword(client: Client): Promise<void> {
	await client.query(`ALTER ROLE "jobs" WITH PASSWORD ${client.escapeLiteral(DEV_JOBS_PASSWORD)}`);
}

/** Returns a connection string for the same database, authenticated as the `jobs` role. */
export function toJobsDatabaseUrl(databaseUrl: string): string {
	const url = new URL(databaseUrl);
	url.username = "jobs";
	url.password = DEV_JOBS_PASSWORD;
	return url.href;
}

async function withClient<T>(url: string, run: (client: Client) => Promise<T>): Promise<T> {
	const client = new Client({ connectionString: url });
	await client.connect();
	try {
		return await run(client);
	} finally {
		await client.end();
	}
}

/**
 * Creates a fresh database on the server at `serverUrl` and builds it only from
 * the committed migrations. Refuses any server that isn't local, because it
 * creates and drops databases.
 */
export async function createTestDatabase(serverUrl: string) {
	const url = new URL(serverUrl);
	if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
		throw new Error("The test DATABASE_URL must use postgres:// or postgresql://.");
	}
	// node-postgres accepts host overrides in the query string.
	for (const hostname of [url.hostname, ...url.searchParams.getAll("host")]) {
		if (hostname !== "localhost" && hostname !== "127.0.0.1") {
			throw new Error(
				`Refusing to run tests against database host "${hostname}". Tests create and drop databases, so DATABASE_URL must point at localhost or 127.0.0.1.`
			);
		}
	}

	const name = `openlangen_test_${randomBytes(6).toString("hex")}`;
	await withClient(serverUrl, async (client) => {
		const { rows } = await client.query<{ wal_level: string }>("SHOW wal_level");
		const walLevel = rows[0]?.wal_level;
		if (walLevel !== "logical") {
			throw new Error(
				`The test Postgres runs with wal_level "${walLevel}", but it must be "logical". Start it with \`postgres -c wal_level=logical\` (as \`bun run test\` does), or run \`ALTER SYSTEM SET wal_level = logical\` and restart it.`
			);
		}
		await client.query(`CREATE DATABASE "${name}"`);
	});

	url.pathname = `/${name}`;
	const drop = async () => {
		await withClient(serverUrl, (client) => client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`));
	};

	try {
		await withClient(url.href, (client) => migrate(drizzle({ client }), { migrationsFolder: MIGRATIONS_FOLDER }));
		// Passwords stay out of migrations; serialize the server-wide ALTER ROLE on the shared
		// maintenance database so parallel test suites never hit "tuple concurrently updated".
		await withClient(serverUrl, async (client) => {
			await client.query("BEGIN");
			try {
				await client.query("SELECT pg_advisory_xact_lock(hashtext('openlangen:jobs_dev_password'))");
				await setJobsDevPassword(client);
				await client.query("COMMIT");
			} catch (err) {
				await client.query("ROLLBACK");
				throw err;
			}
		});
	} catch (error) {
		await drop();
		throw error;
	}
	return { url: url.href, drop };
}

/** Vitest global setup: one fresh database per package run, dropped on teardown. */
export default async function setup(project: TestProject) {
	const serverUrl = process.env.DATABASE_URL;
	if (!serverUrl) {
		throw new Error("DATABASE_URL is not set. Run tests with `bun run test`, which loads apps/web/.env.test.");
	}
	const database = await createTestDatabase(serverUrl);
	project.provide("testDatabaseUrl", database.url);
	return database.drop;
}
