import { createId } from "@paralleldrive/cuid2";

/**
 * Every ID is `<prefix>_<cuid2>`. Keys are Better Auth's logical model names
 * (1.7.12) plus the app's own tables, as fixed in issue #2. Models left out on
 * purpose (`team`, `teamMember`, `deviceCode`, `twoFactor`) throw. A change
 * that enables one, adds a table or mints a new kind of ID adds its prefix
 * here in the same change. Each prefix is 2–4 lowercase letters and names one
 * model.
 */
export const ID_PREFIXES = {
	// Better Auth core
	user: "usr",
	session: "ses",
	account: "acc",
	verification: "ver",
	rateLimit: "rlm",
	// organization plugin
	organization: "org",
	member: "mem",
	invitation: "inv",
	organizationRole: "rol",
	// @better-auth/passkey
	passkey: "pky",
	// @better-auth/api-key
	apikey: "key",
	// @better-auth/sso
	ssoProvider: "sso",
	// @better-auth/scim
	scimConnectionBinding: "scb",
	scimUser: "scu",
	scimGroup: "scg",
	scimGroupMember: "sgm",
	scimSubject: "scs",
	scimIdentityTombstone: "sct",
	scimProjectionGrant: "spg",
	scimManagedConnection: "smc",
	scimManagedCredential: "smk",
	scimManagedConnectionEvent: "sme",
	// @better-auth/mcp / oauth-provider
	oauthClient: "ocl",
	oauthResource: "ors",
	oauthClientResource: "ocr",
	oauthRefreshToken: "ort",
	oauthAccessToken: "oat",
	oauthConsent: "ocn",
	oauthClientAssertion: "oca",
	// jwt
	jwks: "jwk",
	// App tables
	pipeline: "pip",
	stage: "stg",
	deal: "deal",
	auditRow: "aud",
	labelOverride: "lbl",
	usageRow: "usg",
	creditLedgerEntry: "crd",
	job: "job",
	chatRun: "run",
	chatThread: "thr",
	chatMessage: "msg",
} as const;

export type IdModel = keyof typeof ID_PREFIXES;

// cuid2's default length: a lowercase letter, then 23 lowercase letters or digits.
const CUID2 = /^[a-z][a-z0-9]{23}$/;

function prefixOf(model: IdModel): string {
	// Better Auth passes plain strings at runtime, so check own keys only.
	if (!Object.hasOwn(ID_PREFIXES, model)) {
		throw new Error(`No ID prefix for model "${model}". Add one to ID_PREFIXES in @openlangen/id.`);
	}
	return ID_PREFIXES[model];
}

export function newId(model: IdModel): string {
	return `${prefixOf(model)}_${createId()}`;
}

/** Whether `value` is `model`'s prefix, an underscore and a 24-character cuid2. */
export function isId(model: IdModel, value: string): boolean {
	const prefix = `${prefixOf(model)}_`;
	return value.startsWith(prefix) && CUID2.test(value.slice(prefix.length));
}
