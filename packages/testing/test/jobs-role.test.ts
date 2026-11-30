import { ForbiddenError, moveDealToStage } from "@openlangen/core";
import { sql } from "drizzle-orm";
import { Client } from "pg";
import { expect, it } from "vitest";
import { createSignedInUser, getBetterAuthTableNames, getJobsTestDb, getTestDb } from "../src";
import { createTestDatabase, toJobsDatabaseUrl } from "../src/global-setup";

const ALLOWED_JOBS_AUTH_COLUMNS: Record<string, string[]> = {
	member: ["id", "organization_id", "user_id", "role"],
	organization_role: ["organization_id", "role", "permission"],
};

const EXPECTED_APP_TABLE_PRIVILEGES = ["DELETE", "INSERT", "SELECT", "UPDATE"] as const;
const EXPECTED_APP_COLUMN_PRIVILEGES = ["INSERT", "SELECT", "UPDATE"] as const;

function getPgErrorCode(error: unknown): string | undefined {
	if (typeof error !== "object" || error === null) {
		return undefined;
	}
	if ("code" in error && typeof error.code === "string") {
		return error.code;
	}
	if ("cause" in error) {
		return getPgErrorCode(error.cause);
	}
	return undefined;
}

async function expectPermissionDenied(run: () => Promise<unknown>, context: string) {
	let caught: unknown;
	try {
		await run();
	} catch (error) {
		caught = error;
	}
	expect(caught, `${context}: expected PostgreSQL permission error 42501, but query succeeded`).toBeDefined();
	expect(getPgErrorCode(caught), `${context}: expected SQLSTATE 42501`).toBe("42501");
}

it("creates the jobs role with LOGIN, connection limit 10, and no elevated attributes", async () => {
	const db = getTestDb();
	const { rows } = await db.execute<{
		rolcanlogin: boolean;
		rolconnlimit: number;
		rolsuper: boolean;
		rolcreatedb: boolean;
		rolcreaterole: boolean;
		rolreplication: boolean;
		rolbypassrls: boolean;
	}>(sql`
		SELECT
			rolcanlogin,
			rolconnlimit,
			rolsuper,
			rolcreatedb,
			rolcreaterole,
			rolreplication,
			rolbypassrls
		FROM pg_roles
		WHERE rolname = 'jobs'
	`);

	expect(rows).toEqual([
		{
			rolcanlogin: true,
			rolconnlimit: 10,
			rolsuper: false,
			rolcreatedb: false,
			rolcreaterole: false,
			rolreplication: false,
			rolbypassrls: false,
		},
	]);
});

it("refuses jobs on session and on SELECT * / INSERT for every Better Auth table", async () => {
	const jobsDb = getJobsTestDb();
	const authTables = getBetterAuthTableNames();
	expect(authTables).toContain("session");
	expect(authTables).toContain("member");
	expect(authTables).toContain("organization_role");
	expect(authTables).toContain("jwks");

	await expectPermissionDenied(() => jobsDb.execute(sql`SELECT id FROM "session"`), 'SELECT id FROM "session"');

	await Promise.all(
		authTables.flatMap((table) => {
			const ident = sql.identifier(table);
			return [
				expectPermissionDenied(() => jobsDb.execute(sql`SELECT * FROM ${ident}`), `SELECT * FROM "${table}"`),
				expectPermissionDenied(
					() => jobsDb.execute(sql`INSERT INTO ${ident} DEFAULT VALUES`),
					`INSERT INTO "${table}"`
				),
			];
		})
	);
});

it("allows jobs to read only ADR 0013 membership columns and refuses writes on member and organization_role", async () => {
	const { user, workspace } = await createSignedInUser();
	const jobsDb = getJobsTestDb();

	const memberRows = await jobsDb.execute<{
		id: string;
		organization_id: string;
		user_id: string;
		role: string;
	}>(sql`
		SELECT id, organization_id, user_id, role
		FROM "member"
		WHERE organization_id = ${workspace.id} AND user_id = ${user.id}
	`);
	expect(memberRows.rows).toHaveLength(1);
	expect(memberRows.rows[0]?.role).toBe("owner");

	const roleRows = await jobsDb.execute<{
		organization_id: string;
		role: string;
		permission: string;
	}>(sql`
		SELECT organization_id, role, permission
		FROM "organization_role"
		WHERE organization_id = ${workspace.id}
	`);
	expect(roleRows.rows).toEqual([]);

	await expectPermissionDenied(
		() => jobsDb.execute(sql`SELECT created_at FROM "member"`),
		'SELECT created_at FROM "member"'
	);
	await expectPermissionDenied(
		() => jobsDb.execute(sql`SELECT id FROM "organization_role"`),
		'SELECT id FROM "organization_role"'
	);
	await expectPermissionDenied(() => jobsDb.execute(sql`INSERT INTO "member" DEFAULT VALUES`), 'INSERT INTO "member"');
	await expectPermissionDenied(
		() => jobsDb.execute(sql`UPDATE "member" SET role = 'member' WHERE organization_id = ${workspace.id}`),
		'UPDATE "member"'
	);
	await expectPermissionDenied(
		() => jobsDb.execute(sql`DELETE FROM "member" WHERE organization_id = ${workspace.id}`),
		'DELETE FROM "member"'
	);
	await expectPermissionDenied(
		() => jobsDb.execute(sql`INSERT INTO "organization_role" DEFAULT VALUES`),
		'INSERT INTO "organization_role"'
	);
	await expectPermissionDenied(
		() => jobsDb.execute(sql`UPDATE "organization_role" SET permission = '{}' WHERE organization_id = ${workspace.id}`),
		'UPDATE "organization_role"'
	);
	await expectPermissionDenied(
		() => jobsDb.execute(sql`DELETE FROM "organization_role" WHERE organization_id = ${workspace.id}`),
		'DELETE FROM "organization_role"'
	);
});

it("lets jobs run moveDealToStage for a workspace member and throws ForbiddenError for an outsider", async () => {
	const [owner, outsider] = await Promise.all([createSignedInUser(), createSignedInUser()]);
	const db = getTestDb();
	const [membership, acme, qualified] = await Promise.all([
		db.query.member.findFirst({ where: { organizationId: owner.workspace.id, userId: owner.user.id } }),
		db.query.deal.findFirst({ where: { workspaceId: owner.workspace.id, name: "Acme" } }),
		db.query.stage.findFirst({ where: { workspaceId: owner.workspace.id, name: "Qualified" } }),
	]);
	if (!(membership && acme && qualified)) {
		throw new Error("Workspace lacks membership, Acme deal, or Qualified stage");
	}

	const jobsDb = getJobsTestDb();
	const { deal: moved } = await jobsDb.transaction((tx) =>
		moveDealToStage(
			tx,
			{ kind: "member", userId: owner.user.id },
			{ workspaceId: owner.workspace.id, dealId: acme.id, stageId: qualified.id }
		)
	);
	expect(moved.stageId).toBe(qualified.id);

	const storedDeal = await db.query.deal.findFirst({ where: { id: acme.id } });
	expect(storedDeal?.stageId).toBe(qualified.id);

	const auditRows = await db.query.auditRow.findMany({
		where: { workspaceId: owner.workspace.id, recordId: acme.id },
	});
	expect(auditRows).toEqual([
		expect.objectContaining({
			action: "deal.stage_changed",
			recordId: acme.id,
			changes: { stageId: { from: acme.stageId, to: qualified.id } },
			actorKind: "member",
			actorId: membership.id,
			onBehalfOfMemberId: null,
		}),
	]);

	await expect(
		jobsDb.transaction((tx) =>
			moveDealToStage(
				tx,
				{ kind: "member", userId: outsider.user.id },
				{ workspaceId: owner.workspace.id, dealId: acme.id, stageId: acme.stageId }
			)
		)
	).rejects.toThrow(ForbiddenError);
});

it("enforces the jobs grant convention across every non-system table in the database", async () => {
	const db = getTestDb();
	const authTables = new Set(getBetterAuthTableNames());

	const { rows: tables } = await db.execute<{
		schema_name: string;
		table_name: string;
		table_privs: string[];
		any_col_privs: string[];
		select_cols: string[];
	}>(sql`
		SELECT
			n.nspname AS schema_name,
			c.relname AS table_name,
			ARRAY(
				SELECT p
				FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER']) AS p
				WHERE has_table_privilege('jobs', c.oid, p)
				ORDER BY p
			) AS table_privs,
			ARRAY(
				SELECT p
				FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'REFERENCES']) AS p
				WHERE has_any_column_privilege('jobs', c.oid, p)
				ORDER BY p
			) AS any_col_privs,
			ARRAY(
				SELECT a.attname::text
				FROM pg_attribute a
				WHERE a.attrelid = c.oid
					AND a.attnum > 0
					AND NOT a.attisdropped
					AND has_column_privilege('jobs', c.oid, a.attnum, 'SELECT')
				ORDER BY a.attname
			) AS select_cols
		FROM pg_class c
		JOIN pg_namespace n ON n.oid = c.relnamespace
		WHERE c.relkind IN ('r', 'p')
			AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'drizzle')
			AND n.nspname NOT LIKE 'pg_toast%'
			AND n.nspname NOT LIKE 'pg_temp%'
			AND n.nspname NOT LIKE 'zero%'
		ORDER BY n.nspname, c.relname
	`);

	expect(tables.length).toBeGreaterThan(0);

	for (const row of tables) {
		const qualified = `${row.schema_name}.${row.table_name}`;
		const allowedAuthCols = row.schema_name === "public" ? ALLOWED_JOBS_AUTH_COLUMNS[row.table_name] : undefined;

		if (allowedAuthCols) {
			expect(
				row.table_privs,
				`Better Auth table "${qualified}" must grant jobs no table-level privileges (ADR 0013 allows column-level SELECT only)`
			).toEqual([]);
			expect(
				row.any_col_privs,
				`Better Auth table "${qualified}" must grant jobs column-level SELECT only, never INSERT/UPDATE/REFERENCES`
			).toEqual(["SELECT"]);
			expect(
				row.select_cols,
				`Better Auth table "${qualified}" must grant jobs column SELECT on exactly ADR 0013's columns (${allowedAuthCols.join(", ")})`
			).toEqual(allowedAuthCols.slice().sort());
			continue;
		}

		if (row.schema_name === "public" && authTables.has(row.table_name)) {
			expect(
				row.table_privs,
				`Better Auth table "${qualified}" must grant jobs no table privileges (forbidden by ADR 0013 and AGENTS.md)`
			).toEqual([]);
			expect(
				row.any_col_privs,
				`Better Auth table "${qualified}" must grant jobs no column privileges (forbidden by ADR 0013 and AGENTS.md)`
			).toEqual([]);
			continue;
		}

		expect(
			row.table_privs,
			`App table "${qualified}" must grant jobs exactly SELECT, INSERT, UPDATE, DELETE (no TRUNCATE, REFERENCES, or TRIGGER) in the migration that creates it`
		).toEqual([...EXPECTED_APP_TABLE_PRIVILEGES]);
		expect(row.any_col_privs, `App table "${qualified}" must not grant jobs column-level REFERENCES privilege`).toEqual(
			[...EXPECTED_APP_COLUMN_PRIVILEGES]
		);
	}
});

it("migrates a second fresh database on the same server while jobs already exists", async () => {
	const serverUrl = process.env.DATABASE_URL;
	if (!serverUrl) {
		throw new Error("DATABASE_URL is not set.");
	}
	const second = await createTestDatabase(serverUrl);
	const client = new Client({ connectionString: toJobsDatabaseUrl(second.url) });
	try {
		await client.connect();
		const { rows } = await client.query('SELECT id FROM "deal" LIMIT 1');
		expect(rows).toEqual([]);
		await expectPermissionDenied(() => client.query('SELECT id FROM "session"'), 'second DB SELECT FROM "session"');
	} finally {
		await client.end().catch(() => undefined);
		await second.drop();
	}
});
