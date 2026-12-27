## Proposal: Only the latest load changes the screen

**Guild**: UX/Frontend
**Context**: A screen that reads again on focus, search or reload can have two reads running. If the
older one ends last, it replaces the newer result, and an action can then save the old copy.
**Proposed rule**: When a screen can start a load while another is running, only the latest one
changes the records, the loading state, the error text, the toasts or the route. Its tests end the
loads in both orders, by success and by failure. Exception: where the copy on screen is never saved
back, such as a picker's options, an earlier read may fill them until a newer one succeeds.
**Evidence**: Pantry Planner, `fix-overlapping-loads`, 2026-12-24 (old checks reproduced with a
delayed read), and `fix-overlapping-list-loads`, 2026-12-27 (an old copy saved by "Repeat List",
reproduced with a delayed read).
The exception comes from `fix-overlapping-picker-loads`, 2026-12-27: with it, a failed latest read
does not leave a form's picker empty.
**Generalization test**: Any interface that loads data asynchronously and can load it again has this
gap, whatever its stack or storage.
**Status**: open
