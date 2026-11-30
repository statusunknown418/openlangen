import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LINE_SPLIT_RE = /\r?\n/;
const PINNED_VERSION_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SECTION_HEADER_RE = /^\[\[?\s*([^\]\s]+)\s*\]\]?$/;
const BUILD_IMAGE_RE = /^image\s*=\s*(?:"([^"]+)"|'([^']+)')(?:\s*#.*)?$/;
const ZERO_IMAGE_RE = /^(?:docker\.io\/)?rocicorp\/zero:([^\s]+)$/;

function fail(message) {
	console.error(message);
	process.exit(1);
}

function readCatalogZeroVersion(filePath) {
	const raw = readFileSync(filePath, "utf8");
	const pkg = JSON.parse(raw);
	const version = pkg?.workspaces?.catalog?.["@rocicorp/zero"];
	if (typeof version !== "string" || !PINNED_VERSION_RE.test(version)) {
		fail(
			`Expected workspaces.catalog["@rocicorp/zero"] in ${filePath} to be a pinned exact version, got ${JSON.stringify(version)}.`
		);
	}
	return version;
}

function readFlyBuildImage(filePath) {
	const raw = readFileSync(filePath, "utf8");
	let section = "";
	for (const rawLine of raw.split(LINE_SPLIT_RE)) {
		const line = rawLine.trim();
		if (line.length === 0 || line.startsWith("#")) {
			continue;
		}
		const headerMatch = SECTION_HEADER_RE.exec(line);
		if (headerMatch) {
			section = headerMatch[1] ?? "";
			continue;
		}
		if (section === "build") {
			const imageMatch = BUILD_IMAGE_RE.exec(line);
			if (imageMatch) {
				return imageMatch[1] ?? imageMatch[2] ?? "";
			}
		}
	}
	fail(`Missing image under [build] in ${filePath}.`);
}

const { values } = parseArgs({
	options: {
		"package-json": { type: "string", default: join(ROOT, "package.json") },
		"fly-toml": { type: "string", default: join(ROOT, "packages/infra/fly.toml") },
	},
});

const packageJsonPath = values["package-json"];
const flyTomlPath = values["fly-toml"];

const catalogVersion = readCatalogZeroVersion(packageJsonPath);
const image = readFlyBuildImage(flyTomlPath);
const zeroMatch = ZERO_IMAGE_RE.exec(image);
if (!zeroMatch) {
	fail(`Expected [build] image in ${flyTomlPath} to be rocicorp/zero:<version>, got ${JSON.stringify(image)}.`);
}

const [, imageTag] = zeroMatch;
if (imageTag !== catalogVersion) {
	fail(
		`zero-cache image tag (${imageTag}) in ${flyTomlPath} does not match @rocicorp/zero (${catalogVersion}) in ${packageJsonPath}.`
	);
}

console.log(`zero-cache image tag matches @rocicorp/zero catalog version (${catalogVersion}).`);
