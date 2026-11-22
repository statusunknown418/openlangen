import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, memberAc, ownerAc } from "better-auth/plugins/organization/access";

const appStatements = {
	apiKey: ["create", "read", "update", "delete"],
	deal: ["read", "update"],
	customization: ["update"],
} as const;

export const ac = createAccessControl({ ...defaultStatements, ...appStatements });
export const roles = {
	owner: ac.newRole({ ...ownerAc.statements, ...appStatements }),
	admin: ac.newRole({ ...adminAc.statements, ...appStatements }),
	member: ac.newRole({ ...memberAc.statements, deal: appStatements.deal }),
};
