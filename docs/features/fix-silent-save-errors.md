# Feature Brief: fix-silent-save-errors

## Title
Shopping mode says when a change was not saved, and keeps it for the next save

## Context
Criterion 2 of the Quest Brief promises that checked items stay checked. In shopping mode the screen
changes first and saves afterwards. When the save is refused, the change stays on screen, nothing is
stored and nothing is said, so the user finds out only after leaving. A save is refused when the
write fails, or when the stored lists cannot be read (fix-storage-read-failure).

Likely modules: `app/shopping-list/shop-now/[id]/` and one new module under `components/`.

## Scope
**One rule for all three saves**: checking an item, adding or removing one in the Add window, and
closing that window.

- **Keep the change.** A refused save undoes nothing on screen: checks, items and typed quantities
  stay as the user left them.
- **Save everything each time.** Every save stores the items, quantities and checks known to the
  screen, so the next successful save also stores what an earlier one could not. Today the two Add
  window saves store old checks. This part closes **fix-lost-check-offs** (question 2).
- **Toast** on each refused save: `customError`, text1 "Error saving list", text2 "Your latest
  changes are not saved."
- **Notice** between the list and the progress bar, where it does not move the items: "Not saved
  yet. Your next change will try again." It appears with a refused save and stays until a save
  succeeds or the screen loads the list again.
- **Only the newest save counts.** If a newer save has started, the result of an older one changes
  neither the toast nor the notice, because the newer one carries the same changes.
- No refused save leaves an unhandled rejection. `services/storage.ts` already logs the cause.

**The Add window** is a native modal and covers both the toast and the notice. Nothing is shown
inside it. Closing it always saves again: if that works, nothing was lost; if not, the user sees the
toast and the notice as it closes.

**Leaving the screen** keeps nothing in memory, as today. Coming back shows what is stored, without
the notice.

**Constraint for the build**: `app/shopping-list/shop-now/[id]/index.tsx` is listed in
`eslint-suppressions.json`. Neither its counted lines nor its longest function may grow
(`guilds/code-style/violation-baseline.md`), so new code goes to the new module.

## Out of scope
- A retry button, automatic retries, and a warning when leaving with unsaved changes.
- "Finish": it stores nothing and its message does not claim a save. The notice stays visible until
  the user confirms. **fix-finish-list** owns what Finish records.
- **fix-false-save-success**: owns saving a list that was deleted elsewhere. Until then such a save
  counts as successful here and shows no notice. Once it reports an error, this feature shows it.
- **fix-overlapping-saves**: owns the order in which two saves reach the storage.
- **fix-overlapping-loads**: owns results of an earlier visit's load.
- **fix-removed-item-checks**: owns the check of an item removed from the list. It is stored as the
  screen holds it.
- **fix-list-without-items** and **fix-modal-back-button**: unchanged.

## Acceptance criteria
The list has Milk and Bread, nothing checked, and Milk with quantity "2 un". "Refused" means both a
failed write and an unreadable lists collection, unless a criterion names one.

1. **A refused check is reported and kept.** Checking Milk while saves are refused leaves the stored
   text unchanged, Milk checked ("1 of 2 items"), the notice visible and exactly one toast with the
   texts above. The press does not reject.
2. **The next successful save stores everything.** After a refused check of Milk, checking Bread
   with saves working stores both checks and removes the notice. In the reverse order (Milk saved,
   Bread refused), only Milk is stored, both stay checked and the notice is visible.
3. **The Add window never drops a check.** With no failure, check Milk, then open the Add window,
   remove Bread and press "Done". After each of the two saves, Milk is still stored as checked.
4. **A refused save in the Add window keeps items and quantities.** With saves refused, remove
   Bread, type "3 un" for Milk and press "Done": the stored text is unchanged, the list shows Milk
   with "3 un" and no Bread, and the notice is visible. With saves working again, checking Milk
   stores the removal, "3 un" and the check, and removes the notice.
5. **An outdated result is ignored.** Check Milk, then Bread, with both saves held. The save of
   Bread succeeds, then the save of Milk fails: both checks are stored, with no toast and no notice.
   After a refused check, leaving and coming back shows the stored checks and no notice.

**Existing tests that change: none.** In `app/unreadable-shop-now.test.tsx`, "is not stored" ignores
a rejection that will no longer happen. It still passes; only its comment becomes outdated.

**Characterization tests needed first**, for the Add window, with saves working:
- Adding an item shows it in the list and stores it; removing one hides it and stores the removal
  of the item and of its quantity.
- A typed quantity is not stored while typing. "Done" stores it, closes the window and shows it.
- "Finish" with items left goes to the list screen and does not change the stored text.

They start with nothing checked, so that none of them records the lost check-offs as expected.

## Edge cases
- **Storage stays broken for the whole trip**: the user can keep ticking items off. Each change
  shows the toast again and the notice stays. Everything since the last success is lost on leaving.
- **Repeated failures**: toasts do not stack. The library shows one at a time, and a new one
  replaces the text and restarts its 4 seconds.
- **Unchecking after a refused check**: also a change, so it saves. If that works, the notice goes.
- **The refused change was the last item**: any later change saves it, and so does opening the Add
  window and pressing "Done".
- **While a save is running** a change looks saved for a moment. The notice comes with the result.
- **The save fails after the user left**: the toast is still shown; the notice is not, even on a
  later visit.
- **App closed while the Add window is open**: changes refused inside it are lost without a message.

## Open questions / assumptions
For the developer to decide. The brief is written with the recommended option of each.

1. **After a refused save.** Recommended: keep the change, with a toast and a notice that stays.
   - *Keep, with only the toast*: smaller, but after 4 seconds an unsaved check looks saved.
   - *Undo, with a toast*: the screen shows what is stored, but the user must tap again with one
     hand, cannot tick anything off while storage is broken, and loses typed quantities. It also
     needs care: when Milk fails and Bread succeeds, the second save already stored Milk, so
     undoing Milk would show the opposite of what is stored.
2. **Include fix-lost-check-offs.** Recommended: yes. Without it, a successful save in the Add
   window removes the notice although it stored old checks, so the screen would say "saved" when
   it is not. It needs only the current checks in two saves, plus criterion 3. Set aside: doing it
   next, which leaves the notice wrong until then. It could ship alone, so keeping both together is
   the developer's choice.
3. **One text for all actions.** Recommended, because each save stores everything. Set aside: a text
   per action, which would name only the last of several unsaved changes.

Assumptions:

- The Add window covers the toast (`guilds/stack/ui.md`, and read in the code; not checked on a
  device). That Guild has a modal that shows messages render its own toast. This one shows none,
  because closing it saves again. Set aside: a message inside the window, in a shared component.
