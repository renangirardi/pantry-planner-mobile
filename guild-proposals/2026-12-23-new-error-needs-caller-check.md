## Proposal: A new error needs a check of every caller

**Guild**: Product/Ideation (`guilds/product-ideation/feature-brief-mode.md`, "Edge cases")
**Context**: A fix often turns a hidden failure into a reported error. Callers written for the old
behavior may then hang, leave the error unhandled or keep stale data that can still be saved.
**Proposed rule**: When a feature makes an existing function report an error it used to hide, the
Brief states what each kind of caller does with it, after every caller has been checked in the code.
**Evidence**: Pantry Planner, `fix-storage-read-failure`, 2026-12-23: once `getStorageData` fails
with an error, two forms do not catch it, and shopping mode stays open on an older list with no
checks, whose next save would erase stored check-offs. Found by reading the code, not reproduced.
**Generalization test**: Any codebase with a shared function that hides failures has callers that
were never written for them, whatever its stack.
**Status**: open
