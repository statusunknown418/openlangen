import { fileURLToPath } from "node:url";
import { $, sleep, spawn, which } from "bun";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";
import { setJobsDevPassword } from "./src/global-setup.ts";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const MIGRATIONS_FOLDER = `${ROOT}/packages/db/src/migrations`;
const COMPOSE_FILE = `${ROOT}/compose.dev.yaml`;
const DEV_DB_URL = "postgres://postgres:postgres@127.0.0.1:54328/openlangen";
const DEV_ZERO_URL = "http://localhost:4848";
const DEV_APP_URL = "http://localhost:3001";
const DEV_AUTH_SECRET = process.env.BETTER_AUTH_SECRET || "openlangen-dev-only-secret-never-use-in-production";

const PG_CONTAINER = "openlangen-dev-postgres";
const ZERO_CONTAINER = "openlangen-dev-zero-cache";
const PG_VOLUME = "openlangen_dev_pg";
const ZERO_VOLUME = "openlangen_dev_zero_replica";
const PG_READY_ATTEMPTS = 30;
const ZERO_READY_ATTEMPTS = 60;
const POLL_INTERVAL_MS = 1000;

const useAppleContainer = process.platform === "darwin" && Boolean(which("container"));
const resetMode = process.argv.includes("--reset");

async function waitForPostgres() {
	for (let attempt = 1; attempt <= PG_READY_ATTEMPTS; attempt += 1) {
		const client = new Client({
			connectionString: DEV_DB_URL,
			connectionTimeoutMillis: POLL_INTERVAL_MS,
		});
		try {
			// biome-ignore lint/performance/noAwaitInLoops: readiness probes must run one at a time.
			await client.connect();
			return;
		} catch (cause) {
			if (attempt === PG_READY_ATTEMPTS) {
				throw new Error("Local dev Postgres did not become ready in time.", { cause });
			}
		} finally {
			await client.end().catch(() => undefined);
		}
		await sleep(POLL_INTERVAL_MS);
	}
}

async function waitForZeroCache() {
	for (let attempt = 1; attempt <= ZERO_READY_ATTEMPTS; attempt += 1) {
		try {
			// biome-ignore lint/performance/noAwaitInLoops: readiness probes must run one at a time.
			const res = await fetch(`${DEV_ZERO_URL}/keepalive`);
			if (res.ok) {
				return;
			}
		} catch {
			// Starting up.
		}
		if (attempt === ZERO_READY_ATTEMPTS) {
			throw new Error("Local dev zero-cache did not become ready at http://localhost:4848/keepalive.");
		}
		await sleep(POLL_INTERVAL_MS);
	}
}

async function resetReplica() {
	if (useAppleContainer) {
		await $`container stop ${ZERO_CONTAINER}`.quiet().nothrow();
		await $`container rm ${ZERO_CONTAINER}`.quiet().nothrow();
		await $`container volume rm ${ZERO_VOLUME}`.quiet().nothrow();
		console.log("Reset local zero-cache replica volume (Apple container).");
		return;
	}
	await $`docker compose -f ${COMPOSE_FILE} stop zero-cache`.nothrow();
	await $`docker compose -f ${COMPOSE_FILE} rm -f zero-cache`.nothrow();
	await $`docker volume rm openlangen-dev_${ZERO_VOLUME}`.nothrow();
	console.log("Reset local zero-cache replica volume (Docker).");
}

async function ensureAppleVolume(name) {
	const inspect = await $`container volume inspect ${name}`.quiet().nothrow();
	if (inspect.exitCode !== 0) {
		await $`container volume create ${name}`;
	}
}

async function startPostgres() {
	console.log("1/4 Starting local Postgres 18 (wal_level=logical)...");
	if (!useAppleContainer) {
		await $`docker compose -f ${COMPOSE_FILE} up -d --wait postgres`;
		return;
	}
	await ensureAppleVolume(PG_VOLUME);
	const existing = await $`container inspect ${PG_CONTAINER}`.quiet().nothrow();
	if (existing.exitCode === 0) {
		await $`container start ${PG_CONTAINER}`;
	} else {
		await $`container run --detach --name ${PG_CONTAINER} --publish 127.0.0.1:54328:5432 --volume ${PG_VOLUME}:/var/lib/postgresql --env POSTGRES_PASSWORD=postgres --env POSTGRES_DB=openlangen docker.io/library/postgres:18 postgres -c wal_level=logical`;
	}
	await waitForPostgres();
}

async function runMigrations() {
	console.log("2/4 Running Drizzle migrations (creates zero_app publication and jobs role)...");
	const client = new Client({ connectionString: DEV_DB_URL });
	await client.connect();
	try {
		await migrate(drizzle({ client }), { migrationsFolder: MIGRATIONS_FOLDER });
		await setJobsDevPassword(client);
	} finally {
		await client.end();
	}
}

async function startZeroCache() {
	console.log("3/4 Starting rocicorp/zero:1.12.0 on port 4848...");
	if (!useAppleContainer) {
		await $`docker compose -f ${COMPOSE_FILE} up -d zero-cache`;
		await waitForZeroCache();
		return;
	}
	await ensureAppleVolume(ZERO_VOLUME);
	const inspectOut = await $`container inspect ${PG_CONTAINER}`.text();
	const [pgInfo] = JSON.parse(inspectOut);
	const network = pgInfo?.status?.networks?.[0];
	const pgIp = network?.ipv4Address?.split("/", 1)[0];
	const hostIp = network?.ipv4Gateway;
	if (!(pgIp && hostIp)) {
		throw new Error(`Could not determine network addresses for ${PG_CONTAINER}.`);
	}
	const containerDbUrl = `postgres://postgres:postgres@${pgIp}:5432/openlangen`;

	// Recreate zero-cache so updated Postgres/host IPs are always fresh.
	await $`container stop ${ZERO_CONTAINER}`.quiet().nothrow();
	await $`container rm ${ZERO_CONTAINER}`.quiet().nothrow();
	await $`container run --detach --name ${ZERO_CONTAINER} --publish 127.0.0.1:4848:4848 --volume ${ZERO_VOLUME}:/data --env ZERO_ADMIN_PASSWORD=dev-admin-password --env ZERO_UPSTREAM_DB=${containerDbUrl} --env ZERO_CVR_DB=${containerDbUrl} --env ZERO_CHANGE_DB=${containerDbUrl} --env ZERO_APP_PUBLICATIONS=zero_app --env ZERO_ENABLE_CRUD_MUTATIONS=false --env ZERO_UPSTREAM_PG_REPLICATION_SLOT_PER_REPLICA=false --env ZERO_QUERY_URL=http://${hostIp}:3001/api/zero/query --env ZERO_MUTATE_URL=http://${hostIp}:3001/api/zero/mutate --env ZERO_REPLICA_FILE=/data/replica.db docker.io/rocicorp/zero:1.12.0`;
	await waitForZeroCache();
}

async function startWebApp() {
	console.log("4/4 Starting web app at http://localhost:3001 ...");
	console.log("    Sign in with any email — codes print to this console when RESEND_API_KEY is unset.");
	const child = spawn(["bunx", "vite", "dev", "--host", "0.0.0.0"], {
		cwd: `${ROOT}/apps/web`,
		stdio: ["inherit", "inherit", "inherit"],
		env: {
			...process.env,
			NODE_ENV: "development",
			DATABASE_URL: DEV_DB_URL,
			DATABASE_DIRECT: DEV_DB_URL,
			ZERO_CACHE_URL: DEV_ZERO_URL,
			BETTER_AUTH_URL: DEV_APP_URL,
			BETTER_AUTH_SECRET: DEV_AUTH_SECRET,
			RESEND_API_KEY: "",
			AUTH_EMAIL_FROM: "",
		},
	});
	const code = await child.exited;
	process.exit(code);
}

if (resetMode) {
	await resetReplica();
	process.exit(0);
}

await startPostgres();
await runMigrations();
await startZeroCache();
await startWebApp();
