## Answers (2026-11-05)

Scope: Better Auth **1.7.12** (`bun.lock`; installed at `node_modules/.bun/better-auth@1.7.12+417c45b71ffe198b`) and the `@better-auth/{mcp,oauth-provider,api-key,scim}@1.7.12` packages that the POC will add. Exit test 3 in `docs/plan.md:62` says: "Removing a member stops their chat and MCP calls on the next request."

Sources:
- **T**: GitHub source at tag `v1.7.12` (commit `f4260a95`): `https://github.com/better-auth/better-auth/blob/v1.7.12/<path>`. Raw files are at `https://raw.githubusercontent.com/better-auth/better-auth/v1.7.12/<path>`. Example: `T:packages/better-auth/src/api/routes/session.ts#L114-L119`.
- **D**: docs at the same tag, `T:docs/content/docs/<page>.mdx`. The canonical URL is `https://better-auth.com/docs/<page>`.
- **I**: the packages installed in this repo. `I:better-auth/…` is `node_modules/.bun/better-auth@1.7.12+417c45b71ffe198b/node_modules/better-auth/dist/…`, and `I:core/…` is `node_modules/.bun/@better-auth+core@1.7.12+f39a5755bd052a9d/node_modules/@better-auth/core/dist/…`.
- **P**: probe scripts in a scratch dir outside the repo (`/tmp/ba-removal-probe`). They ran against the published 1.7.12 tarballs (`better-auth`, `@better-auth/{mcp,oauth-provider,api-key}`) with the memory adapter and `auth.handler(new Request(…))` or `auth.api.*`. For the MCP probe, `Bun.serve` served `auth.handler` so `requireMcpAuth` could fetch `/jwks`. Output is quoted verbatim. Long IDs are shortened by the scripts to 6 characters or to `<acme>`/`<sid>`.

| # | Question | Short answer |
|---|---|---|
| 1 | Cookie cache | **Yes, the cache is served without a DB read, and yes, a deleted session keeps working until the cache expires.** With today's `maxAge` of one day, `getSession` and every endpoint behind `sessionMiddleware` accept a deleted session for up to 24 h (P). Only `query.disableCookieCache: true`, a short `maxAge`, or a `cookieCache.version` change refuse it. `disableRefresh`, `strategy`, and `refreshCache` don't (`refreshCache` is force-disabled when a DB is configured). |
| 2 | Member removal | `removeMember` deletes the `member` row (plus `teamMember` rows) and **never touches the removed user's sessions**. It clears `activeOrganizationId` only on the *caller's* session, and only when callers remove themselves. `leaveOrganization` does the same and **fires no `organizationHooks`**. The removal hooks are `organizationHooks.beforeRemoveMember/afterRemoveMember({ member, user, organization }) => Promise<void>`, with no `ctx`. There is no `hooks.member` shape and no `databaseHooks.member`. SCIM never touches `member`: it calls your `projection.reconcileUser`/`identity.reconcileUser`, and calls `deleteUserSessions` (all sessions) only when the user's last active SCIM source anywhere goes inactive. |
| 3 | Revocation primitives | `internalAdapter.deleteSession(token)`, `deleteSessions(tokens[])` (it takes **tokens, not a userId**), `deleteUserSessions(userId)`, and `listSessions(userId)`. On the HTTP side: `/revoke-session(s)` for the user's own sessions and admin `/admin/revoke-user-sessions`. **Nothing works per organization.** Use `listSessions(userId)` → filter `activeOrganizationId === orgId` → `deleteSessions(tokens)` (P). `deleteUserSessions` signs the user out of every workspace and device. |
| 4 | MCP tokens | When a `resource` is requested (MCP always binds one), access tokens are **JWTs signed by the `jwt` plugin and never stored**. `requireMcpAuth` verifies them **locally against JWKS**, with no DB or introspection, so a removed member's token keeps passing until `exp`. Defaults: access 3600 s, refresh 30 days. `oauthRefreshToken`, `oauthAccessToken` (opaque only), and `oauthConsent` carry `userId` and `referenceId` (the org from `postLogin.consentReferenceId`). Refresh tokens with `offline_access` **survive session deletion** and mint new JWTs (P). Revoke server-side by deleting the `oauthRefreshToken`/`oauthAccessToken`/`oauthConsent` rows for `(userId, referenceId)`. Even then, a JWT already issued stays valid until `exp` unless the MCP handler re-checks membership on each call. A missing `requiredScopes` entry yields 403 `insufficient_scope` (P). |
| 5 | API keys | `references: "organization"` stores the org id in `referenceId`. There is **no creator column**. `verifyApiKey` returns `{ valid, error, key: { referenceId, configId, permissions, metadata, enabled, … } }` and checks `permissions` against the key's own JSON. Org keys **survive their creator's removal**, and so do the removed user's *user-owned* keys, which still mock a session (P). Revoke with `updateApiKey({ enabled: false })`, `deleteApiKey`, or `adapter.deleteMany({ model: "apikey" })`. |
| 6 | Recommendation | **Session revocation alone does not pass exit test 3.** It is defeated by the one-day cookie cache, locally verified MCP JWTs, `offline_access` refresh tokens, and API keys. What makes "next request" hold is a **`member` row lookup in `can()` on every call**, keyed by the request's workspace. Better Auth's own org endpoints already behave this way: they return 403 right after removal while the cached session still works (P). On removal, also delete that workspace's OAuth refresh tokens and consent, and the user's sessions whose `activeOrganizationId` is that workspace. Do this from `afterRemoveMember`, a `hooks.after` on `/organization/leave`, and the SCIM reconcile callbacks. Avoid `deleteUserSessions`: it logs the user out of their other workspaces. |

---

### 1. Cookie cache

**1a. With `cookieCache.enabled`, `getSession` returns the cached session without reading the database.**
- `getSession` decodes the `session_data` cookie when `cookieCacheEnabled && !ctx.query?.disableCookieCache` (`T:packages/better-auth/src/api/routes/session.ts#L114-L119`; I:better-auth/api/routes/session.mjs L48).
- The cache is thrown away only when any of these hold (`#L135-L168`):
  - the cookie's token ≠ the `session_token` cookie;
  - the cookie's `version` ≠ the configured version;
  - the cache payload is past `maxAge`;
  - the cached `session.expiresAt` has passed.
- Otherwise it returns the cached `{ session, user }` (`#L170-L284`). The DB read (`internalAdapter.findSession`) is reached only after that branch (`#L287-L288`; I: L153).
- P (`p1-cookie-cache.ts`) wraps `internalAdapter.findSession` to count calls. Config: `maxAge: 86400`, same as `packages/auth/src/index.ts:27-30`.

```
[compact maxAge=1d] cookies set: better-auth.session_token, better-auth.session_data
[compact maxAge=1d] getSession before revoke: ok=true findSession calls=0
[compact maxAge=1d] deleteUserSessions done; session rows for user: 0
[compact maxAge=1d] getSession after revoke (old cookies): ok=true findSession calls=0
[compact maxAge=1d]   + query.disableRefresh: ok=true
[compact maxAge=1d]   + query.disableCookieCache: ok=false findSession calls=1
```

**1b. After the session row is deleted, the old cookies keep succeeding until the cache expires.** That is the output above, and the same holds for `strategy: "jwt"` and `"jwe"` (P, identical lines).
- The docs say so: "revoked sessions may remain active on other devices until the cookie cache expires (`maxAge`)… If immediate session revocation is critical: Disable `cookieCache` entirely, or Set a shorter `maxAge`… or Use `disableCookieCache: true` for sensitive operations" (`D:concepts/session-management` L240-L251).
- The cache covers more than `getSession`. `sessionMiddleware` calls `getSessionFromCtx(ctx)` without `disableCookieCache` (`session.ts#L545-L556`), so every Better Auth endpoint behind it accepts the revoked session. P (`p2-member-removal.ts`), after the session row was deleted:

```
bob(acme session) after removal+revoke: getSession(cached)=true cached.activeOrg=acme | getSession(disableCookieCache)=false | get-full-organization(acme)=403 | organization/list=200 ["beta"]
```

(`organization/list` answered 200 for a deleted session. `get-full-organization` answered 403 only because it re-checks the `member` row; see §2d.)
- Only `sensitiveSessionMiddleware` bypasses the cache: `getAuthoritativeSessionFromCtx` forces `disableCookieCache: true` when a DB or secondary storage exists (`#L528-L540`, `#L562-L573`; I: L284-L287, L304).

**1c. Which options bypass or bound the cache.**

| Option | Effect (source) | P |
|---|---|---|
| `query.disableCookieCache: true` (server: `auth.api.getSession({ headers, query: { disableCookieCache: true } })`) | Skips the cache and reads the DB (`session.ts#L114-L119`). Inside a Better Auth endpoint, `getSessionFromCtx(ctx, { disableCookieCache: true })` ORs it with the request's own flag (`#L483-L490`). | `ok=false findSession calls=1` |
| `query.disableRefresh` / `session.disableSessionRefresh` | Only stops the DB row's `expiresAt` refresh (`#L309`, `#L339-L344`). The cache branch never looks at it. | `ok=true` (no effect) |
| `cookieCache.strategy` (`compact` default, `jwt`, `jwe`) | Changes only the encoding (`T:packages/core/src/types/init-options.ts#L1126-L1134`; I:core/types/init-options.d.mts L1012). | identical results for all three |
| `cookieCache.refreshCache` | Meant for stateless setups. With a `database` or `secondaryStorage` it is **forced to `false`**, with a warning (`T:packages/better-auth/src/context/create-context.ts#L321-L353`; I:better-auth/context/create-context.mjs L150-L153). When active, it re-signs the cookie **from the cached data**, not from the DB (`session.ts#L199-L230`). | `WARN … Disabling refreshCache`, then `ok=true` |
| `cookieCache.version` (string or `(session, user) => string \| Promise<string>`) | A mismatch expires the cache and falls through to the DB (`session.ts#L139-L153`; `init-options.ts#L1162-L1182`). A string bump invalidates every cache, which is a global sign-out on redeploy (`D:concepts/session-management` L462-L471). A function runs on every cached read, so it adds a lookup per request. | `[version] v2 instance, same old cookies: false`; `[version fn] same old cookies: false version fn calls: 1` |
| shorter `maxAge` | Bounds the window. After expiry the DB is read (`#L161-L164`). | `[compact maxAge=1s, wait 1.5s] getSession after revoke (old cookies): ok=false findSession calls=1` |

---

### 2. Member removal

**2a. `POST /organization/remove-member`** (`T:packages/better-auth/src/plugins/organization/routes/crud-members.ts#L280-L474`; I:better-auth/plugins/organization/routes/crud-members.mjs L139-L224)
1. Checks the caller's `member: ["delete"]` permission and the owner rules (`#L368-L414`).
2. Loads the organization and the removed user (`#L423-L438`).
3. Awaits `organizationHooks.beforeRemoveMember({ member, user, organization })` (`#L440-L447`).
4. Calls `adapter.deleteMember(...)`. Inside one transaction this deletes the `member` row and, with teams on, the user's `teamMember` rows in that org (`T:…/organization/adapter.ts#L478-L529`).
5. **Only if `session.user.id === toBeRemovedMember.userId`** (callers removing themselves) does it set `activeOrganizationId = null` on the caller's own session (`crud-members.ts#L453-L459`).
6. Awaits `afterRemoveMember({ member, user, organization })` (`#L461-L468`).

Nothing touches the removed user's sessions. P, run 1:

```
bob sessions before: [ "2P0EO8:active=null", "PSV7BI:active=acme", "RoMgvT:active=beta" ]
--- RUN 1: owner removes bob from acme; hooks only log ---
remove-member status 200
beforeRemoveMember keys=member,user,organization member.userId=OaoNNe org=acme
afterRemoveMember member.userId=OaoNNe org=acme
bob sessions after: [ "2P0EO8:active=null", "PSV7BI:active=acme", "RoMgvT:active=beta" ]
bob(acme session) after removal: getSession(cached)=true cached.activeOrg=acme | getSession(disableCookieCache)=true | get-full-organization(acme)=403 | organization/list=200 ["beta"]
```

**2b. `POST /organization/leave`** (`crud-members.ts#L871-L926`; I: L406-L434) runs the same `deleteMember` and clears `activeOrganizationId` on the leaving session if it pointed at that org. It **calls neither `beforeRemoveMember` nor `afterRemoveMember`**. Those two hooks are referenced only in `removeMember` (grep of `T:packages/` outside tests: `crud-members.ts`, `types.ts`, and `packages/stripe/src/index.ts`). P:

```
--- bob leaves beta via /organization/leave (beta session) ---
leave status 200
databaseHooks.session.update.after token=RoMgvT activeOrg=null hookCtx.path=/organization/leave
```

A global `hooks.after` does see the leave. In it, `ctx.context.session` is unset, but `ctx.context.returned` is the deleted member row (P, `p5-leave-hook.ts`):

```
hooks.after path=/organization/leave ok=true body.organizationId=R9vvn1 session.user=undefined returned.userId=bKwywJ
```

**2c. Hook signatures in 1.7.12.**
- `organizationHooks.beforeRemoveMember?: (data: { member: Member & Record<string, any>; user: User & Record<string, any>; organization: Organization & Record<string, any> }) => Promise<void>`. `afterRemoveMember` has the same shape (`T:…/organization/types.ts#L527-L540`; I:better-auth/plugins/organization/types.d.mts L450-L458). Documented at `D:plugins/organization` L253-L259.
- **No endpoint `ctx` is passed.** Reach the DB through a closure over `auth.$context`. When called inside `removeMember`, the endpoint's async context is still active, so `databaseHooks` fired from the callback receive `hookCtx.path === "/organization/remove-member"` (P, §3).
- `afterRemoveMember` runs **after** `deleteMember`'s transaction has committed (`adapter.ts#L487` wraps only the deletes). [INFERENCE] If the hook throws, the endpoint fails with the member already removed.
- **No `hooks.member` shape exists** in 1.7.12. The only plugin option is `organizationHooks` (`types.ts#L363`); the legacy `organizationCreation` hooks are deprecated (`D:plugins/organization` L158-L159).
- **`databaseHooks` can't see members.** `databaseHooks` is typed only for `user`, `session`, `account`, and `verification` (`T:packages/core/src/types/init-options.ts#L1435-L1735`; I:core/types/init-options.d.mts L1272-L1414). The org adapter writes `member` through `context.adapter` directly (`adapter.ts#L182`, `#L502`), not through the hook-wrapped internal adapter (`T:packages/better-auth/src/db/with-hooks.ts#L22-L29`).

**2d. Lazy cleanup of `activeOrganizationId`.**
- `get-full-organization`, `set-active`, and similar endpoints re-check `member` and, if the check fails, null the session's `activeOrganizationId` and return 403 (`T:…/organization/routes/crud-org.ts#L796-L806`; I:better-auth/plugins/organization/routes/crud-org.mjs L322-L326, L365-L369, L420-L424).
- That is the only place the removed user's `activeOrganizationId` changes. P: `databaseHooks.session.update.after token=PSV7BI activeOrg=null hookCtx.path=/organization/get-full-organization`.

**2e. SCIM deprovisioning (`@better-auth/scim@1.7.12`) is a different mechanism.**
- SCIM never reads or writes the organization plugin's `member` table: a grep of `T:packages/scim/src` finds no `model: "member"`. Groups grant nothing "until you configure a projection" (`D:plugins/scim/groups-and-roles` L7, L102).
- You write the membership changes yourself in `projection.reconcileUser(state, { database })`, where `state` = `{ provisioningDomainId, userId, active, sources, grants }`. It runs inside the SCIM transaction (`D:plugins/scim/groups-and-roles` L33-L100; `D:plugins/scim/reference` L472-L476).
- The global lifecycle goes through `identity.reconcileUser(state: { userId, active, profileSourceId?, sources }, { database })` (`D:plugins/scim/reference` L446-L460).
- `organizationHooks` therefore **never fire** for SCIM. A `member` row you delete in `reconcileUser` goes through the transaction adapter, not `removeMember`.
- Sessions: after your callback, `reconcileUser` calls `internalAdapter.deleteUserSessions(userId)` **only if no linked SCIM source is active** (`T:packages/scim/src/identity.ts#L463-L533`, deletion at `#L522-L524`). Sources span every connection linked to the user (`#L468-L506`). The docs: "When the final active source is deactivated or deleted, Better Auth deletes the User's sessions… Deleting sessions does not prevent a user from signing in again" (`D:plugins/scim/index` L294-L297).
- `DELETE /scim/v2/Users/:userId` deletes only SCIM rows (`scimGroupMember`, `scimProjectionGrant`, `scimUser`), then runs both reconcilers (`T:packages/scim/src/user-provisioning.ts#L1254-L1414`).

---

### 3. Session revocation primitives

| Primitive | Signature / behaviour | Source |
|---|---|---|
| `internalAdapter.listSessions` | `(userId, { onlyActiveSessions? }?)` → session rows, including `activeOrganizationId` | `T:packages/better-auth/src/db/internal-adapter.ts#L335-L419`; I:better-auth/db/internal-adapter.mjs L178 |
| `internalAdapter.deleteSession` | `(token)`: one session; runs `databaseHooks.session.delete` | `#L884-L948`; I: L466 |
| `internalAdapter.deleteSessions` | `(sessionTokens: string[])`: **tokens, not a userId** | `#L1009-L1036`; I: L538 |
| `internalAdapter.deleteUserSessions` | `(userId)`: every session of the user | `#L978-L1008`; I: L518 |
| `POST /revoke-session`, `/revoke-sessions`, `/revoke-other-sessions` | Act on the **caller's own** sessions. `/revoke-sessions` → `deleteUserSessions(self)` behind `sensitiveSessionMiddleware`. | `T:…/api/routes/session.ts#L677-L872`; I:better-auth/api/routes/session.mjs L420-L440 |
| admin `POST /admin/revoke-user-sessions` | Needs the admin plugin plus `session: ["revoke"]` permission, then `deleteUserSessions(body.userId)`. `banUser` does the same. | `T:packages/better-auth/src/plugins/admin/routes.ts#L1502-L1556`; I:better-auth/plugins/admin/routes.mjs L305, L712-L736 |

- **Nothing works per organization.** Core `db/` and `api/` never reference `activeOrganizationId` (grep of I:better-auth/dist/{db,api}), and the org plugin never deletes sessions (grep of I:better-auth/dist/plugins/organization for `deleteSessions|deleteUserSessions`: no hits).
- Per-workspace revocation is `listSessions` + filter + `deleteSessions`. P, run 2, with that code in `afterRemoveMember`:

```
bob sessions before: [ "lSDMkG:active=acme", "TXdiHa:active=beta" ]
remove-member status 200
beforeRemoveMember keys=member,user,organization member.userId=OaoNNe org=acme
afterRemoveMember member.userId=OaoNNe org=acme
databaseHooks.session.delete.after token=lSDMkG activeOrg=eIYoUnE6Wdoik0D75n0m7CuzlsiSuOVP hookCtx.path=/organization/remove-member
  afterRemoveMember revoked 1 of 2 sessions
bob sessions after: [ "TXdiHa:active=beta" ]
bob(acme session) after removal+revoke: getSession(cached)=true cached.activeOrg=acme | getSession(disableCookieCache)=false | get-full-organization(acme)=403 | organization/list=200 ["beta"]
bob(beta session) after removal+revoke: getSession(disableCookieCache)= true
```

**Consequences for a user who belongs to several organizations.**
- A session belongs to a device, not a workspace. `activeOrganizationId` is only the *last selected* org on that device.
- `deleteUserSessions` signs the user out of every workspace on every device. Through the OAuth provider's `session.delete` hook it also revokes session-bound OAuth tokens (§4e) for **every** workspace.
- The per-workspace filter misses sessions whose active org is another workspace. Those can still send requests that name the removed workspace, if the app takes the workspace from the URL or body rather than from the session. [INFERENCE] So per-workspace session revocation is hygiene, not the authorization control.

---

### 4. MCP tokens (`@better-auth/mcp` + `@better-auth/oauth-provider` 1.7.12)

**4a. Token format.**
- `mcp()` is `oauthProvider()` with the MCP `resource` appended to `resources` and to every registered client's default resources (`T:packages/mcp/src/plugin.ts#L170-L187`). The docs say the `jwt` plugin "is required" (`D:plugins/mcp` L31).
- An access token is a JWT when `audienceClaim && !opts.disableJwtPlugin`; otherwise it is opaque and stored (`T:packages/oauth-provider/src/token.ts#L1153`, `#L1250-L1287`). `D:plugins/oauth-provider` L544-L545: "sending `resource` results in a JWT access token".
- JWT claims: `sub`, `aud`, `client_id`, `azp`, `scope`, `sid` (the authorizing session id), `iss`, `iat`, `exp`, `jti`, optional `cnf`, plus `customAccessTokenClaims` (`token.ts#L224-L295`).
- `referenceId` is **not** a claim by default. Add it through `customAccessTokenClaims({ user, referenceId, scopes, resources, metadata })` (`T:packages/oauth-provider/src/types/index.ts#L1259-L1270`; `D:plugins/oauth-provider` L1449-L1451). P:

```
token response keys: access_token,expires_in,expires_at,token_type,refresh_token,scope,id_token | expires_in: 3600
access token is JWT: true | claims: {"https://openlangen.dev/org":"Nse8azpBlD7CNH9l1ORE9u80sLjkMTLV","sub":"…","aud":["http://localhost:3999/mcp","http://localhost:3999/api/auth/oauth2/userinfo"],"client_id":"VwxWuiDeFQewuIaQKdloPIYINBdtKNtn","azp":"VwxWuiDeFQewuIaQKdloPIYINBdtKNtn","scope":"openid offline_access deals:read","sid":"<session id>","iss":"http://localhost:3999/api/auth","iat":1793911736,"exp":1793915336,"jti":"…"}
exp-iat: 3600
oauthAccessToken rows: 0 | oauthRefreshToken rows: [ { referenceId: "<acme>", sessionId: "<sid>", ttlDays: 30, scopes: [ "openid", "offline_access", "deals:read" ] } ]
oauthConsent rows: [ { referenceId: "<acme>", scopes: [ "openid", "offline_access", "deals:read" ] } ]
```

**4b. Validation is local.**
- `requireMcpAuth(auth, handler, { resource?, issuer?, jwksUrl?, requiredScopes?, challengeScopes?, isScopeSatisfied?, dpop? })` reads `baseURL` from `auth.$context`. It then calls `createMcpProtectedRequestHandler` with `issuer`, `audience: resource`, `requiredClaims: ["azp"]`, `jwksUrl` (default `${baseURL}/jwks`), and **no `remoteVerify`** (`T:packages/mcp/src/require-mcp-auth.ts#L60-L135`).
- The handler calls `verifyAccessTokenRequest` and passes the verified claims to your handler (`T:packages/mcp/src/handler.ts#L127-L170`).
- In `verifyAccessTokenPayload`, local JWS verification runs when `jwksUrl && !remoteVerify?.force`. Introspection runs only if `remoteVerify` is set. An opaque token without `remoteVerify` ends as 401 `no token payload` (`T:packages/core/src/oauth2/verify.ts#L433-L527`; I:core/oauth2/verify.mjs L198-L237).
- The docs agree: "`requireMcpAuth` … verifies access tokens against the authorization server's JSON Web Key Set (JWKS), and checks the signature, issuer, audience, and expiry" (`D:plugins/mcp` L228).
- So **nothing in `requireMcpAuth` reads the DB**: no session, member, consent, or revocation check. Introspection does check the `sid` session (`T:packages/oauth-provider/src/introspect.ts#L233-L245`), but `requireMcpAuth` never calls it.

**4c. Default lifetimes.**

| Token | Default | Source |
|---|---|---|
| access token (`accessTokenExpiresIn`) | 3600 s | `T:packages/oauth-provider/src/oauth.ts#L217-L222`; `D:plugins/mcp` L307-L321 |
| `m2mAccessTokenExpiresIn` | 3600 s | same |
| refresh token (`refreshTokenExpiresIn`) | 2 592 000 s (30 days) | same |
| `codeExpiresIn` | 600 s | same |
| MCP `refreshTokenReuseInterval` | 30 s (OAuth Provider default is 0) | `T:packages/mcp/src/plugin.ts#L170-L177`; `oauth.ts#L222` |

P: `expires_in: 3600`, `exp-iat: 3600`, `ttlDays: 30`.

**4d. Where tokens and consents are stored** (`T:packages/oauth-provider/src/schema.ts#L306-L542`)

| Table | Key fields |
|---|---|
| `oauthRefreshToken` | `token`, `clientId`, `sessionId` (FK `session.id`, `onDelete: "set null"`), `userId`, `referenceId`, `expiresAt`, `revoked`, `scopes` |
| `oauthAccessToken` | **opaque tokens only.** Same fields plus `refreshId`. P: 0 rows for MCP JWTs. |
| `oauthConsent` | `clientId`, `userId`, `referenceId`, `scopes` |

- `referenceId` comes from `postLogin.consentReferenceId({ user, session, scopes }) => string | undefined`, called after login and before consent. "Consent is stored per reference" (`types/index.ts#L1082-L1098`; `D:plugins/oauth-provider` L1237-L1259). The docs' example returns `session.activeOrganizationId` after the post-login page lets the user pick the org.

**4e. What revokes what (P, after `removeMember` + `deleteUserSessions(bob)`):**

```
after removeMember + deleteUserSessions(bob): session rows = 0 | refresh rows: [ { revoked: null, sessionId: "<sid>" } ]
MCP deals:read (same JWT) -> 200  {"ok":true,"org":"<acme>"}
introspect access (after): {"active":false}
refresh after session revoke: NEW ACCESS TOKEN, sid=Ko0xJ6XDJKW3sGojK7BbkXnrHlkRCCoK, org claim=<acme>
MCP deals:read (refreshed JWT) -> 200  {"ok":true,"org":"<acme>"}

deleteMany oauthRefreshToken=2 oauthAccessToken=0 oauthConsent=1
refresh after row delete: {"error_description":"session not found","error":"invalid_grant"}
MCP deals:read (refreshed JWT, rows deleted) -> 200  {"ok":true,"org":"<acme>"}
```

- **Deleting sessions doesn't stop refresh.** The provider's `databaseHooks.session.delete` revokes session-bound opaque access tokens and refresh tokens **without** `offline_access`. Tokens with `offline_access` are kept on purpose (`T:packages/oauth-provider/src/oauth.ts#L575-L627`; `T:packages/oauth-provider/src/logout.ts#L126-L210`; `D:plugins/oauth-provider` L845-L848).
- The refresh grant checks only the token row (exists, client, expiry, `revoked`, scopes) and that the user exists. It does **not** check the session, membership, or consent (`token.ts#L1788-L1971`).
- [INFERENCE] On Postgres the `sessionId` FK is `onDelete: "set null"`, so a refreshed JWT would carry no `sid` at all. The memory adapter kept the dead id (P above).
- **The `/oauth2/revoke` and consent endpoints aren't usable for this.**
  - JWT access tokens "cannot be revoked server-side"; the revoke endpoint returns `400 unsupported_token_type` (`D:plugins/oauth-provider` L783-L797).
  - `/oauth2/delete-consent` needs the *consenting user's* session, deletes only the `oauthConsent` row, and leaves tokens alone (`T:packages/oauth-provider/src/oauthConsent/endpoints.ts#L68-L101`).
  - The internal `invalidateRefreshFamily(ctx, clientId, userId)` deletes per client, not per `referenceId` (`token.ts#L537-L568`).
- **Server-side revocation for one user in one org is direct adapter deletes.** It is the only per-`referenceId` path:

```ts
const { adapter } = await auth.$context;
const where = [{ field: "userId", value: userId }, { field: "referenceId", value: orgId }];
await adapter.deleteMany({ model: "oauthRefreshToken", where }); // next refresh → invalid_grant (P)
await adapter.deleteMany({ model: "oauthAccessToken", where });  // opaque tokens, if any
await adapter.deleteMany({ model: "oauthConsent", where });      // next authorize asks again
```

**4f. Because JWTs are verified locally, the MCP handler must check on every request:**
1. that the `member` row for `(claims.sub, claims["<org claim>"])` still exists;
2. that the member's role allows the tool. This is `can()`, so membership and role are resolved from the DB, not frozen in the token.

Optionally, it can also check that the `sid` session still exists. That has one weakness: a refresh after session deletion issues a new `sid` or none (§4e), so `sid` is not a membership signal. [INFERENCE] The docs make the same point about client disabling: "A resource server that verifies an existing JWT locally must still check current client or application authorization if it needs immediate disconnection; the JWT signature remains valid until expiry" (`D:plugins/oauth-provider` L304).

**4g. `requiredScopes` → 403 `insufficient_scope`.**
- Missing scopes are collected and thrown as `createInsufficientScopeError(missingScopes)`: `APIError("FORBIDDEN", { error: "insufficient_scope", scope, error_description })` (`T:packages/core/src/oauth2/verify.ts#L529-L545`, `#L603-L625`; I:core/oauth2/verify.mjs L242, L288).
- `toChallengeResponse` turns that into a JSON-RPC body plus an RFC 6750 `WWW-Authenticate` header (`T:packages/mcp/src/handler.ts#L100-L117`).
- A handler can raise the same 403 for a scope only it knows about by throwing `createInsufficientScopeError` (`D:plugins/mcp` L252-L259). P:

```
MCP deals:read  -> 200  {"ok":true,"org":"<acme>"}
MCP deals:write -> 403 Bearer error="insufficient_scope", scope="deals:write", resource_metadata="http://localhost:3999/.well-known/oauth-protected-resource/mcp", error_description="access token is missing required scope: deals:write" {"jsonrpc":"2.0","error":{"code":-32000,"message":"access token is missing required scope: deals:write"},"id":null}
```

---

### 5. API keys (`@better-auth/api-key` 1.7.12)

**5a. Organization-owned keys.**
- Configure `apiKey([{ configId: "org-keys", references: "organization", … }])` (`D:plugins/api-key/advanced` L245-L273).
- To create one, pass `organizationId` plus a user (session or `body.userId`). That user needs `apiKey: ["create"]` in the org; owners have it by default (`T:packages/api-key/src/routes/create-api-key.ts#L328-L349`; `T:packages/api-key/src/org-authorization.ts#L59-L107`; `D:plugins/api-key/advanced` L315, L369).
- `referenceId = organizationId`. The `apikey` table has **no creator column** (`T:packages/api-key/src/schema.ts`). P:

```
org key row: {"referenceId":"<acme>","configId":"org-keys","permissions":"{\"deals\":[\"read\",\"move\"]}"}
apikey columns: configId,name,start,referenceId,prefix,key,refillInterval,refillAmount,lastRefillAt,enabled,rateLimitEnabled,rateLimitTimeWindow,rateLimitMax,requestCount,remaining,lastRequest,expiresAt,createdAt,updatedAt,permissions,metadata,id
```

**5b. What verification returns.**
- `auth.api.verifyApiKey({ body: { key, configId?, permissions? } })` is server-only. It returns `{ valid: true, error: null, key: Omit<ApiKey, "key"> }`, with `permissions` and `metadata` parsed, or `{ valid: false, error: { message, code }, key: null }` (`T:packages/api-key/src/routes/verify-api-key.ts#L502-L631`).
- `permissions` is checked against the **key's own** stored JSON with `role(apiKeyPermissions).authorize(permissions)`. A mismatch reads as `KEY_NOT_FOUND` (`#L116-L131`).
- Verification does **not** consult the org's member roles. With several configs, pass `configId`: without it, verification looks for a default config and fails (P: `NO_DEFAULT_API_KEY_CONFIGURATION_FOUND`). P:

```
verify org key (deals:move): {"valid":true,"error":null,"key":{"referenceId":"<acme>","configId":"org-keys","permissions":{"deals":["read","move"]},"metadata":{"createdBy":"fVDbLy8HzEsdkKaMLail0kGt5u2b7DKz"},"enabled":true}}
verify org key (deals:delete): {"valid":false,"error":{"message":"API Key not found","code":"KEY_NOT_FOUND"}}
```

**5c. Keys survive their creator's removal.**
- **Org-owned keys** belong to the org; nothing links them to the member who made them.
- **User-owned keys** (`references: "user"`) also survive their owner's removal from an org. With `enableSessionForAPIKeys`, they still mock a full session: the hook loads the user by `referenceId` and builds a session with no membership check (`T:packages/api-key/src/index.ts#L225-L270`). Org keys can't mock sessions (`#L227-L231`; `D:plugins/api-key/advanced` L292). P, after `removeMember(bob)`:

```
after creator removed, verify org key: {"valid":true,"error":null}
after removal, verify bob's user key: {"valid":true,"referenceIsBob":true}
after removal, getSession via bob's user key: true bob@x.co
```

**5d. Revocation.**
- `updateApiKey({ keyId, configId, enabled: false })` disables a key (`T:packages/api-key/src/routes/update-api-key.ts#L278-L295`, `#L344`, `#L365`).
- `deleteApiKey` sits behind `sessionMiddleware` (`T:packages/api-key/src/routes/delete-api-key.ts#L47`).
- Both check `apiKey: ["update"|"delete"]` for org keys.
- Server-side, without a session: `adapter.deleteMany({ model: "apikey", where: [{ field: "referenceId", value }] })`. [INFERENCE] Writing straight to the DB bypasses the plugin's secondary-storage copy when `storage: "secondary-storage"` is used (`T:packages/api-key/src/adapter.ts#L140-L141`). The POC uses the DB. P:

```
disable by owner -> false
verify disabled org key: {"valid":false,"error":{"message":"API Key is disabled","code":"KEY_DISABLED"}}
server-side deleteMany(apikey where referenceId=bob): 1
verify deleted user key: {"valid":false,"error":{"message":"Invalid API key.","code":"INVALID_API_KEY"}}
```

---

### 6. Recommendation

**The proposal ("revoke the removed user's sessions") is necessary hygiene, but it does not make exit test 3 pass.** Four paths keep working after the session rows are gone:

| Path | Why it keeps working after sessions are deleted | Evidence |
|---|---|---|
| Chat (TanStack Start server function → `auth.api.getSession`) | The one-day cookie cache answers without a DB read | §1, P |
| Claude Desktop over MCP | The JWT is verified locally for up to 1 h, and an `offline_access` refresh token mints new JWTs for 30 days | §4e, P |
| Public API | API keys aren't sessions. Org keys belong to the org; user keys keep mocking a session. | §5c, P |
| Kyla → Hatchet task | Not authenticated by a cookie at all [INFERENCE] | — |

**What makes "next request" hold: `can()` reads the `member` row on every call** (`docs/plan.md:222`: "every change runs as a `packages/core` function `(tx, actor, input)` behind `can()`").
1. `can(tx, actor, …)` resolves membership and role from `member` for `(actor.userId, workspaceId)` inside `tx`. It never trusts `session.activeOrganizationId`, a cached session, or a JWT claim for membership. Better Auth's own org endpoints work this way: `get-full-organization` returned 403 on the request right after removal, while the cached session still worked (P, §1b). That one rule closes every entry point:

   | Entry point | Where `workspaceId` comes from |
   |---|---|
   | Chat | The route |
   | MCP | The `referenceId` claim added with `customAccessTokenClaims` (§4a) |
   | API | The org key's `referenceId` |
   | Zero mutators | The mutator argument |
   | Hatchet | The task payload |

2. Chat and the app shell: `getSession` may stay cached, because identity can be stale for a day without harm as long as `can()` re-checks membership. If an endpoint must refuse a revoked *session* (not a removed member), call `auth.api.getSession({ headers, query: { disableCookieCache: true } })` there, or cut `maxAge` to a few minutes (§1c). [INFERENCE] Kyla's "first word under 2 s" budget favors keeping the cache and paying one indexed `member` lookup instead.
3. MCP: inside the `requireMcpAuth` handler, map `claims.sub` + the org claim to an actor and run the core function, so `can()` refuses the call. Return a JSON-RPC error with 403, or throw `createInsufficientScopeError` when a role lacks a tool (§4g).

**On removal, clean up so nothing outlives the membership.** Run one helper from three places:
- `organizationHooks.afterRemoveMember` (removal by an admin);
- a global `hooks.after` matching `/organization/leave`, where `ctx.context.returned` is the deleted member (§2b);
- the SCIM `projection.reconcileUser` callback that deletes the `member` row (§2e).

```ts
async function revokeWorkspaceAccess(userId: string, orgId: string) {
  const { adapter, internalAdapter } = await auth.$context;
  const where = [{ field: "userId", value: userId }, { field: "referenceId", value: orgId }];
  await adapter.deleteMany({ model: "oauthRefreshToken", where }); // stops MCP refresh (§4e)
  await adapter.deleteMany({ model: "oauthAccessToken", where });  // opaque tokens, if any
  await adapter.deleteMany({ model: "oauthConsent", where });      // re-consent on next connect
  const tokens = (await internalAdapter.listSessions(userId))
    .filter((s) => s.activeOrganizationId === orgId).map((s) => s.token);
  if (tokens.length) await internalAdapter.deleteSessions(tokens);  // §3, P
}
```

- **API keys:** org keys stay with the workspace by design (§5c). If keys made by a removed member should die with the membership, record the creator in `metadata` at creation (there is no creator column) and disable those keys in the helper. User-owned keys are refused by `can()` once the `member` row is gone. [INFERENCE]
- **SCIM:** the delete runs inside the SCIM transaction, so use the transaction `database` passed to the callback for the `member` delete. [INFERENCE] Calling the helper's `auth.$context` adapter from inside that callback would use a separate connection. Run it after the SCIM response, or rewrite the deletes against `database`.

**Side effects to accept or avoid.**
- **Don't use `deleteUserSessions` or admin `revokeUserSessions` for workspace removal.** They sign the user out of every workspace and device. Through the OAuth provider's `session.delete` hook they also revoke the user's non-`offline_access` OAuth tokens for **other** workspaces (§3, §4e).
- SCIM already calls `deleteUserSessions` when the user's last active source anywhere goes inactive (§2e). That is a global sign-out we don't control.
- Per-workspace session deletion still leaves the device's cached cookie usable until `maxAge` (P run 2: `getSession(cached)=true`). It also misses sessions currently pointed at another workspace. Only `can()` covers both.
- An already-issued MCP JWT stays cryptographically valid until `exp` (≤1 h by default). Lowering `accessTokenExpiresIn` shortens that window. Only the per-request `can()` check makes it irrelevant.
- `afterRemoveMember` runs after the member delete has committed. [INFERENCE] If cleanup throws, the member is already gone and the request returns an error, so make the helper idempotent and log failures rather than relying on rollback.

Tests to add for exit test 3 [INFERENCE]: after `removeMember`, assert each of the following on the very next request:
- the chat server function → refused;
- the same MCP JWT → refused by `can()`;
- `/oauth2/token` with the old refresh token → `invalid_grant`;
- the public API with the member's user key → refused;
- the member's sessions in *other* workspaces still work.
