import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
	resolve: {
		alias: {
			"@": fileURLToPath(new URL("./src", import.meta.url)),
		},
	},
	test: {
		globalSetup: ["@openlangen/testing/zero-global-setup"],
		include: ["test/**/*.test.ts"],
	},
});
