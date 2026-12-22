## Proposal: A failed read is never returned as "no data"

**Guild**: Data (`guilds/data/client-side-persistence.md`, "Records that fail their schema on read")
**Context**: The annex says a failed read and a record that fails its schema are handled
separately, but gives rules only for the second.
**Proposed rule**: A data-access function reports a failed read to its caller as an error, never
as an empty result. No write, seed or import runs on top of a collection that could not be read.
**Evidence**: Pantry Planner adoption, 2026-12-22: `getStorageData` returns `[]` when a read or
the JSON parsing fails. The next save writes that empty list plus one record over the user's data,
and the launch seed treats it as a new install. Found by reading the code, not reproduced.
**Generalization test**: Any app that reads, changes and saves stored data can turn a temporary
read error into permanent loss this way, whatever its storage engine.
**Status**: open
