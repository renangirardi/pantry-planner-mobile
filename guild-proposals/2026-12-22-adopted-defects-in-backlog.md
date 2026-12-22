## Proposal: Record defects of adopted behavior as planned fixes

**Guild**: Product/Ideation (`guilds/product-ideation/vision-mode.md`, "Adopt mode")
**Context**: Adopt mode records existing behavior as `done (pre-existing)`, but does not say where
defects found in that behavior go. Marking the capability `done` alone would hide them.
**Proposed rule**: When adoption finds a defect in existing behavior, the capability stays
`done (pre-existing)` and the defect gets its own `planned` entry, naming the file and whether it
was reproduced or only read in the code. The developer confirms the entries at the Checkpoint.
**Evidence**: Pantry Planner adoption, 2026-12-22: nine defects found across capabilities that
are otherwise complete.
**Generalization test**: Any adopted project can have defects in working features, whatever its
type or stack, and Herald reads the code before the backlog is written in every adoption.
**Status**: open
