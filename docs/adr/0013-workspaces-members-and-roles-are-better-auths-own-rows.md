# Workspaces, members and roles are Better Auth's own rows

A workspace is Better Auth's `organization` row. App tables reference `organization.id`, and the default currency is a column on that row. `can()` reads `member` and `organization_role` in the caller's transaction, so a role change or a removal applies on the next call. We dropped the earlier plan of app-owned mirror tables kept in step by triggers. They copied names, memberships and permissions into a second place without changing any behaviour, and each copy needed its own triggers, backfill and tests.

Auth data stays private through access rules, not copies:
- **Zero's publication** lists columns for Better Auth's tables: `organization (id, name, slug, logo, default_currency)` and `member (id, organization_id, user_id, role)`. A screen that needs more, such as member names or role names, adds only those columns. Sessions, accounts, verification rows, passkeys, API keys and role permissions are never published. Every synced query filters through the caller's own `member` row.
- **The `jobs` role** gets column `SELECT` on `member (id, organization_id, user_id, role)` and `organization_role (organization_id, role, permission)`, which `can()` reads. A core function the worker runs gets a grant for each further column it reads, and never for sessions, accounts, verification rows, passkeys or keys.

## Consequences

- Better Auth generates its schema, so constraints it can't declare live in a hand-written migration: the currency format, one membership per user and workspace, and one custom role per name and workspace.
- A Better Auth upgrade that renames a published or granted column needs a migration of the publication and the grants.
