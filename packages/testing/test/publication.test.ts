import * as authSchema from "@openlangen/db/schema/auth";
import { getTableName, isTable, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { getTestDb } from "../src";

const ALLOWED_AUTH_COLUMNS: Record<string, string[]> = {
	organization: ["id", "name", "slug", "logo", "default_currency"],
	member: ["id", "organization_id", "user_id", "role"],
};

it("publishes exactly the allowed app tables and ADR 0013 Better Auth column lists", async () => {
	const db = getTestDb();
	const { rows } = await db.execute<{ tablename: string; attnames: string[] }>(sql`
		SELECT tablename, attnames::text[] AS attnames
		FROM pg_publication_tables
		WHERE pubname = 'zero_app'
		ORDER BY tablename
	`);

	const published = new Map(rows.map((row) => [row.tablename, row.attnames]));

	expect([...published.keys()].sort()).toEqual([
		"deal",
		"label_override",
		"member",
		"organization",
		"pipeline",
		"stage",
	]);

	for (const [table, columns] of Object.entries(ALLOWED_AUTH_COLUMNS)) {
		expect(published.get(table)?.slice().sort()).toEqual(columns.slice().sort());
	}

	const authTableNames = Object.values(authSchema)
		.filter((value) => isTable(value))
		.map((table) => getTableName(table));

	// Verify enumeration actually picked up Better Auth tables including jwks.
	expect(authTableNames).toContain("jwks");
	expect(authTableNames).toContain("session");

	const forbiddenAuthTables = authTableNames.filter((name) => !(name in ALLOWED_AUTH_COLUMNS));
	for (const table of forbiddenAuthTables) {
		expect(published.has(table), `Better Auth table "${table}" must not be in zero_app`).toBe(false);
	}
});
