import { ac as workspaceAccess } from "@openlangen/core/access";
import type { AccessControl } from "better-auth/plugins/access";

export { roles } from "@openlangen/core/access";

// Better Auth's plugin expects an unscoped newRole factory for dynamic roles.
// 1.7.12 accepts those at runtime but declares the factory with a narrower input.
export const ac = workspaceAccess as typeof workspaceAccess & Pick<AccessControl, "newRole">;
