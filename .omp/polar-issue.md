**Title:** Non-exported types break declaration emit: `PolarBetterAuthPlugin` (better-auth) and `ClientBase` (sdk)

## Summary

When a project emits declarations (`declaration: true`, `composite: true`, monorepo project references), wrapping `polar()` or `createPolarCore()` in an exported function fails to compile. In both cases the return type refers to a type that the package's public entry points don't export, so TypeScript can't name it in the emitted `.d.ts`.

| Package | Version | Type that can't be named | Where it's declared |
|---|---|---|---|
| `@polar-sh/better-auth` | 2.1.3 | `PolarBetterAuthPlugin` (return type of `polar()`) | `clients/adapters/better-auth/src/server.ts`: `interface PolarBetterAuthPlugin` is not exported |
| `@polar-sh/sdk` | 1.0.2 | `ClientBase` (return type of `createPolarCore()`) | `sdk/typescript/src/base.ts`, but it is not re-exported from `@polar-sh/sdk/2026-10` (or `2026-04` / `2027-01`) |

## Reproduction

`package.json` dependencies: `@polar-sh/better-auth@2.1.3`, `@polar-sh/sdk@1.0.2`, `better-auth@1.7.12`, `zod`, `typescript@5.9.3`

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "skipLibCheck": true,
    "declaration": true,
    "emitDeclarationOnly": true,
    "outDir": "dist"
  },
  "include": ["*.ts"]
}
```

`auth.ts`:

```ts
import { checkout, polar } from "@polar-sh/better-auth";
import { createPolarCore } from "@polar-sh/sdk/2026-10";
import { betterAuth } from "better-auth";

export const createPolarClient = (accessToken: string) => createPolarCore({ accessToken });

export const createAuth = (accessToken: string) =>
  betterAuth({
    plugins: [
      polar({
        client: createPolarClient(accessToken),
        use: [checkout({ products: [] })],
      }),
    ],
  });
```

`npx tsc -p .` (TypeScript 5.9.3):

```
auth.ts(5,14): error TS2742: The inferred type of 'createPolarClient' cannot be named without a reference to './node_modules/@polar-sh/sdk/dist/base-C7LedWf8.mjs'. This is likely not portable. A type annotation is necessary.
auth.ts(7,14): error TS4023: Exported variable 'createAuth' has or is using name 'PolarBetterAuthPlugin' from external module ".../node_modules/@polar-sh/better-auth/dist/client-8obFJIz8" but cannot be named.
```

TypeScript 7.0.2 reports the same two problems as `TS2883` and `TS4058`.

## Suggested fix

1. **better-auth**: in `src/server.ts`, change `interface PolarBetterAuthPlugin` to `export interface PolarBetterAuthPlugin`. Then add `export type { PolarBetterAuthPlugin } from './server'` to `src/index.ts`.
2. **sdk**: re-export the type from each versioned entry, for example `export type { ClientBase } from "../base"` in `src/2026-10/index.ts` (and likewise for `2026-04` and `2027-01`).

I checked both changes by hand-editing the published `.d.ts` files in the repro above. After the edits, `tsc` passes and the emitted declarations reference `import("@polar-sh/better-auth").PolarBetterAuthPlugin` and `import("@polar-sh/sdk/2026-10").ClientBase`.

## Workarounds today

- **sdk**: annotate the wrapper with the exported alias: `(...): PolarCore => createPolarCore(...)`.
- **better-auth**: there is no clean workaround. You have to patch the package's `dist/*.d.ts` files to export the interface (for example with `bun patch` or `patch-package`).

Possibly related: #8754 (better-auth adapter types as `any`).
