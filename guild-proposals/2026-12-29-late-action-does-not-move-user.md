## Proposal: A late action does not move a user who left

**Guild**: UX/Frontend
**Context**: A screen that saves and then navigates, or closes a window, acts on whatever is open
when the save ends. If the user has moved on, it takes them out of their new screen.
**Proposed rule**: What an action does to the route, or to an open window, applies only while the
user is still in the visit, or the opening of the window, where they started it. Its result is still
stored and told. Check that the screen is in view at the press, not only that it was left later: a
menu or window still open over another screen can start an action. Before removing a late
navigation, check that no screen relied on it to refresh.
**Evidence**: Pantry Planner, `fix-late-save-navigation`, 2026-12-29. Moving to the list screen was
reproduced earlier with delayed writes; the other cases were found by reading the code.
**Generalization test**: Any interface that navigates after an asynchronous action has this gap,
whatever its stack.
**Status**: open
