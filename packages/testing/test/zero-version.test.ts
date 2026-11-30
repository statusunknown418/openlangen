import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, it } from "vitest";

const execFileAsync = promisify(execFile);

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const SCRIPT_PATH = join(ROOT, "scripts/check-zero-version.mjs");

async function runCheck(args: string[] = []): Promise<{ exitCode: number; stdout: string; stderr: string }> {
	try {
		const { stdout, stderr } = await execFileAsync(process.execPath, [SCRIPT_PATH, ...args], { cwd: ROOT });
		return { exitCode: 0, stdout, stderr };
	} catch (error) {
		const record = error && typeof error === "object" ? error : {};
		const exitCode = "code" in record && typeof record.code === "number" ? record.code : 1;
		const stdout = "stdout" in record && typeof record.stdout === "string" ? record.stdout : "";
		const stderr = "stderr" in record && typeof record.stderr === "string" ? record.stderr : "";
		return { exitCode, stdout, stderr };
	}
}

async function withFixtures(
	packageJson: unknown,
	flyToml: string,
	run: (paths: { packageJsonPath: string; flyTomlPath: string }) => Promise<void>
) {
	const dir = await mkdtemp(join(tmpdir(), "openlangen-zero-version-"));
	const packageJsonPath = join(dir, "package.json");
	const flyTomlPath = join(dir, "fly.toml");
	try {
		await writeFile(packageJsonPath, JSON.stringify(packageJson, null, 2));
		await writeFile(flyTomlPath, flyToml);
		await run({ packageJsonPath, flyTomlPath });
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
}

it("accepts the committed fly.toml image tag matching the workspace catalog version", async () => {
	const result = await runCheck();
	expect(result.exitCode, result.stderr).toBe(0);
});

it("fails when the fly.toml image tag differs from the catalog version", async () => {
	await withFixtures(
		{ workspaces: { catalog: { "@rocicorp/zero": "1.11.4" } } },
		'app = "openlangen-zero"\n\n[build]\nimage = "rocicorp/zero:1.11.3"\n',
		async ({ packageJsonPath, flyTomlPath }) => {
			const result = await runCheck(["--package-json", packageJsonPath, "--fly-toml", flyTomlPath]);
			expect(result.exitCode).not.toBe(0);
			expect(result.stderr).toContain("1.11.4");
			expect(result.stderr).toContain("1.11.3");
		}
	);
});

it("fails when the catalog entry is missing or not pinned to an exact version", async () => {
	await withFixtures(
		{ workspaces: { catalog: { "@rocicorp/zero": "^1.11.4" } } },
		'app = "openlangen-zero"\n\n[build]\nimage = "rocicorp/zero:1.11.4"\n',
		async ({ packageJsonPath, flyTomlPath }) => {
			const result = await runCheck(["--package-json", packageJsonPath, "--fly-toml", flyTomlPath]);
			expect(result.exitCode).not.toBe(0);
			expect(result.stderr).toContain("@rocicorp/zero");
		}
	);
});

it("fails when fly.toml has no [build] rocicorp/zero image tag", async () => {
	await withFixtures(
		{ workspaces: { catalog: { "@rocicorp/zero": "1.11.4" } } },
		'app = "openlangen-zero"\n\n[env]\nimage = "rocicorp/zero:1.11.4"\n',
		async ({ packageJsonPath, flyTomlPath }) => {
			const result = await runCheck(["--package-json", packageJsonPath, "--fly-toml", flyTomlPath]);
			expect(result.exitCode).not.toBe(0);
			expect(result.stderr).toContain("[build]");
		}
	);
});
