# Ordered rows use lexicographic position keys

People put stages in order by dragging them. They will do the same with deals inside a board column, sidebar items, views, page blocks and record-page sections, and Zero syncs every row that changes. With integer positions, one drag rewrites every row between the old slot and the new one. Moving the last of 200 deals to the top sends 200 updates to every open tab and writes 200 changes into the audit trail, and it collides with anyone else reordering the same list. So every `position` column is a text key from Rocicorp's `fractional-indexing`. A move or an insert writes only its own row, with a key generated between its new neighbours, and there is always room for another key between two others. Rows are ordered by `position`, then `id`. Two people who drop into the same gap at the same moment get the same key, and the `id` keeps that tie in a stable order.

## Considered Options

- **Integers renumbered on every move:** rejected for the reasons above.
- **Integers with gaps (steps of 1,000):** a move writes one row until a gap fills, then a mass renumbering runs at an unpredictable moment.
- **Floating-point midpoints:** one row per move, but a double runs out of precision after about 50 drops into the same gap, and then two rows silently share a position.

## Consequences

- **Collation:** the keys assume ASCII byte order, where `Zz` sorts before `a0`. Zero runs the same query in the browser, in its SQLite replica and in Postgres. The first two compare strings by code unit, while Postgres's usual `en_US.UTF-8` collation puts `a0` first. Every `position` column and its index therefore use `COLLATE "C"`. Without it the board and the server disagree and nothing reports an error. Local Postgres often defaults to C, so tests alone don't catch a missing `COLLATE`.
- **The public API never exposes keys.** `/api/v1` returns `position` as an integer rank computed from the order. The key format stays internal and can change without a new API version.
- **No rebalancing job.** Keys grow by about one character for every six drops into the same gap, which normal use never makes long. Add a rewrite job only if measured keys grow long.
