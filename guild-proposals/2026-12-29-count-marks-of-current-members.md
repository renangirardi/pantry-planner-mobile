## Proposal: Count only the marks of current members

**Guild**: Data
**Context**: A shopping list stores its item ids and, separately, the ids that are checked. Removing
an item left its check stored, and the screens counted the length of the checked ids, so a list
could look finished with an item still missing.
**Proposed rule**: When a record keeps a collection and a second list of ids that marks some of its
members (checked, selected, read), removing a member removes its mark in the same save, and a member
added again starts unmarked. Any count or finished status uses only the marks of current members,
never the length of the marks, so that data stored before the rule is also shown correctly.
**Evidence**: Pantry Planner, `/quest-forge fix-removed-item-checks`, 2026-12-29 (found by reading
the code; since built, and tests reproduced the defect)
**Generalization test**: Yes. Task lists, playlists, carts, polls and reading lists all keep members
and marks, and have the same defect if the two lists are changed or counted separately.
**Status**: open
