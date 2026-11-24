import { $, sleep, which } from "bun";
import { Client } from "pg";
import compose from "./compose.yaml";

if (process.platform !== "darwin" || !which("container")) {
	await $`docker compose -f ${import.meta.dir}/compose.yaml up -d --wait`;
} else {
	const name = `${compose.name}-postgres`;
	const { command, environment, image, ports, tmpfs, healthcheck } = compose.services.postgres;
	const [{ host_ip: host, published, target }] = ports;
	const existing = await $`container inspect ${name}`.quiet().nothrow();
	if (existing.exitCode === 0) {
		await $`container start ${name}`;
	} else {
		await $`container run --detach --rm --name ${name} --publish ${host}:${published}:${target} --tmpfs ${tmpfs[0]} --env POSTGRES_PASSWORD=${environment.POSTGRES_PASSWORD} ${image} ${command}`;
	}

	// Guest readiness can precede port forwarding. Connect through the same host endpoint as Vitest.
	for (let attempt = 1; attempt <= healthcheck.retries; attempt += 1) {
		const client = new Client({
			host,
			port: Number(published),
			database: "postgres",
			user: "postgres",
			password: environment.POSTGRES_PASSWORD,
			connectionTimeoutMillis: 1000,
		});
		try {
			// biome-ignore lint/performance/noAwaitInLoops: readiness probes must run one at a time.
			await client.connect();
			break;
		} catch (cause) {
			if (attempt === healthcheck.retries) {
				throw new Error(`Test Postgres is not ready. Check: container logs ${name}`, { cause });
			}
		} finally {
			await client.end();
		}
		await sleep(1000);
	}
}
