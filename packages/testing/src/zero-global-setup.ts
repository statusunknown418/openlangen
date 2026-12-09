import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { promisify } from "node:util";
import { Client } from "pg";
import type { TestProject } from "vitest/node";
import { createTestDatabase } from "./global-setup";

const execFileAsync = promisify(execFile);

const ZERO_IMAGE = "docker.io/rocicorp/zero:1.12.0";
const READY_ATTEMPTS = 60;
const READY_DELAY_MS = 1000;

async function hasBinary(name: string): Promise<boolean> {
	try {
		await execFileAsync("which", [name]);
		return true;
	} catch {
		return false;
	}
}

function getFreePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const server = createServer();
		server.unref();
		server.on("error", reject);
		server.listen(0, "127.0.0.1", () => {
			const address = server.address();
			if (!address || typeof address === "string") {
				server.close();
				reject(new Error("Could not allocate a free loopback port"));
				return;
			}
			const { port } = address;
			server.close(() => resolve(port));
		});
	});
}

async function resolveApplePostgresHost(): Promise<string> {
	const { stdout } = await execFileAsync("container", ["inspect", "openlangen-test-postgres"]);
	const [inspected] = JSON.parse(stdout) as [{ status?: { networks?: { ipv4Address?: string }[] } }];
	const cidr = inspected.status?.networks?.[0]?.ipv4Address;
	if (!cidr) {
		throw new Error("Could not find IPv4 address for Apple container openlangen-test-postgres.");
	}
	return cidr.split("/", 1)[0] ?? cidr;
}

function replaceHostAndPort(urlString: string, host: string, port?: string): string {
	const parsed = new URL(urlString);
	parsed.hostname = host;
	if (port !== undefined) {
		parsed.port = port;
	}
	return parsed.href;
}

async function waitForZeroReady(port: number, databaseUrl: string, containerRuntime: string, containerName: string) {
	for (let attempt = 1; attempt <= READY_ATTEMPTS; attempt += 1) {
		try {
			// biome-ignore lint/performance/noAwaitInLoops: readiness probes must run sequentially.
			const response = await fetch(`http://127.0.0.1:${port}/keepalive`);
			if (response.ok) {
				const client = new Client({ connectionString: databaseUrl });
				await client.connect();
				try {
					const { rows } = await client.query<{ exists: boolean }>(
						"SELECT to_regclass('zero_0.clients') IS NOT NULL AS exists"
					);
					if (rows[0]?.exists) {
						return;
					}
				} finally {
					await client.end();
				}
			}
		} catch {
			// Still starting up.
		}
		if (attempt === READY_ATTEMPTS) {
			let logs = "";
			try {
				const out = await execFileAsync(containerRuntime, ["logs", containerName]);
				logs = `\n${out.stdout}\n${out.stderr}`;
			} catch {
				// Ignore log fetch errors.
			}
			throw new Error(`zero-cache (${containerName}) did not become ready in ${READY_ATTEMPTS}s.${logs}`);
		}
		await new Promise((resolve) => setTimeout(resolve, READY_DELAY_MS));
	}
}

function zeroCacheEnvArgs(containerDbUrl: string, extraEnv: string[] = []): string[] {
	return [
		...extraEnv,
		"--env",
		"ZERO_ADMIN_PASSWORD=test-admin-password",
		"--env",
		`ZERO_UPSTREAM_DB=${containerDbUrl}`,
		"--env",
		`ZERO_CVR_DB=${containerDbUrl}`,
		"--env",
		`ZERO_CHANGE_DB=${containerDbUrl}`,
		"--env",
		"ZERO_APP_PUBLICATIONS=zero_app",
		"--env",
		"ZERO_ENABLE_CRUD_MUTATIONS=false",
		"--env",
		"ZERO_UPSTREAM_PG_REPLICATION_SLOT_PER_REPLICA=false",
		"--env",
		"ZERO_QUERY_URL=http://127.0.0.1:3001/api/zero/query",
		"--env",
		"ZERO_MUTATE_URL=http://127.0.0.1:3001/api/zero/mutate",
		"--env",
		"ZERO_REPLICA_FILE=/tmp/zero-replica.db",
	];
}

async function startTestZeroCache(databaseUrl: string) {
	const useAppleContainer = process.platform === "darwin" && (await hasBinary("container"));
	const runtime = useAppleContainer ? "container" : "docker";
	const name = `openlangen-test-zero-${randomBytes(4).toString("hex")}`;
	const port = await getFreePort();

	let networkArgs: string[];
	let containerDbUrl = databaseUrl;
	let extraEnv: string[] = [];

	if (useAppleContainer) {
		const pgIp = await resolveApplePostgresHost();
		containerDbUrl = replaceHostAndPort(databaseUrl, pgIp, "5432");
		networkArgs = ["--publish", `127.0.0.1:${port}:4848`];
	} else if (process.platform === "linux") {
		networkArgs = ["--network", "host"];
		extraEnv = ["--env", `ZERO_PORT=${port}`];
	} else {
		containerDbUrl = replaceHostAndPort(databaseUrl, "host.docker.internal");
		networkArgs = ["--publish", `127.0.0.1:${port}:4848`];
	}

	const args = [
		"run",
		"--detach",
		"--rm",
		"--name",
		name,
		...networkArgs,
		...zeroCacheEnvArgs(containerDbUrl, extraEnv),
		ZERO_IMAGE,
	];

	await execFileAsync(runtime, args);

	const stop = async () => {
		try {
			await execFileAsync(runtime, ["stop", name]);
		} catch {
			// Container may already have exited and been removed.
		}
	};

	try {
		await waitForZeroReady(port, databaseUrl, runtime, name);
	} catch (error) {
		await stop();
		throw error;
	}

	return { stop };
}

/** Vitest global setup for Zero-backed suites: migrates a fresh DB and starts zero-cache to initialize `zero_0`. */
export default async function setup(project: TestProject) {
	const serverUrl = process.env.DATABASE_URL;
	if (!serverUrl) {
		throw new Error("DATABASE_URL is not set. Run tests with `bun run test`, which loads apps/web/.env.test.");
	}
	const database = await createTestDatabase(serverUrl);
	let zero: { stop: () => Promise<void> } | undefined;
	try {
		zero = await startTestZeroCache(database.url);
	} catch (error) {
		await database.drop();
		throw error;
	}
	project.provide("testDatabaseUrl", database.url);
	return async () => {
		await zero?.stop();
		await database.drop();
	};
}
