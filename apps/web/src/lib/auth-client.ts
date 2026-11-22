import { apiKeyClient } from "@better-auth/api-key/client";
import { passkeyClient } from "@better-auth/passkey/client";
import { ac, roles } from "@openlangen/auth/access";
import { polarClient } from "@polar-sh/better-auth/client";
import { emailOTPClient, organizationClient, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
	plugins: [
		polarClient(),
		organizationClient({ ac, roles, dynamicAccessControl: { enabled: true } }),
		apiKeyClient(),
		emailOTPClient(),
		usernameClient(),
		passkeyClient(),
	],
});

/** Username, else name, else email: email-code sign-ups start with an empty name. */
export function displayName(user: {
	displayUsername?: string | null;
	email: string;
	name: string;
	username?: string | null;
}): string {
	return user.displayUsername || user.username || user.name || user.email;
}
