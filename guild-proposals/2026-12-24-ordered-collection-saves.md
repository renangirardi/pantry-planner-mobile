## Proposal: Saves that rewrite a whole collection run in order

**Guild**: Data (`guilds/data/client-side-persistence.md`)
**Context**: Without a store with transactions, a save reads a collection, changes one record and
writes everything back. Two saves that overlap erase each other, and no error is shown.
**Proposed rule**: Until the store has transactions, saves that rewrite a whole collection run one
at a time, in the order they were called, reading and writing in the same turn. A read waits for the
saves called before it, so no screen loads an old copy and later saves it over a newer one.
**Evidence**: Pantry Planner, `fix-overlapping-saves`, 2026-12-24. A check-off and "Update List"
could erase each other. Reproduced with delayed writes.
**Generalization test**: Any application that keeps a collection as one stored value (a key-value
store, a JSON file, `localStorage`) has this gap, whatever its stack.
**Status**: open
