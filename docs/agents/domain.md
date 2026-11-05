# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root.
- **`docs/adr/`**: read ADRs that touch the area you're about to work in.
- **`docs/plan.md`**: the stages, milestones and agreed rules. Read the section for the stage or milestone you're working on.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The `/domain-modeling` skill (reached via `/grill-with-docs` and `/improve-codebase-architecture`) creates them lazily when terms or decisions actually get resolved.

`vision/` and `docs/research/` are research input. Where they disagree with `docs/plan.md` or an ADR, the plan and the ADR win. Never edit `vision/`.

## File structure

Single-context: one glossary and one ADR folder cover every app and package.

```
/
├── GLOSSARY.md
├── docs/
│   ├── plan.md
│   └── adr/
│       ├── 0001-kyla-runs-on-tanstack-ai-and-hatchet.md
│       └── …
├── apps/
└── packages/
```

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/domain-modeling`).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0003 (customization is synced rows changed by typed actions), but worth reopening because…_
