# Ultracite Code Standards

This project uses **Ultracite**, a zero-config preset that enforces strict code quality standards through automated formatting and linting.

## Quick Reference

- **Format code**: `bunx ultracite fix`
- **Check for issues**: `bunx ultracite check`
- **Diagnose setup**: `bunx ultracite doctor`

Biome (the underlying engine) provides robust linting and formatting. Most issues are automatically fixable.

---

## Core Principles

Write code that is **accessible, performant, type-safe, and maintainable**. Focus on clarity and explicit intent over brevity.

### Type Safety & Explicitness

- Use explicit types for function parameters and return values when they enhance clarity
- Prefer `unknown` over `any` when the type is genuinely unknown
- Use const assertions (`as const`) for immutable values and literal types
- Leverage TypeScript's type narrowing instead of type assertions
- Use meaningful variable names instead of magic numbers - extract constants with descriptive names

### Modern JavaScript/TypeScript

- Use arrow functions for callbacks and short functions
- Prefer `for...of` loops over `.forEach()` and indexed `for` loops
- Use optional chaining (`?.`) and nullish coalescing (`??`) for safer property access
- Prefer template literals over string concatenation
- Use destructuring for object and array assignments
- Use `const` by default, `let` only when reassignment is needed, never `var`

### Async & Promises

- Always `await` promises in async functions - don't forget to use the return value
- Use `async/await` syntax instead of promise chains for better readability
- Handle errors appropriately in async code with try-catch blocks
- Don't use async functions as Promise executors

### React & JSX

- Use function components over class components
- Call hooks at the top level only, never conditionally
- Specify all dependencies in hook dependency arrays correctly
- Use the `key` prop for elements in iterables (prefer unique IDs over array indices)
- Nest children between opening and closing tags instead of passing as props
- Don't define components inside other components
- Use semantic HTML and ARIA attributes for accessibility:
  - Provide meaningful alt text for images
  - Use proper heading hierarchy
  - Add labels for form inputs
  - Include keyboard event handlers alongside mouse events
  - Use semantic elements (`<button>`, `<nav>`, etc.) instead of divs with roles

### Error Handling & Debugging

- Remove `console.log`, `debugger`, and `alert` statements from production code
- Throw `Error` objects with descriptive messages, not strings or other values
- Use `try-catch` blocks meaningfully - don't catch errors just to rethrow them
- Prefer early returns over nested conditionals for error cases

### Code Organization

- Keep functions focused and under reasonable cognitive complexity limits
- Extract complex conditions into well-named boolean variables
- Use early returns to reduce nesting
- Prefer simple conditionals over nested ternary operators
- Group related code together and separate concerns

### Security

- Add `rel="noopener"` when using `target="_blank"` on links
- Avoid `dangerouslySetInnerHTML` unless absolutely necessary
- Don't use `eval()` or assign directly to `document.cookie`
- Validate and sanitize user input

### Performance

- Avoid spread syntax in accumulators within loops
- Use top-level regex literals instead of creating them in loops
- Prefer specific imports over namespace imports
- Avoid barrel files (index files that re-export everything)
- Use proper image components (e.g., Next.js `<Image>`) over `<img>` tags

### Framework-Specific Guidance

**Next.js:**

- Use Next.js `<Image>` component for images
- Use `next/head` or App Router metadata API for head elements
- Use Server Components for async data fetching instead of async Client Components

**React 19+:**

- Use ref as a prop instead of `React.forwardRef`

**Solid/Svelte/Vue/Qwik:**

- Use `class` and `for` attributes (not `className` or `htmlFor`)

---

## Testing

- Write assertions inside `it()` or `test()` blocks
- Avoid done callbacks in async tests - use async/await instead
- Don't use `.only` or `.skip` in committed code
- Keep test suites reasonably flat - avoid excessive `describe` nesting

## When Biome Can't Help

Biome will catch most mechanical issues automatically. Focus your attention on:

1. **Business logic correctness** - Biome can't validate your algorithms
2. **Meaningful naming** - Use descriptive names for functions, variables, and types
3. **Architecture decisions** - Component structure, data flow, and API design
4. **Edge cases** - Handle boundary conditions and error states
5. **User experience** - Accessibility, performance, and usability considerations
6. **Documentation** - Add comments for complex logic, but prefer self-documenting code

---

Most formatting and common issues are automatically fixed by Biome. Run `bunx ultracite fix` before committing to ensure compliance.

---

# UX contract

Every UI spec links to this contract.

1. **Speed.** A loading state shows for at most 100 ms. Switching views or records renders in under 100 ms. First load takes about 1 s or less, depending on how much syncs first. Speed is checked by hand on the deployed app at each demo.
2. **Live writes.** Every write shows instantly and reaches other open tabs within 1 s.
3. **Keyboard.** Every action works from the keyboard, through the command menu and list shortcuts.
4. **Undo.** Every destructive action can be undone.
5. **Modules.** A new workspace shows only Plays, Unibox and Deals. Other modules stay hidden until someone switches them on.
6. **Price first.** Anything that spends credits shows its price, with a breakdown, before it runs.
7. **Runway.** The usage bar shows when the included credits run out at current schedules, and the daily spend after that.
8. **Cost per result.** Each play shows its cost per positive reply and per meeting.

---

# Database

- **Explicit `jobs` grants.** Every migration that creates an app table must explicitly grant `SELECT, INSERT, UPDATE, DELETE` on that table by name to `"jobs"` (no `TRUNCATE`, `REFERENCES`, or `TRIGGER`).
- **Better Auth tables.** Grant `"jobs"` column-level `SELECT` only on the specific Better Auth columns that core functions read (ADR 0013: `member (id, organization_id, user_id, role)` and `organization_role (organization_id, role, permission)`). Never grant at table level and revoke a column.
- **No default or schema-wide grants.** Never use `ALTER DEFAULT PRIVILEGES` or `ON ALL TABLES IN SCHEMA` for `"jobs"`: Better Auth tables are created by the same migrator in `public`, so either would hand `"jobs"` future auth tables.
- **Sequences & passwords.** IDs are prefixed cuid2 strings, so `"jobs"` needs no sequence grants; if a migration adds a sequence `"jobs"` needs, grant `USAGE` on it in the same migration. Never put passwords in migrations.
- **Enforced by CI.** `packages/testing/test/jobs-role.test.ts` fails if any table breaks this rule.

---

## Agent skills

### Issue tracker

GitHub Issues on `statusunknown418/openlangen`, with one milestone per stage and milestone in `docs/plan.md`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.

### ui-sdk

Before using `ui-sdk` (installed in `apps/web`), follow the `ui-sdk` skill if it's installed, and read `apps/web/node_modules/@ui-sdk/react/docs/llms.txt`. To build a new component, also search `apps/web/node_modules/@ui-sdk/react/docs/core.md` by heading, and read `apps/web/node_modules/@ui-sdk/react/docs/rendering.md` next to it.
