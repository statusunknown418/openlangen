## Answers (2026-11-04)

Scope: Better Auth **1.7.12** (`bun.lock`; installed at `node_modules/.bun/better-auth@1.7.12+417c45b71ffe198b`). Newer releases exist: `better-auth` and every `@better-auth/*` package used below are at **1.7.17** on npm (published 2026-11-04), and the docs site has a **v1.8 (Beta)** line. Anything that differs after 1.7.12 is flagged **[NEWER]**.

Sources (fetched 2026-11-04, GET only):
- **T**: GitHub source at tag `v1.7.12` (commit `f4260a95`, 2026-10-20): `https://github.com/better-auth/better-auth/blob/v1.7.12/<path>`. Paths below are relative to that, e.g. `T:packages/better-auth/src/plugins/email-otp/routes.ts#L157-L168`.
- **D**: docs at the same tag, `T:docs/content/docs/<page>.mdx`. Canonical URL `https://better-auth.com/docs/<page>` (v1.7 line, per https://better-auth.com/llms.txt: "v1.7 (Latest) … Documentation for the 1.7.x release line"). Note that the live site follows 1.7.17, not 1.7.12.
- **I**: the package installed in this repo (`node_modules/.bun/better-auth@1.7.12+…/node_modules/better-auth/dist`, `better-call@1.4.4`).
- **N**: npm registry, `https://registry.npmjs.org/<pkg>`.
- **P**: probe scripts run against the *published* 1.7.12 tarballs (`better-auth`, `@better-auth/{passkey,sso,scim,api-key,oauth-provider,mcp,cimd}@1.7.12`), installed in a scratch dir outside the repo, using the memory adapter and `auth.handler(new Request(…))`, so the real router, hooks, and validation run. The output is quoted verbatim.
- **C**: Claude connector auth docs, https://claude.com/docs/connectors/building/authentication
- **$**: https://better-auth.com/pricing
- **PSL**: https://publicsuffix.org/list/public_suffix_list.dat

| # | Question | Short answer |
|---|---|---|
| 1 | Username + emailed code | No first-party plugin does it. A ~15-line global `hooks.before` works and was verified (P). It runs **before** body validation and can replace the body. `username` works with `emailAndPassword` disabled. Set the username after the first sign-in through `updateUser`. |
| 2 | Email OTP | Signs up on first sign-in by default (`disableSignUp` turns that off). Codes are 6 digits, last 300 s, and allow 3 attempts. Each OTP path is limited to 3 requests per 60 s, using in-memory storage unless configured otherwise. `sendVerificationOTP(data, ctx?) => Promise<void>`. |
| 3 | Passkey | `@better-auth/passkey@1.7.12`. `rpID` is a single string. `vercel.app` is a public suffix, so previews can't share passkeys. A passkey can be the first credential (`registration.requireSession: false` + `resolveUser`). |
| 4 | Google | Default scopes are `email profile openid`. Linking to an email-code user with the same email happens by default, with no `trustedProviders` needed. One Tap ships in core. |
| 5 | IDs | `generateId: ({ model, size? }) => string \| false`, called with the logical model name. Every adapter-generated `id` goes through it. **Bypasses:** single-use tombstones in `verification` and `oauthClientAssertion`, plus any caller-supplied `id`. On Postgres the ID columns are `text`. |
| 6 | B2B features | SSO (OIDC+SAML), SCIM, org RBAC (static + dynamic), admin, API keys, OAuth provider/MCP, device auth, last-login, captcha, and multi-session are all MIT and free. For Claude, use `@better-auth/mcp` (built on `@better-auth/oauth-provider`) + `@better-auth/cimd`. The old in-core `mcp`/`oidcProvider` were removed in 1.7. |
| 7 | Paid | Only "Better Auth Infrastructure" (`@better-auth/infra`): dashboard, audit logs, Sentinel security, managed email/SMS, **self-service** SSO/Directory-Sync onboarding UI, log drain, custom dashboard domain. |

---

### 1. Username + emailed code, no password

**1a. No first-party plugin does this.**
- The `username` plugin only signs in by **username + password**. `/sign-in/username` throws `INVALID_USERNAME_OR_PASSWORD` when `!ctx.body.username || !ctx.body.password`, and it requires a credential account (`findCredentialAccount`) (`T:packages/better-auth/src/plugins/username/index.ts#L415-L509`). The docs frame it the same way: "adds username support to the email and password authenticator" (`D:plugins/username`, line 7).
- Email OTP is keyed only by email. `/sign-in/email-otp` takes `email`, `otp`, `name?`, `image?` plus additional fields (`T:…/email-otp/routes.ts#L576-L600`). The send endpoint rejects non-emails with `z.email()` → `INVALID_EMAIL` (`#L139-L143`).
- Nothing changes in the 1.8 beta docs: the beta `email-otp` and `username` pages differ from 1.7 only in link prefixes (diff of https://better-auth.com/docs/plugins/email-otp.md vs https://better-auth.com/docs/beta/plugins/email-otp.md).

**1b. Global `hooks.before` runs before body validation and can replace the body. Confirmed in source and verified (P).**
- The HTTP router parses the body and calls the wrapped endpoint (I: `better-call/dist/router.mjs` L67 `body: … await getBody(…)`, L82 `return await handler(context)`).
- The wrapper calls `dispatchAuthEndpoint`, which runs `runBeforeHooks` **then** the endpoint (`T:packages/better-auth/src/api/dispatch.ts#L359-L406`).
- Zod body validation happens inside the endpoint call, in `createEndpoint` → `createInternalContext` → `runValidation` (I: `better-call/dist/endpoint.mjs` L12-L27).
- User hooks come first: "Plugin hooks run after the user-configured hooks" (`dispatch.ts#L273-L303`).
- A hook that returns `{ context: { body } }` is merged into the endpoint input (`dispatch.ts#L196-L214`, `#L367-L384`). This is the documented pattern: `return { context: { ...ctx, body: { ...ctx.body, name: "John Doe" } } }` (`D:concepts/hooks`, L41-L66).
- A hook that returns anything else short-circuits the endpoint (`#L216`, `#L385-L394`).
- Rate limiting runs in `onRequest`, before hooks, so short-circuited calls still count (`T:packages/better-auth/src/api/index.ts#L297-L312`).

Recommended glue (verified in P with `emailAndPassword: { enabled: false }`):

```ts
import { APIError, createAuthMiddleware } from "better-auth/api";

hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/email-otp/send-verification-otp" && ctx.path !== "/sign-in/email-otp") return;
    const id = typeof ctx.body?.email === "string" ? ctx.body.email.trim() : "";
    if (!id || id.includes("@")) return; // already an email
    const user = await ctx.context.adapter.findOne<{ email: string }>({
      model: "user",
      where: [{ field: "username", value: id.toLowerCase() }], // plugin's default normalizer is toLowerCase (username/index.ts#L146-L154)
    });
    if (user) return { context: { body: { ...ctx.body, email: user.email } } };
    if (ctx.path === "/email-otp/send-verification-otp") return ctx.json({ success: true }); // same as the real endpoint
    throw new APIError("BAD_REQUEST", { message: "Invalid OTP", code: "INVALID_OTP" }); // same as a wrong code
  }),
},
```

P output (verbatim, abridged to status + body):
```
send(username): 200 { success: true } code went to: ann@example.com new send: true
sign-in(username): 200 user.email= ann@example.com
send(unknown username): 200 { success: true } sent? false
sign-in(unknown username): 400 { message: "Invalid OTP", code: "INVALID_OTP" }
sign-in(known email, wrong code): 400 { message: "Invalid OTP", code: "INVALID_OTP" }
password columns: 0 account rows
```

**1c. Not revealing whether a username exists.**
- The send endpoint always answers `{ success: true }`, whether or not it sends (`routes.ts#L157-L169`). The glue keeps that shape for unknown usernames, and a failed sign-in for an unknown username returns the exact body of a wrong code (P above). The response must never echo the resolved email.
- **Timing:** the endpoint awaits `sendVerificationOTP` unless `advanced.backgroundTasks.handler` is set (`T:packages/better-auth/src/context/create-context.ts#L412-L426`). That makes known usernames slower (a Resend round-trip) than unknown ones.
  - Fix: set `advanced: { backgroundTasks: { handler: waitUntil } }`. The type docs show `import { waitUntil } from "@vercel/functions"` (`T:packages/core/src/types/init-options.ts#L512-L526`).
  - The plugin docs also say: "It is recommended to not await the email sending to avoid timing attacks. On serverless platforms, use `waitUntil`" (`D:plugins/email-otp`, L375-L377).
- **Residual leak:** `POST /is-username-available` returns `{ available: false }` for any taken username (`username/index.ts#L572-L632`). A username picker can't avoid that, so rely on its rate limit. [INFERENCE] The username plugin defines no per-path limit (no `rateLimit` key in `username/index.ts`), so only the global limiter applies (100 per 10 s in production, `D:concepts/rate-limit` L8-L11). Add a `rateLimit.customRules` entry for `/is-username-available`.

**1d. `username` with `emailAndPassword` disabled.** It works (P):
```
sign-in(email, new): 200 user.username= undefined emailVerified= true
is-username-available(ann): 200 { available: true }
update-user(username=Ann): 200 { status: true }
```
- The plugin adds `user.username` (unique, sortable, optional) and `user.displayUsername` (`T:…/username/schema.ts`). Validation and uniqueness run as a before hook on `/sign-up/email` and `/update-user` (`index.ts#L644-L766`), and as `databaseHooks.user.create/update.before` on every other path (`#L238-L352`).
- The plugin never reads `emailAndPassword.enabled`. A grep for `enabled` in `index.ts` finds only the `immutableUsername` doc comment.
- Defaults: length 3–30, `[a-zA-Z0-9_.]` (`#L162-L164`, `D:plugins/username` L209). `immutableUsername: true` lets a user set the username once and never change it (`D:plugins/username` L130, L365-L367).

**1e. How a new person picks a username.**
- **(Recommended)** Sign in by email code, which creates the account (`name: ""`, `emailVerified: true`; `routes.ts#L661-L679`). Then show a "pick a username" step that calls `/is-username-available` and `authClient.updateUser({ username })`. Gate the app on `user.username` being set.
- **(Possible, worse)** Send `username` as an extra field in the first `signIn.emailOtp` call. Plugin user fields are input-by-default (`T:packages/better-auth/src/db/schema.ts#L43-L55`), and sign-in passes unknown body keys to `parseUserInput(…, "create")` (`routes.ts#L600`, `#L665-L669`).
  - A taken name fails in the DB hook **after the code was consumed** (`atomicVerifyOTP` at `#L658` runs before `createUser`). P:
    ```
    sign-in(new, username taken): 400 { code: "USERNAME_IS_ALREADY_TAKEN" }
    retry same code with free username: 400 { code: "INVALID_OTP" }
    ```

---

### 2. Email OTP plugin (`better-auth/plugins` → `emailOTP`, core package, no table)

- **Sign-up on first sign-in.**
  - Default ON: "If the user is not registered, they'll be automatically registered … To prevent automatic sign-up, pass `disableSignUp` as `true`" (`D:plugins/email-otp` L144-L146). In code: `if (!user) { if (opts.disableSignUp) throw INVALID_OTP; … createUser({ email, emailVerified: true, name: name || "" }) }` (`routes.ts#L660-L679`).
  - With `disableSignUp`, the send endpoint stays silent for unknown emails. It returns `{ success: true }` without sending (`#L157-L164`), so there's no enumeration either way.
- **Code length / expiry / attempts.**
  - `otpLength` defaults to 6 and `generateOTP` defaults to `generateRandomString(otpLength ?? 6, "0-9")` (`T:…/email-otp/index.ts#L36`).
  - `expiresIn` defaults to 300 s (`index.ts#L40`, `types.ts#L35-L40`).
  - `allowedAttempts` defaults to 3 per code: "After exceeding this limit, the OTP becomes invalid and the user needs to request a new one … error with code `TOO_MANY_ATTEMPTS`" (`D:plugins/email-otp` L403-L419; `routes.ts#L392-L393`).
  - `resendStrategy` is `"rotate"` (default) or `"reuse"` (L421-L423).
  - `storeOTP` defaults to `"plain"` and also accepts `hashed`, `encrypted`, or custom (L441).
- **Built-in rate limits.**
  - Default `window: 60, max: 3` applies to each of: `/email-otp/send-verification-otp`, `/email-otp/check-verification-otp`, `/email-otp/verify-email`, `/sign-in/email-otp`, `/email-otp/request-password-reset`, `/email-otp/reset-password`, `/forget-password/email-otp`, `/email-otp/request-email-change`, `/email-otp/change-email`. Override with `rateLimit: { window, max }` (`index.ts#L130-L194`, `types.ts#L121-L132`).
  - Caveats from `D:concepts/rate-limit`:
    - The limiter is keyed by IP (`x-forwarded-for` by default).
    - It's "disabled in development mode by default".
    - "Server-side requests made using `auth.api` aren't affected".
    - "By default, rate limit data is stored in memory, which may not be suitable for … serverless environments". Use `storage: "database"`, which adds a `rateLimit` model, or `"secondary-storage"` (L8-L60, L214-L252).
- **`sendVerificationOTP` contract** (`T:…/email-otp/types.ts#L17-L28`):
  ```ts
  sendVerificationOTP: (
    data: { email: string; otp: string; type: "sign-in" | "email-verification" | "forget-password" | "change-email" },
    ctx?: GenericEndpointContext,
  ) => Promise<void>;
  ```
  - It's called through `ctx.context.runInBackgroundOrAwait(...)` (`routes.ts#L166-L168`), so it's awaited unless `advanced.backgroundTasks.handler` is set (see 1c).
  - `email` arrives lower-cased (`#L139`).

---

### 3. Passkey plugin

- **Package:** `@better-auth/passkey@1.7.12`, MIT, published 2026-10-20, peer `better-auth ^1.7.12` (N; P `package.json`). Built on `@simplewebauthn/server ^13.3.1` / `@simplewebauthn/browser ^13.3.0` (`T:packages/passkey/package.json`).
  - Imports: `import { passkey } from "@better-auth/passkey"` and `passkeyClient` from `"@better-auth/passkey/client"` (`D:plugins/passkey` L19-L72).
  - It's not part of `better-auth/plugins` in 1.7.12 (I: package `exports` has no passkey entry).
  - Adds table `passkey` (P).
- **`rpID`.**
  - Type is `rpID?: string` (`T:packages/passkey/src/types.ts#L99-L106`).
  - Default: `options.rpID || (baseURL ? new URL(baseURL).hostname : "localhost")` (`T:packages/passkey/src/utils.ts#L3-L7`). `baseURL` is used only when `typeof options.baseURL === "string"` (`routes.ts#L298-L306`).
  - So with the dynamic `baseURL: { allowedHosts: [...] }` object (the documented setup for preview deployments, `D:reference/options` L46-L64), the default rpID becomes **`"localhost"`**. You must set `rpID` explicitly.
  - Per the docs, the RP ID must be the origin's host or a parent that is not an eTLD (`D:plugins/passkey` L455-L457).
- **`origin`.**
  - Type is `string | string[] | null` (`types.ts#L114-L121`).
  - In 1.7.12, when unset, verification uses the request's `Origin` header: `options?.origin || ctx.headers?.get("origin")` (`routes.ts#L593`, `#L836`; also in published dist P `index.mjs` L337, L453).
  - **[NEWER]** 1.7.17 changed this default. Without `origin`, it now uses "the `baseURL` origin plus the origin the credential reports when `trustedOrigins` lists it exactly. A wildcard entry does not count" (`@better-auth/passkey@1.7.17` `dist/index.mjs` L19-L26). The live docs say the same ("Set it when `rpID` is set and a wildcard in `baseURL.allowedHosts` covers it", https://better-auth.com/docs/plugins/passkey).
  - Set `origin` explicitly on 1.7.12.
- **Vercel previews.**
  - `vercel.app` is on the Public Suffix List (PSL L16325-L16327: "// Vercel, Inc … vercel.app"), so `rpID: "vercel.app"` is impossible. Each `*.vercel.app` preview is its own RP. Passkeys registered on one preview won't work on another, or in production.
  - [INFERENCE] Options:
    - (a) Per-deployment `rpID` = that preview's hostname, and accept throwaway preview passkeys.
    - (b) Previews on a custom domain such as `*.preview.example.com` with `rpID: "preview.example.com"`.
    - Don't share the production rpID with previews: preview code could then request assertions for production credentials.
- **First credential.** Yes, if opted in.
  - With `registration.requireSession: false` and `registration.resolveUser({ ctx, context })`, "passkey registration can be initiated without a session", and `addPasskey({ context, createSession: true })` signs the user in (`D:plugins/passkey` L77-L128; `types.ts` `PasskeyRegistrationOptions`: `requireSession` default `true`, `resolveUser`, `afterVerification` may return `userId`).
  - The default is add-after-sign-in: "make sure a user is authenticated and then call `passkey.addPasskey`" (L132-L134).
  - [INFERENCE] For "no passwords", passkey-after-email-code is the simpler first flow. Passkey-first needs us to issue and verify a signed `context` token ourselves.

---

### 4. Google

- **Default scopes:** `["email", "profile", "openid"]` unless `disableDefaultScope` is set. `include_granted_scopes=true` is added unless `includeGrantedScopes: false` (`T:packages/core/src/social-providers/google.ts#L177-L199`, `#L62-L71`).
  - `hd` restricts sign-in to a Workspace domain and is enforced on the id token (`google.ts#L55-L60`).
  - No extra Google scopes are needed for "basic profile only".
- **Linking to an existing email-code user** works by default.
  - Email-OTP users are created with `emailVerified: true` (`email-otp/routes.ts#L674`).
  - Google maps `emailVerified: user.email_verified` (`google.ts#L267`).
  - Implicit linking refuses only if `(!isTrustedProvider && !userInfo.emailVerified) || (requireLocalEmailVerified && !dbUser.user.emailVerified) || accountLinking.enabled === false || disableImplicitLinking === true` (`T:packages/better-auth/src/oauth2/link-account.ts#L282-L306`).
  - Defaults: `accountLinking.enabled: true`, `disableImplicitLinking: false`, `requireLocalEmailVerified: true` (deprecated; it will become unconditional), `trustedProviders` optional, and `allowDifferentEmails: false` (`T:packages/core/src/types/init-options.ts#L1212-L1300`).
  - So `trustedProviders: ["google"]` is **not** needed when Google reports a verified email. [INFERENCE] Leave it unset, because trusting a provider skips the provider-side `email_verified` check.
- **One Tap:** `import { oneTap } from "better-auth/plugins"`, plus `oneTapClient` from `better-auth/client/plugins` (`D:plugins/one-tap` L19-L33). It's in core and adds no table (P).
  - `clientId` is "required unless `socialProviders.google.clientId` is configured" (L213).
  - It resolves the user through the same `handleOAuthUserInfo` path, so linking behaves the same (`T:…/plugins/one-tap/index.ts#L191-L211`).
  - Doc/code mismatch: the docs say `disableSignUp` (L212), but the code option is **`disableSignup`** (`one-tap/index.ts#L34`).

---

### 5. IDs

- **Exact type** (`T:packages/core/src/types/init-options.ts#L45-L48`, `#L445-L459`):
  ```ts
  export type GenerateIdFn = (options: { model: ModelNames; size?: number | undefined }) => string | false;
  // advanced.database.generateId?: GenerateIdFn | false | "serial" | "uuid";
  ```
  - It **does** receive the model. The adapter calls `generateId({ model })`, where `model = getDefaultModelName(customModelName)` is the logical model key (`"user"`, `"apikey"`, …), not the table name (`T:packages/core/src/db/adapter/get-id-field.ts#L75-L117`).
  - Returning `false` lets the DB generate the id.
  - P (custom fn returning `` `${model}_x` ``): `generateId called with models: user, session, passkey` and `ids: user_x passkey_x`.
- **Plugin tables use it.** IDs are a `defaultValue()` on the shared id field that the adapter factory builds for every model in the merged schema (`get-id-field.ts`; `T:packages/core/src/db/adapter/factory.ts#L197-L211`). Plugins create rows through `ctx.context.adapter`, so they get it too.
  - Non-DB paths also call `ctx.context.generateId({ model })`, which delegates to the same function (`T:packages/better-auth/src/context/create-context.ts#L251-L265`):
    - secondary-storage-only sessions (`db/internal-adapter.ts#L519`)
    - secondary-storage API keys (`api-key/src/routes/create-api-key.ts#L509`)
    - sign-up enumeration decoys (`api/routes/sign-up.ts#L245`)
- **Bypasses** (rows whose `id` is *not* from `generateId`):
  1. `internalAdapter.reserveVerificationValue` writes `verification` rows. Its id is `encodeDeterministicId(SHA-256("reserve:"+identifier))`, a 43-char base64url string, written with `forceAllowId: true` (`T:packages/better-auth/src/db/internal-adapter.ts#L1567-L1607`). P: `reserved verification id: V9uiA3G6nul-sFcs-mN7Mlfpdh4BvcZZimUX2MbgdRA`. Callers:
     - SAML assertion replay (`sso/src/routes/saml-pipeline.ts#L566`)
     - SIWE (`plugins/siwe/index.ts#L315`)
     - DPoP (`core/src/oauth2/dpop.ts#L106`)
     - the unproven-account cleanup lock reached from email-OTP sign-in (`db/revoke-unproven-account-access.ts#L51`)
  2. `oauthClientAssertion` rows (private_key_jwt `jti` replay) are also deterministic ids (`T:packages/oauth-provider/src/utils/client-assertion.ts#L414-L426`).
  3. Any caller-supplied `id`. `databaseHooks` creates and organization creates pass `forceAllowId: true`, so an `id` returned from a `create.before` hook is kept (`T:packages/better-auth/src/db/with-hooks.ts#L74`, `plugins/organization/adapter.ts#L224`). [INFERENCE] This is the hook for client-chosen (Zero) ids on org rows.
  - Not bypasses: the SCIM managed `ba_scim_connection_…`/`ba_scim_credential_…` ids are separate `connectionId`/`credentialId` columns (`T:packages/scim/src/managed-connections.ts#L16-L17`, `#L450-L465`). OAuth `clientId` is a non-PK column too.
- **Every model name, for the prefix map** (P, `getAuthTables` per plugin, 1.7.12):

  | Source | New models | Fields added to existing models |
  |---|---|---|
  | core | `user`, `session`, `account`, `verification`; `rateLimit` only with `rateLimit.storage: "database"` | — |
  | `organization` | `organization`, `member`, `invitation`; `team`, `teamMember` (with `teams.enabled`); `organizationRole` (with `dynamicAccessControl.enabled`) | `session.activeOrganizationId`, `session.activeTeamId` |
  | `@better-auth/passkey` | `passkey` | — |
  | `@better-auth/api-key` | `apikey` | — |
  | `@better-auth/sso` | `ssoProvider` | (`ssoProvider.domainVerified` with domain verification) |
  | `@better-auth/scim` | `scimConnectionBinding`, `scimUser`, `scimGroup`, `scimGroupMember`, `scimSubject`, `scimIdentityTombstone`, `scimProjectionGrant`; with `managedConnections`: `scimManagedConnection`, `scimManagedCredential`, `scimManagedConnectionEvent` | — |
  | `@better-auth/oauth-provider` / `@better-auth/mcp` | `oauthClient`, `oauthResource`, `oauthClientResource`, `oauthRefreshToken`, `oauthAccessToken`, `oauthConsent`, `oauthClientAssertion` | — |
  | `jwt` (required by MCP) | `jwks` | — |
  | `deviceAuthorization` / `oauthDeviceAuthorization` | `deviceCode` | — |
  | `twoFactor` (not planned) | `twoFactor` | `user.twoFactorEnabled` |
  | `admin` | — | `user.role`, `banned`, `banReason`, `banExpires`; `session.impersonatedBy` |
  | `username` | — | `user.username`, `user.displayUsername` |
  | `lastLoginMethod` (`storeInDatabase: true`) | — | `user.lastLoginMethod` |
  | `emailOTP`, `captcha`, `multiSession`, `oneTap`, `@better-auth/cimd`, `@polar-sh/better-auth` | none | none |

  (Polar: no `schema` string anywhere in the installed `@polar-sh/better-auth@2.1.3` dist (I).) Siwe (`walletAddress`) isn't planned (`T:…/plugins/siwe/schema.ts`).
- **Format constraints.**
  - The generated Drizzle schema for Postgres uses `uuid(...)` only with `generateId: "uuid"`. Otherwise ids are text; MySQL gets `varchar(36)` (`T:packages/cli/src/generators/drizzle.ts#L236-L252`, `#L128-L150`).
  - This repo's auth schema already uses `text("id").primaryKey()` (`packages/db/src/schema/auth.ts` L5, L20, L40, …).
  - With a custom function, the only check is in `transform.input`, which validates UUID format only under `"uuid"` (`get-id-field.ts#L139-L184`).
  - [INFERENCE] `usr_` + a 24-char cuid2 fits fine. The prefix map must still accept non-prefixed deterministic ids in `verification` and `oauthClientAssertion`.

---

### 6. B2B features (all MIT, free, self-hosted)

Every package below is published at 1.7.12 with peer `better-auth ^1.7.12` and license MIT (N, P). None of these docs pages has a beta or deprecation marker at the tag. The only `sidebarBadge` values are "New" on `agent-auth`, `cloudflare`, and the 1.7 upgrade guide (grep of `T:docs/content/docs`).

| Feature | Import / package @ version | Tables (P) | Status / notes | Why a B2B buyer cares |
|---|---|---|---|---|
| **SSO** (OIDC, OAuth2, SAML 2.0) | `@better-auth/sso@1.7.12`, `sso()` (+ `ssoClient`) | `ssoProvider` | Stable. Domain verification (`domainVerification.enabled`) leaves new providers untrusted until a DNS TXT check passes, and verified domains enable auto-linking (`D:plugins/sso` L1414-L1490). Org provisioning (`organizationProvisioning: { defaultRole }`, provider linked via `organizationId`; L790-L870). Runtime: pure-JS `samlify@2.15.1`, `@xmldom/xmldom`, `xml-crypto`, `fast-xml-parser` (no native `gypfile`, P). Imports `node:crypto` and dynamically `node:dns/promises`, required for domain verification, which errors otherwise (P `@better-auth/sso/dist/index.mjs` L2616-L2625). → **Node runtime, not Edge** [INFERENCE for Vercel]. AuthnRequest IDs are stored in the `verification` table, so serverless works (`T:packages/sso/src/routes/sso.ts#L1240-L1244`). Assertion replay protection is always on and needs DB-backed verification (see §5 bypass 1). | "Must support Okta / Entra / Google Workspace SSO" is a standard enterprise checkbox. |
| **SCIM 2.0** | `@better-auth/scim@1.7.12`, `scim({ connections, managedConnections? })` | 7 (+3 managed), see §5 | Stable. 1.7 replaced the 1.6 schema ("**Yes, reprovision**", `D:guides/1-7-upgrade-guide` L48). Server-only, no client plugin. Needs an adapter with interactive transactions: `drizzleAdapter(db, { provider: "pg", transaction: true })` (`D:plugins/scim/index` L27-L66). The Drizzle default is `false` (`T:packages/drizzle-adapter/src/drizzle-adapter.ts#L1257`). This repo uses `node-postgres` (`packages/db/src/index.ts`), which supports interactive transactions. Unsupported: Bulk, `/Me`, sorting, nested groups, etc. (`D:plugins/scim/reference` L515-L528). | Automatic deprovisioning when an employee leaves, so the IT team doesn't do it by hand. |
| **Org access control (static)** | `createAccessControl` from `better-auth/plugins/access` ("import from `better-auth/plugins/access` instead of `better-auth/plugins`", `D:plugins/organization` L1271-L1285) | — | Stable. `Role.authorize(request, connector?: "OR" \| "AND") => { success: true } \| { success: false; error }`, **synchronous, in-memory** (I: `dist/plugins/access/types.d.mts` L19-L22). Usable directly from our own `can()`. Server: `auth.api.hasPermission`. Client: `checkRolePermission`, static roles only (L1389-L1466). | Admin/member/viewer roles per workspace. |
| **Dynamic roles** | `organization({ ac, dynamicAccessControl: { enabled: true } })` | `organizationRole` | Stable. Per-org roles created at runtime (L1470-L1530). `hasPermission` loads the rows, `JSON.parse`s `permission`, and builds them with `ac.newRole(merged)` (`T:…/organization/has-permission.ts#L50-L68`). [INFERENCE] Our `can()` can do the same, plus cache. | "Custom roles" is a common enterprise ask. |
| **Admin** | `admin()` from `better-auth/plugins` | fields only (§5) | Stable. Impersonation is `POST /admin/impersonate-user`, 1 h default (`impersonationSessionDuration`). Impersonating other admins needs the `impersonate-admins` permission. `allowImpersonatingAdmins` is deprecated (`D:plugins/admin` L381-L418). Ban/unban, list/revoke a user's sessions (L298-L380). Bans are enforced on every session create, whatever the sign-in method (`T:…/plugins/admin/admin.ts#L90-L120`). | Support can see what the customer sees. Abusive accounts can be locked out. |
| **API keys** | `@better-auth/api-key@1.7.12`, `apiKey()` | `apikey` | Stable. User- or **organization-owned** keys (`references: "user" \| "organization"`), permissions, built-in per-key rate limiting, expiry/refill, sessions from keys, secondary storage (`D:plugins/api-key/index` L9-L20, L113-L116, L164). | Public API access per workspace, with scoped and revocable keys. |
| **OAuth 2.1 / OIDC provider** | `@better-auth/oauth-provider@1.7.12`, `oauthProvider()` + `jwt()` | `oauthClient`, `oauthResource`, `oauthClientResource`, `oauthRefreshToken`, `oauthAccessToken`, `oauthConsent`, `oauthClientAssertion` (+`jwks`) | Stable. Replaces the removed in-core `oidcProvider`: "The old `oidcProvider` plugin is removed … replace … with `oauthProvider` from `@better-auth/oauth-provider`" (`D:guides/1-7-upgrade-guide` L449-L451). | "Sign in with OpenLangen" for partner integrations. |
| **MCP** (for Claude) | `@better-auth/mcp@1.7.12` `mcp({ loginPage, consentPage, resource })` + `jwt()` + `@better-auth/cimd@1.7.12` `cimd({ fetchClientMetadataResource, metadataProfile: "mcp-2026-07-28" })` (`D:plugins/mcp` L22-L52) | same as OAuth provider (P: `mcp` reports `id=oauth-provider`) | **Current in 1.7.x.** "The MCP plugin moves from `better-auth` to `@better-auth/mcp` and uses `@better-auth/oauth-provider`" (`D:guides/1-7-upgrade-guide` L457-L472). "`mcp()` is the OAuth provider. Do not also register a separate `oauthProvider()`" (`D:plugins/mcp` L58-L60). Details below. | "Use our product from Claude", scoped per workspace. |
| **Device authorization** (RFC 8628) | `deviceAuthorization()` from `better-auth/plugins`. Or `oauthDeviceAuthorization()` from `@better-auth/oauth-provider` to issue OAuth tokens | `deviceCode` | Stable (`D:plugins/device-authorization` L1-L10, L126-L134). | CLI / TV sign-in without a local callback server. |
| **Last login method** | `lastLoginMethod()` from `better-auth/plugins` | `user.lastLoginMethod` only with `storeInDatabase: true` (cookie otherwise) | Stable (`D:plugins/last-login-method` L135-L192). | "Last signed in with Google" hint cuts down on duplicate accounts. |
| **Captcha** | `captcha({ provider, secretKey })` from `better-auth/plugins` | — | Stable. Supports Turnstile, reCAPTCHA, hCaptcha, CaptchaFox, and Vercel BotID. "The default endpoints cover Email & Password … Other authentication methods need an explicit `endpoints` array" (`D:plugins/captcha` L7-L16). So list `/email-otp/send-verification-otp` explicitly. | Bot protection on the code-send endpoint keeps email costs and reputation in check. |
| **Multi-session** | `multiSession()` from `better-auth/plugins` | — | Stable. "Maintain multiple active sessions across different accounts in the same browser" (`D:plugins/multi-session` L6). | Consultants and agencies switch between client accounts. |
| **Session list / revoke** | core, no plugin: `listSessions`, `revokeSession`, `revokeSessions`, `revokeOtherSessions` | — | Stable (`D:concepts/session-management` L130-L160). | "Sign out other devices" is a basic security requirement. |

**OAuth provider vs MCP for Claude Desktop (1.7.12):**
- **Which one:** `mcp()` is `oauthProvider` preset with RFC 9728 protected-resource metadata and resource binding. Use `mcp()`, not `oauthProvider()`. Both live outside core in 1.7.
- **Client registration.**
  - CIMD is recommended. "MCP deprecates Dynamic Client Registration (DCR), so Better Auth never enables DCR implicitly" (`D:plugins/mcp` L11).
  - DCR is opt-in: `allowDynamicClientRegistration: true, allowUnauthenticatedClientRegistration: true` (L155-L172).
  - With `cimd()` installed, discovery advertises `client_id_metadata_document_supported` and adds `"none"` to `token_endpoint_auth_methods_supported` (`T:packages/oauth-provider/src/metadata.ts#L120-L139`).
  - Claude: "Claude normally selects CIMD only when your authorization server metadata advertises both `"client_id_metadata_document_supported": true` and `"none"` … otherwise falls back to DCR" (C L92). Claude also notes that DCR "register[s] a new client on every fresh connection" (C L97).
  - → `mcp` + `cimd` meets Claude's CIMD condition. [INFERENCE: verify in the POC.]
- **PKCE:** "PKCE is always required for public clients" (`D:guides/1-7-upgrade-guide` L427). Discovery advertises `code_challenge_methods_supported: ["S256"]` (`metadata.ts#L98`). Claude sends S256 on every request (C L166).
- **Protected-resource metadata:** `/.well-known/oauth-protected-resource` is served automatically. `requireMcpAuth` answers unauthenticated calls with `401` + RFC 9728 `WWW-Authenticate` (`D:plugins/mcp` L135-L150, L228). Claude requires exactly that 401 pointer, and `resource` must equal the MCP URL as typed (C L176-L190).
- **Consent page + workspace pick:**
  - `consentPage` receives a signed query (`client_id`, `scope`), checked with `verifyOAuthQueryParams`, and completes with `authClient.oauth2.consent(...)` (`D:plugins/oauth-provider` L1102-L1146).
  - For workspace selection, use `postLogin: { page: "/select-organization", shouldRedirect, consentReferenceId }` + `authClient.organization.setActive` + `authClient.oauth2.continue({ postLogin: true })`. Consent is stored per org, and `customAccessTokenClaims({ referenceId })` puts the org into the token (L1209-L1270, L1804-L1830). This works for CIMD/DCR clients ("works for clients that register themselves", L1830).
- **Scopes:** the default advertised set is `["openid","profile","email","offline_access"]`. `requireMcpAuth(..., { requiredScopes })` returns 403 `insufficient_scope` for step-up (`D:plugins/mcp` L243-L250, L297-L302).
- **Callback:** register/allow `https://claude.ai/api/mcp/auth_callback` (Desktop, web, and mobile share it; C L206-L211).
- **Transport / runtime.** The docs pair this with the MCP TypeScript SDK **v2** `createMcpHandler(…, { legacy: "reject" })`, `POST` only (`D:plugins/mcp` L174-L224).
  - **Unverified:** whether Claude Desktop speaks the 2026-07-28 MCP protocol. The Claude auth docs cite the 2025-11-25 spec (C L40, L166). If Claude still negotiates 2025-x, `legacy: "reject"` would refuse it. Test before relying on it.
  - The CIMD Node transport (`@better-auth/cimd/node`) is for Node. "Bun, Deno, Workers … must inject an equivalent transport" (`D:plugins/mcp` L56).
- Not recommended: `@better-auth/agent-auth` (separate 0.6.2 package), which "is not yet stable and may change" (`D:plugins/agent-auth` L10-L12).

---

### 7. What is paid

- "Better Auth Infrastructure is a **paid service** that extends your authentication system with a management dashboard, abuse protection, transactional messaging, and enterprise features" (`D:infrastructure/introduction` L8-L9). It's shipped as `@better-auth/infra` (`dash()`, `sentinel()`; npm latest 0.4.27, N), with Audit Logs, Sentinel, and Email/SMS docs (`T:docs/content/docs/infrastructure/{plugins,services}`).
- Pricing ($): "The Better Auth framework is free and open source. Pricing below is for our managed infrastructure."
  - Starter $0: 1 seat, 10,000 audit logs/mo, 1-day retention, 1,000 security detections.
  - Pro $20/mo:
    - 20,000 audit logs, 7-day retention
    - 10,000 security detections
    - **Self-service SSO** and **Directory Sync**: 1 connection each, then $50/mo per connection
    - transactional email $0.001 and SMS $0.09
    - templates and abuse protection
    - custom dashboard domain and **log drain**: $25/mo add-ons each
  - Enterprise: custom.
- So the paid items are:
  - the hosted dashboard (user management UI)
  - **audit logs**
  - Sentinel security detection (credential stuffing, impossible travel, disposable email, …)
  - managed email/SMS
  - **self-service** SSO onboarding links and the Directory Sync UI ("If you're using Better Auth Infrastructure … self-service SSO dashboard … generate onboarding links", `D:plugins/sso` L891-L907)
  - log drain and a custom dashboard domain
- The SSO page also says: "Need self-service SSO where your customers can configure their own SSO connections? Contact us for enterprise" (`D:plugins/sso` L12-L14).
- [INFERENCE] The `sso` and `scim` **plugins** themselves are free. What's paid is the hosted UI that lets customers configure them without us. Build our own admin screen over `registerSSOProvider` / SCIM managed connections, or pay.
