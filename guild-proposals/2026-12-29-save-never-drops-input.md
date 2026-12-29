## Proposal: A save never drops input without saying so

**Guild**: UX/Frontend
**Context**: Two forms with repeatable rows filtered out the incomplete ones on save and then showed
a success message. One kind of row could not even be completed, because its picker could be empty.
**Proposed rule**: A form with repeatable rows states, for each partly filled row, whether the save
stores it or is refused with a message. It never drops the row silently. Only a row with nothing in
it may be dropped without a message. A save is refused only for something the user can correct
without leaving the form; otherwise the missing field is optional.
**Evidence**: Pantry Planner, `/quest-forge fix-dropped-rows`, 2026-12-29 (found by reading
`components/MarketForm/` and `components/ItemForm/`; since built, and tests reproduced the
defect).
**Generalization test**: Any Quest with a form of repeatable rows (invoice lines, contacts, steps,
tags) must decide what a half-filled row does, and filtering before saving is the easy mistake.
**Status**: open
