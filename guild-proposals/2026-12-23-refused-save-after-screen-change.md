## Proposal: Say what the screen shows when a save it did not wait for is refused

**Guild**: UX/Frontend, or Product/Ideation (`guilds/product-ideation/feature-brief-mode.md`)
**Context**: A screen that changes first and saves afterwards shows unsaved data as saved when the
save is refused. A message that disappears does not fix it: once it is gone, the change looks saved.
**Proposed rule**: When a screen changes before its save finishes, its Brief chooses between undoing
the change and keeping it. If it is kept, a sign stays visible until a save succeeds, and that save
must include every kept change. The Brief also covers two quick changes where only one save fails.
**Evidence**: Pantry Planner, `fix-silent-save-errors`, 2026-12-23. Three saves in shopping mode
showed no error, and two of them stored an older copy of the checks. Found by reading the code.
**Generalization test**: Any application that updates the screen before a local or remote save has
this gap, whatever its stack.
**Status**: open
