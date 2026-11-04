# i18n for TanStack Start (React 19, SSR)

## Answers (2026-11-03)

1. **What TanStack ships:** Only **Paraglide JS** examples, and only for Paraglide. There are four: React [`examples/react/start-i18n-paraglide`](https://github.com/TanStack/router/tree/main/examples/react/start-i18n-paraglide) (Start + SSR), React [`examples/react/i18n-paraglide`](https://github.com/TanStack/router/tree/main/examples/react/i18n-paraglide) (Router, client-only), and Solid twins of both ([solid/start-i18n-paraglide](https://github.com/TanStack/router/tree/main/examples/solid/start-i18n-paraglide), [solid/i18n-paraglide](https://github.com/TanStack/router/tree/main/examples/solid/i18n-paraglide)). Both React apps are also e2e suites ([e2e/react-start/i18n-paraglide](https://github.com/TanStack/router/tree/main/e2e/react-start/i18n-paraglide), [e2e/react-router/i18n-paraglide](https://github.com/TanStack/router/tree/main/e2e/react-router/i18n-paraglide)). The [i18n guide](https://tanstack.com/router/latest/docs/guide/internationalization-i18n) also covers library-free `/{-$locale}/…` optional params. Beyond that it only links out: to Intlayer's docs and to a third-party use-intl blog. TanStack has **no** Lingui or i18next example (checked the full repo tree). Lingui keeps its own Start example: [lingui/js-lingui `examples/tanstack-start`](https://github.com/lingui/js-lingui/tree/main/examples/tanstack-start).
2. **Options that work with React 19 + Start SSR:** **Paraglide** (3.1.0, released 2026-11-04 UTC), **Lingui** (6.12.0, 2026-11-03), **react-i18next** (17.1.12 / i18next 26.7.1, 2026-11-03/01) and **use-intl** (4.14.9, 2026-10-02) all qualify. Their React 19 peer ranges are in the table below, and all four are actively released.
   - **Paraglide** comes closest to drop-in. It has a URL strategy, a cookie strategy and an `Accept-Language` strategy, and keeps a request-scoped locale through AsyncLocalStorage. Message functions are typed and tree-shaken per message. Each message that is kept still ships **every** locale's string, because per-locale builds don't yet work with Start.
   - **Lingui** gives you extraction-first PO catalogs and loads one catalog per locale (no per-message tree-shaking). Typed IDs are opt-in.
   - **i18next** and **use-intl** need hand-wired SSR and locale routing in Start. Both get key types through module augmentation, and neither tree-shakes per message.
3. **Retrofitting:** The work is mostly mechanical, but only one primary-source **codemod** exists: `i18next-cli instrument`. It is heuristic, rewrites hardcoded strings into `t()`/`<Trans>` calls, and only targets i18next. The others mostly detect strings rather than rewrite them:
   - Lingui's `lingui extract` only collects strings that are already wrapped. `eslint-plugin-lingui` `no-unlocalized-strings` flags unwrapped strings but has no autofix.
   - The inlang CLI only offers `check` and `machine translate`, and doesn't wrap strings. Its Sherlock VS Code extension extracts one string per click.
   - Intlayer's compiler/`intlayer extract` *can* rewrite components, but only into Intlayer's own API.
4. **Built-in `Intl` (no library):** It covers per-deal currency (`NumberFormat` with `style:"currency"` and an ISO 4217 `currency`), dates, number ranges and compact numbers, relative time, plural/ordinal categories, lists and display names. All of these are Baseline widely available on MDN, and `DurationFormat` became Baseline in 2025. It does **not** provide message catalogs, interpolation (`Intl.MessageFormat` is still a TC39 Stage 1 proposal), automatic unit choice for relative time, or currency conversion.

---

## 1. TanStack official material

The guide is [TanStack Router: Internationalization (i18n)](https://tanstack.com/router/latest/docs/guide/internationalization-i18n), source file [`docs/router/guide/internationalization-i18n.md`](https://github.com/TanStack/router/blob/main/docs/router/guide/internationalization-i18n.md).
- **Library-free routing:** One optional-param route `/{-$locale}/about` matches `/about`, `/en/about` and `/fr/about`. Locales are validated in `beforeLoad`. Switching uses `<Link params={(prev)=>({...prev, locale})}>`.
- **Paraglide, client-only:** The router's `rewrite: { input: deLocalizeUrl, output: localizeUrl }` maps `/de/ueber` to the canonical `/about`.
- **Paraglide, Start SSR:** `src/server.ts` wraps `handler.fetch` in `paraglideMiddleware`, and the root route sets `<html lang={getLocale()}>`. The guide also covers prerendering through `localizeHref` and translated pathnames typed from `FileRoutesByTo`.
- **"Additional patterns" links:** It points to [Intlayer's docs](https://intlayer.org/doc/environment/tanstack-start) and to a use-intl blog post ([nikuscs.com](https://nikuscs.com/blog/13-tanstackstart-i18n/), secondary). Neither is maintained by TanStack.

What the Start example contains, read from the [repo files](https://github.com/TanStack/router/tree/main/examples/react/start-i18n-paraglide):
- **Dependencies:** `@tanstack/react-start ^1.169.4`, `react ^19.1.1`, `@inlang/paraglide-js ^2.4.0`. Note that `^2.4.0` will not pick up Paraglide 3.
- **Vite plugin config:** `strategy: ['url','cookie','preferredLanguage','baseLocale']`, `outputStructure: 'message-modules'`, plus per-locale `urlPatterns` (e.g. `/de/ueber`).
- **Messages:** `messages/{locale}.json`, configured by `project.inlang/settings.json` with plugin-message-format@4.

According to Paraglide's own site, TanStack runs this example in e2e on every router commit ([paraglidejs.com](https://paraglidejs.com/), [tanstack-start page](https://paraglidejs.com/tanstack-start)).

## 2. Options in detail

Versions and dates come from the npm registry (`dist-tags.latest` and `time`), fetched 2026-11-03:

| Package | Latest | Released | React peer |
|---|---|---|---|
| [@inlang/paraglide-js](https://www.npmjs.com/package/@inlang/paraglide-js) | 3.1.0 (3.0.0 on 2026-11-03; 2.29.3 on 2026-10-28) | 2026-11-04 UTC | none (framework-agnostic) |
| [@lingui/core / react / cli / vite-plugin](https://www.npmjs.com/package/@lingui/react) | 6.12.0 | 2026-11-03 | `^16.14 \|\| ^17 \|\| ^18 \|\| ^19` |
| [i18next](https://www.npmjs.com/package/i18next) / [react-i18next](https://www.npmjs.com/package/react-i18next) | 26.7.1 / 17.1.12 | 2026-11-01 / 2026-11-03 | `>=16.8.0` |
| [i18next-cli](https://www.npmjs.com/package/i18next-cli) | 1.82.4 | 2026-11-03 | — |
| [use-intl](https://www.npmjs.com/package/use-intl) | 4.14.9 | 2026-10-02 | `^17 \|\| ^18 \|\| ^19` |
| [@inlang/cli](https://www.npmjs.com/package/@inlang/cli) | 3.6.0 | 2026-11-03 | — |
| [intlayer](https://www.npmjs.com/package/intlayer) / react-intlayer | 9.7.1 | 2026-11-03 | `>=16` |
| [@tanstack/react-start](https://www.npmjs.com/package/@tanstack/react-start) | 1.169.4 | 2026-10-22 | `>=18 \|\| >=19` |

### 2a. Paraglide JS (inlang), MIT
- **Locale routing and SSR detection:**
  - `urlPatterns` together with the router `rewrite` gives `/es/...` prefixes and translated slugs ([TanStack guide](https://paraglidejs.com/tanstack-start)).
  - `strategy` is an ordered fallback chain. `url` and `cookie` are server-visible. `preferredLanguage` reads `navigator.languages` on the client and the `Accept-Language` header on the server ([strategy docs](https://paraglidejs.com/strategy)).
  - `paraglideMiddleware` stores the locale per request in AsyncLocalStorage, so `getLocale()` stays correct under concurrent requests ([home, "SSR Ready"](https://paraglidejs.com/)).
  - By default, `setLocale()` does a **full document navigation** rather than an in-place re-render ([home](https://paraglidejs.com/)). That matters for a Zero-synced SPA, because a reload re-hydrates the client. This is an inference from the docs, not something I measured.
- **Type safety:** Messages compile to typed functions such as `m.greeting({ name })`, so a typo in a key or parameter is a compile error ([home](https://paraglidejs.com/)). Version 3 writes `.d.ts` files directly without needing TypeScript, and the CLI emits declarations by default ([CHANGELOG 3.0.0](https://github.com/opral/paraglide-js/blob/main/CHANGELOG.md)). You can also type translated pathnames against `FileRoutesByTo` ([guide](https://paraglidejs.com/tanstack-start)).
- **Bundle:**
  - Messages are ESM functions, so the bundler drops unused ones. However, "default output includes configured locales for retained messages" ([tanstack-start](https://paraglidejs.com/tanstack-start)).
  - `experimentalPerLocaleBuild` ships only the active locale, but "TanStack Start and SvelteKit currently own their Vite application build… The backend fails" ([compiling-messages](https://paraglidejs.com/compiling-messages)).
  - Dynamic `m[key]` access keeps the whole catalog. An optional lint rule, `paraglide/no-dynamic-message-access`, flags it ([basics](https://paraglidejs.com/basics)).
- **Translation files and MT:**
  - Messages live in JSON in git, configured by `project.inlang/settings.json`. Plugins also read i18next JSON and ICU MessageFormat 1 files ([tanstack-start](https://paraglidejs.com/tanstack-start)).
  - `npx @inlang/cli machine translate` uses a free community service by default (translate.demosjarco.dev, not affiliated with inlang, stability not guaranteed). Bring your own key to use Google, DeepL or OpenAI. `--force` runs it in CI.
  - `npx @inlang/cli check` fails CI on missing translations, missing variables or unused messages ([@inlang/cli README](https://www.npmjs.com/package/@inlang/cli)).
- **Maturity:**
  - 3.0.0 shipped 2026-11-03 with breaking changes. It removed `additionalFiles` and `experimentalMiddlewareLocaleSplitting`, and made virtual modules the Vite default ([CHANGELOG](https://github.com/opral/paraglide-js/blob/main/CHANGELOG.md)).
  - The homepage still says "on v2" ([home](https://paraglidejs.com/)).
  - TanStack's examples are still on `^2.4.0`. Unverified: whether the TanStack examples run on v3 as-is. I only read their package.json and config; I did not build them.

### 2b. Lingui, MIT
- **Locale routing and SSR detection:**
  - The official Start example uses a `routes/$lang/` segment and a Start **request middleware** ([`lingui-middleware.ts`](https://github.com/lingui/js-lingui/blob/main/examples/tanstack-start/src/modules/lingui/lingui-middleware.ts)).
  - The middleware runs `setupI18n()` per request and dynamically imports that locale's `.po` file. It passes `{ locale, i18n }` through context.
  - The locale is detected in this order: `?locale` query, then a `locale` cookie, then `Accept-Language`, then the default ([`i18n.server.ts`](https://github.com/lingui/js-lingui/blob/main/examples/tanstack-start/src/modules/lingui/i18n.server.ts)). A server function sets the cookie on switch ([`functions/locale.ts`](https://github.com/lingui/js-lingui/blob/main/examples/tanstack-start/src/functions/locale.ts)).
  - The example's deps are `@lingui/* ^6`, `react ^19.2`, `vite ^8`, with the macro wired in through `@rolldown/plugin-babel` ([package.json](https://github.com/lingui/js-lingui/blob/main/examples/tanstack-start/package.json)).
- **Type safety:** Messages are source text in `<Trans>` or `` t`…` `` macros, and IDs are generated, so there are no keys to mistype. Typed IDs are opt-in through `Register` module augmentation ([typed-message-ids](https://lingui.dev/guides/typed-message-ids.md)).
- **Bundle:**
  - The runtime is "around 2 kB and ships no message parser" ([introduction](https://lingui.dev/introduction.md)).
  - At build time messages become compact IDs ([optimizing-bundle-size](https://lingui.dev/guides/optimizing-bundle-size.md)).
  - Loading is per locale: you dynamically import one catalog. The experimental Dependency Tree Extractor can split catalogs per page ([dynamic-loading-catalogs](https://lingui.dev/guides/dynamic-loading-catalogs.md)).
  - It does not tree-shake per message.
- **Translation files and MT:**
  - The flow is `lingui extract` (with `--clean` to drop obsolete messages), then translate the PO/JSON files, then compile, or let the Vite plugin compile on the fly ([CLI](https://lingui.dev/ref/cli.md), [vite-plugin](https://lingui.dev/ref/vite-plugin.md)).
  - `lingui check sync` runs in CI ([CLI](https://lingui.dev/ref/cli.md)).
  - There is no built-in MT. The documented TMS integrations are Crowdin and Translation.io ([tools](https://lingui.dev/tools/introduction.md)). Agent skills are published at [lingui/skills](https://github.com/lingui/skills).
- **Maturity:** Lingui is on 6.12.0, with roughly weekly minor releases (6.9.1 → 6.12.0 between 2026-10-09 and 2026-11-03, per npm).

### 2c. i18next + react-i18next, MIT
- **Locale routing and SSR detection:**
  - Neither TanStack nor i18next documents Start. react-i18next's SSR page prescribes "one i18next instance per request" plus `I18nextProvider`/`useSSR(initialI18nStore, initialLanguage)`, and covers only Next.js, Remix and Gatsby ([react-i18next SSR](https://react.i18next.com/latest/ssr)).
  - In Start you would write your own request middleware and `{-$locale}` routing, following the TanStack guide. That is an inference; there is no official example.
- **Type safety:** Keys are typed through `CustomTypeOptions` module augmentation, with an opt-in selector API (`enableSelector`, since v25.4) ([TypeScript](https://www.i18next.com/overview/typescript.md)). `i18next-cli types` generates the types ([i18next-cli](https://www.npmjs.com/package/i18next-cli)).
- **Bundle:** Resources load per namespace and language, whether bundled or fetched over HTTP ([add-or-load](https://www.i18next.com/how-to/add-or-load-translations.md)). There is no per-message tree-shaking. The maintainers say they "could bring down i18next to 4kb gzipped" by precompiling, which implies the default core is larger ([comparison](https://www.i18next.com/overview/comparison-to-others.md)).
- **Translation files and MT:**
  - `i18next-cli` provides `extract`, `status`, `lint` (hardcoded strings), `types`, `instrument` and `localize`.
  - AI translation goes through Locize, the paid TMS run by the same maintainers, via `locize-sync --auto-translate` ([i18next-cli](https://www.npmjs.com/package/i18next-cli)).
  - The i18next TMS comparison lists BYOK-LLM support in Locize, Crowdin, POEditor, Tolgee and SimpleLocalize ([TMS](https://www.i18next.com/overview/translation-management-systems.md)).
- **Maturity:** Started in 2011 ([history](https://www.i18next.com/misc/the-history-of-i18next.md)). Releases come out several times a week.

### 2d. use-intl (core of next-intl), MIT
- **Locale routing and SSR detection:**
  - use-intl "lacks… Routing APIs" and Server Components integration. It gives you `IntlProvider`, `useTranslations` and `useFormatter` ([core-library](https://next-intl.dev/docs/environments/core-library)).
  - In Start you load the locale and messages in a loader or middleware and wrap the app in `IntlProvider`. That is an inference: next-intl publishes no Start guide, and the guides that exist are secondary ([TanStack-linked blog](https://nikuscs.com/blog/13-tanstackstart-i18n/), [Intlayer blog](https://intlayer.org/blog/tanstack-start-internationalization-using-use-intl)).
- **Type safety:** `AppConfig` augmentation covers `Locale`, `Messages` and `Formats`, and gives type-safe arguments ([TypeScript](https://next-intl.dev/docs/workflows/typescript)).
- **Bundle:** You pass the messages object to the provider, so there is no per-message tree-shaking. next-intl's `messages.precompile` and `useExtracted` (experimental) are configured through the **Next.js plugin's** Turbo/Webpack loader ([plugin](https://next-intl.dev/docs/usage/plugin), [extraction](https://next-intl.dev/docs/usage/extraction)). Unverified: whether either works with use-intl on Vite. The docs only describe the Next.js plugin.
- **Translation files and MT:** Messages are JSON, with Crowdin documented ([next-intl docs nav](https://next-intl.dev/docs/workflows/typescript)). The inlang CLI also reads next-intl files ([@inlang/cli](https://www.npmjs.com/package/@inlang/cli)).
- **Maturity:** 4.14.9 on 2026-10-02. This is the slowest release cadence of the four (4.14.5 → 4.14.9 between Sep 14 and Oct 2).

### 2e. Intlayer (TanStack-linked, not TanStack-maintained)
9.7.1 on 2026-11-03 ([npm](https://www.npmjs.com/package/intlayer)). It has its own [TanStack Start guide](https://intlayer.org/doc/environment/tanstack-start). I didn't evaluate it in depth: it is a smaller project, and its own docs are the only source.

## 3. Retrofitting an English-only app

The general cost: every user-visible string moves to a catalog or call site, plus `<html lang>`, the server middleware, and every date and number formatter. The tooling:

| Tool | Detects hardcoded strings | Rewrites code | Notes |
|---|---|---|---|
| [`i18next-cli instrument`](https://www.npmjs.com/package/i18next-cli) | yes | **yes**: `'Welcome'` → `t('welcomeBack','Welcome back')`, mixed JSX → `<Trans>` | "heuristic… will not catch 100%". Has `--dry-run` and `--interactive`. Skips template literals with `${}`. i18next only. `localize` chains instrument, extract and Locize AI translation. |
| [`i18next-cli lint`](https://www.npmjs.com/package/i18next-cli) | yes | no | `--update-baseline` makes CI fail only on new strings. |
| [`lingui extract`](https://lingui.dev/ref/cli.md) | no | no | Extracts strings **already** wrapped in macros into catalogs. |
| [eslint-plugin-lingui `no-unlocalized-strings`](https://github.com/lingui/eslint-plugin/blob/main/docs/rules/no-unlocalized-strings.md) (0.16.0, 2026-09-17) | yes | no autofix | Not in `recommended`, needs project-tuned ignores. The `find-unwrapped-strings` agent skill drives the fix loop ([lingui/skills](https://github.com/lingui/skills)). |
| [`@inlang/cli`](https://www.npmjs.com/package/@inlang/cli) | no | no | `check` finds unused, missing and broken messages. `machine translate` fills locales. |
| [Sherlock VS Code](https://inlang.com/m/r7kp499g/app-inlang-ideExtension) | inline | one string per click | "Extract new strings with a simple click". Works with Paraglide through m-function-matcher. |
| [Intlayer compiler / `intlayer extract`](https://intlayer.org/doc/compiler) | yes | yes, injects `useIntlayer()` | Can rewrite files on disk permanently. Intlayer API only. |

Paraglide's own lint rule targets dynamic message access, not hardcoded strings, and "has no automatic fix" ([basics](https://paraglidejs.com/basics)).
- Unverified: whether any Paraglide- or Lingui-specific bulk-wrap codemod exists. I checked the Paraglide docs index ([llms.txt](https://paraglidejs.com/llms.txt)), the Lingui docs index ([llms.txt](https://lingui.dev/llms.txt)) and the inlang CLI README, and found none.

## 4. Built-in `Intl` (MDN)

Everything below is Baseline widely available unless noted ([Intl](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl)).
- **Currency per deal:** [`Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat) takes `{style:"currency", currency: deal.currency}`. The ISO 4217 code is required, and there is no default ([constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat)).
  - Fraction digits default to the currency's ISO 4217 minor unit.
  - `currencyDisplay` can be `symbol`, `narrowSymbol`, `code` or `name`, and `currencySign:"accounting"` gives parentheses for negatives.
  - `notation:"compact"` gives forms like "$1.2M", and `formatRange` formats ranges.
  - `Intl.supportedValuesOf('currency')` lists the valid codes.
  - Baseline since September 2017. There is no FX conversion; you must store the currency code on the deal.
- **Dates:** [`Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat) (2017) supports `formatRange` and the `timeZone` option. The time zone defaults to "the runtime's time zone" ([constructor](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat)). Pass an explicit `timeZone` (the user's setting) so SSR on Vercel (UTC) and the browser render the same thing. That is an inference about hydration mismatch, not something I tested.
- **Relative time:** [`Intl.RelativeTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat) (Sept 2020) handles `format(-1,'day')`, and `numeric:"auto"` gives "yesterday". You compute the value and unit yourself.
- **Plurals:** [`Intl.PluralRules`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules) (Sept 2019) returns the category (`one`, `few`, `other`…) and supports `type:"ordinal"` and `selectRange`. Choosing the string for each category is your job.
- **Also available:** [`ListFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/ListFormat) and [`DisplayNames`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DisplayNames) (April 2021), plus `Collator`, `Segmenter` and `Locale`. [`DurationFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DurationFormat) is Baseline 2025 (newly available).
- **Missing:** translation catalogs and message interpolation. [`Intl.MessageFormat`](https://github.com/tc39/proposal-intl-messageformat) is still at TC39 Stage 1.
- **Server side:** Node's default build is `full-icu`, so every locale is available ([Node Intl docs](https://nodejs.org/api/intl.html)). Unverified: the exact ICU build of the Vercel Node runtime. I assumed the stock Node default.
- **Libraries reuse `Intl`:** Paraglide's formatters are thin wrappers over `Intl.PluralRules`, `NumberFormat`, `DateTimeFormat` and `RelativeTimeFormat` ([home, "Message Format"](https://paraglidejs.com/)). Formatting code written against `Intl` now carries over unchanged.
