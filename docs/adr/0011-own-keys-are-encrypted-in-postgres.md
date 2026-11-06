# Own keys are encrypted in Postgres, and only the hosts that call models can open them

A workspace's own model keys are used before ours and never spend credits (`docs/plan.md`, "Own keys"). Kyla calls models from two hosts: the web app on Vercel for chat, and the worker on Fly for turns that outgrow their budget and, later, Kyla's tasks. Both read own keys from one `credential` table in PlanetScale, which implements TanStack AI's `CredentialStore` (`@tanstack/ai/byok`):
- **Sealed before storage.** Our code encrypts each key with AES-256-GCM through `node:crypto` before it reaches the database. The associated data is the workspace ID plus the credential ID (`anthropic`), so a sealed key copied into another workspace's row won't open. Each row names the key that sealed it, so keys can be rotated by re-sealing rows.
- **The key never sits in the database.** `CREDENTIALS_KEY` is a sensitive server variable on the web app and the worker only. zero-cache and Hatchet never get it, and CI uses a throwaway one.
- **One resolver.** `kylaModel` in `packages/kyla` picks the key once per turn on each host: the workspace's own key, read with `readCredential` with the workspace as tenant and no user, else our `ANTHROPIC_API_KEY`. It returns which one it used, and every usage row records that as its key source. We don't use `storedProviderKeys`, because it falls back to the env var without saying so. A workspace key that won't open, or that the provider rejects, stops the turn with a plain-language error and never falls back to ours.
- **Write-only.** Admins add and remove keys. After saving, the app shows the provider, who added it and when, never any part of the key. The table is never in Zero's publication, and the worker's `jobs` role can read it but not write it. Job payloads carry IDs only (ADR 0001), and errors pass through `scrubSecrets` before they're logged. Removing a key deletes its row.

We rejected two alternatives:
- **Plain rows.** Anyone who can read the database could read every own key: read-only roles, backups, and agents running read queries.
- **A cloud KMS now.** It adds a vendor and a network call to every decryption, and the self-hosted compose file (ADR 0007) has none. It stays the upgrade path from `docs/research/jobs-database-safety.md` §6 (option (c)): with workload identity, a leaked environment alone opens nothing. Since each row names its sealing key, the move is a re-seal, not a schema change.

This doesn't protect against a leak of the web app's or the worker's environment, which gives up a database URL and the key together. That's why only those two hosts hold it. Losing `CREDENTIALS_KEY` makes every saved key unreadable, so workspaces would have to add them again.

Mailbox tokens (ADR 0009) can use the same table later, with a key of their own kept where sends happen, as the plan requires.
