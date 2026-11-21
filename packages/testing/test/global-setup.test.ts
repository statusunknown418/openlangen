import { expect, it } from "vitest";
import { createTestDatabase } from "../src/global-setup";

it("refuses a database host that isn't local, naming it, before connecting", async () => {
	await expect(createTestDatabase("postgres://user:pass@aws.connect.psdb.cloud:5432/postgres")).rejects.toThrow(
		'Refusing to run tests against database host "aws.connect.psdb.cloud"'
	);
});

it("checks the query-string host as well as the URL hostname", async () => {
	await expect(createTestDatabase("postgres://localhost/postgres?host=127.0.0.2")).rejects.toThrow(
		'Refusing to run tests against database host "127.0.0.2"'
	);
});

it("accepts only Postgres TCP URLs", async () => {
	await expect(createTestDatabase("socket://localhost/postgres")).rejects.toThrow("postgres:// or postgresql://");
});
