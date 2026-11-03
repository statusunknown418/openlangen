import { createPolarCore, type PolarCore } from "@polar-sh/sdk/2026-10";

export const createPolarClient = (config: { POLAR_ACCESS_TOKEN: string }): PolarCore =>
	createPolarCore({
		accessToken: config.POLAR_ACCESS_TOKEN,
		environment: "sandbox",
	});
