import { defineConfig } from "drizzle-kit";
import "varlock/auto-load";

export default defineConfig({
	schema: "./src/schema/index.ts",
	out: "./src/migrations",
	dialect: "postgresql",
	schemaFilter: ["public"],
	breakpoints: true,
	dbCredentials: {
		//! NOTE: DIRECT CONNECTION SHALL ONLY BE USED FOR MIGRATIONS OR ZERO.DB
		url: process.env.DATABASE_DIRECT || "",
	},
});
