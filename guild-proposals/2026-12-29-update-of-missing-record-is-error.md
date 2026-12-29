## Proposal: An update that finds no record is an error

**Guild**: Data
**Context**: An update function that does not find the id often skips the write and returns
normally. Every caller then reports a success that did not happen.
**Proposed rule**: An update of a record that is not stored writes nothing and reports an error
that callers can tell from a failed read or write. It never creates the record again. Deleting a
record that is already gone may still succeed.
**Evidence**: Pantry Planner, `fix-false-save-success`, 2026-12-29: four services skipped the
write, and their callers then showed "Updated!", "List restarted!" or nothing (found by reading the
code; since built, and tests reproduced the defect).
**Generalization test**: Any app that updates stored records by id can lose the record between
the read and the save, whatever its storage.
**Status**: open
