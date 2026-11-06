import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { varlockVitePlugin } from "@varlock/vite-integration";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
	server: {
		port: 3001,
	},
	resolve: {
		tsconfigPaths: true,
	},
	plugins: [varlockVitePlugin({ ssrInjectMode: "resolved-env" }), tailwindcss(), tanstackStart(), nitro(), viteReact()],
	// These deployments run the standalone build artifact. Dev keeps Vite's default
	// externals: its SSR module runner can't evaluate CommonJS packages such as react.
	ssr: {
		noExternal: command === "build" ? true : undefined,
	},
}));
