import { creditBalance, deal, labelOverride, pipeline, stage } from "@openlangen/db/schema/app";
import { member, organization } from "@openlangen/db/schema/auth";
import { getTableColumns, getTableName } from "drizzle-orm";
import { expect, it } from "vitest";
import { schema } from "../src/zero/schema";

const PUBLISHED_TABLES = {
	creditBalance: { table: creditBalance, columns: null },
	pipeline: { table: pipeline, columns: null },
	stage: { table: stage, columns: null },
	deal: { table: deal, columns: null },
	labelOverride: { table: labelOverride, columns: null },
	organization: {
		table: organization,
		columns: ["id", "name", "slug", "logo", "defaultCurrency"],
	},
	member: {
		table: member,
		columns: ["id", "organizationId", "userId", "role"],
	},
} as const;

function expectedZeroType(dataType: string, columnType: string) {
	if (columnType === "PgBoolean") {
		return "boolean";
	}
	if (columnType === "PgTimestamp" || columnType === "PgBigInt53" || columnType === "PgInteger") {
		return "number";
	}
	if (dataType === "string" || dataType === "string enum") {
		return "string";
	}
	throw new Error(`Unhandled Drizzle column type: dataType=${dataType} columnType=${columnType}`);
}

it("keeps the hand-written Zero schema aligned with Drizzle tables and ADR 0013 column lists", () => {
	expect(schema.enableLegacyQueries).toBe(false);
	expect(schema.enableLegacyMutators).toBe(false);
	expect(Object.keys(schema.tables).sort()).toEqual(Object.keys(PUBLISHED_TABLES).sort());

	for (const [key, spec] of Object.entries(PUBLISHED_TABLES)) {
		const zeroTable = schema.tables[key as keyof typeof schema.tables];
		const sqlTableName = getTableName(spec.table);
		const zeroTableSqlName = "serverName" in zeroTable && zeroTable.serverName ? zeroTable.serverName : zeroTable.name;
		expect(zeroTableSqlName).toBe(sqlTableName);

		const drizzleColumns = getTableColumns(spec.table) as Record<
			string,
			{ columnType: string; dataType: string; name: string; notNull: boolean }
		>;
		const zeroColumns = zeroTable.columns as Record<string, { optional?: boolean; serverName?: string; type: string }>;
		const expectedColumnKeys = spec.columns ? [...spec.columns] : Object.keys(drizzleColumns);
		expect(Object.keys(zeroColumns).sort()).toEqual(expectedColumnKeys.sort());

		for (const colKey of expectedColumnKeys) {
			const drizzleCol = drizzleColumns[colKey];
			const zeroCol = zeroColumns[colKey];
			if (!(drizzleCol && zeroCol)) {
				throw new Error(`Missing column ${key}.${colKey} in Drizzle or Zero schema`);
			}
			const zeroColSqlName = zeroCol.serverName ?? colKey;
			expect(zeroColSqlName).toBe(drizzleCol.name);
			expect(Boolean(zeroCol.optional)).toBe(!drizzleCol.notNull);
			expect(zeroCol.type).toBe(expectedZeroType(drizzleCol.dataType, drizzleCol.columnType));
		}
	}
});
