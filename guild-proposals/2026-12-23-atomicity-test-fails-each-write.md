## Proposal: an all-or-nothing test fails each write position in turn

**Guild**: Testing/QA (`guilds/testing-qa/test-techniques.md`, "Storage failures")
**Context**: Storage fakes have no transactions. Rejecting only the first call of the batch write
passes code that writes one key at a time.
**Proposed rule**: A test of an operation that must apply fully or not at all fails the first,
second, ... nth write in turn, n being the number of records it changes, and accepts only all old
data or all new data.
**Evidence**: Pantry Planner, fix-backup-categories, 2026-12-23: with one write per key, the failure
of write 1 passed and the failures of writes 2 to 4 caught it.
**Generalization test**: Any Quest with a multi-record write meets the same gap in a fake.
**Status**: open
