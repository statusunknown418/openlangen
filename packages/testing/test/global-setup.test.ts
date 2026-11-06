import { expect, it } from "vitest";
import { createTestDatabase } from "../src/global-setup";

it("refuses a database host that isn't local, naming it, before connecting", async () => {
	await expect(createTestDatabase("postgres://user:pass@aws.connect.psdb.cloud:5432/postgres")).rejects.toThrow(
		'Refusing to run tests against database host "aws.connect.psdb.cloud"'
	);
});
