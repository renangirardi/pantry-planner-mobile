# Feature Brief: fix-overlapping-picker-loads

## Title
In forms, an older load never replaces newer picker options

## Context
The Quest Brief asks for items, markets and lists the user can record and rely on. Today a record
just created in a shortcut window can disappear from its picker, and a location can then be lost.

Likely module: `components/PickerOptions/` only. `components/ItemForm/` and
`components/ShoppingListForm/` use it and should not need to change.

Why it happens (found by reading the code, then reproduced in tests with a delayed read):

- A form reads the options of its two pickers when it opens, and both again after a create in a
  shortcut window. Every read that ends replaces its picker's options, whichever load it is from.
- Reads wait for earlier saves, not for each other. If the first read ends last, its copy, made
  before the create, replaces the newer one.
- The form keeps the selected id, but looks up its name in the options. The new record then looks
  unselected, although saving still stores its id.
- The aisles also come from the options. The new market's aisles cannot be chosen, and saving drops
  a location without an aisle.
- An earlier load that fails late shows "Could not load some options." over complete pickers.

## Scope
A form starts a **load** when it gains focus and after each create in one of its shortcut windows.
A load reads both pickers, and each read ends on its own. A load is **earlier** when the same form
has started a newer one.

Options, for each picker on its own:

- **Older options never replace newer ones.** Once a load has given a picker its options, an earlier
  load changes nothing in that picker, whether it succeeds or fails.
- **Until then, an earlier load still counts.** If it succeeds while the newer read is running, or
  after that read failed, the picker offers its records. A newer read that succeeds replaces them.
- **A failed read changes no options**, as today.

| Newer read of the picker | Earlier read of it | The picker offers |
|---|---|---|
| succeeded | succeeds or fails, before or after | the newer options |
| still running | succeeded | the earlier options, until the newer read succeeds |
| failed | succeeds, before or after | the earlier options |
| failed | fails | what it had |

The toast "Could not load some options.", for the load as a whole:

- **Only the latest load can show it**, once, if either of its reads failed and the form is still
  focused. An earlier load never shows it.

Must not change:

- **What the user selected or typed.** Options never clear a selection. A selected id that is not in
  the options shows no name, and is still saved.
- One picker works while the other is still loading or has failed.
- A load that ends after the user left the form shows no toast.

## Out of scope
- **fix-overlapping-loads** and **fix-overlapping-list-loads** (both done): own shopping mode and
  the list screens.
- **fix-late-save-navigation**: owns a create that ends late and closes a window opened since.
- **fix-dropped-rows**: owns the silent discard of a location without an aisle. This feature only
  stops a late load from causing it.
- **accessibility-baseline**, **fix-modal-back-button**: own the pickers' labels and back button.
- Selecting the new record automatically, a loading text in the pickers, a retry button, any new
  message, and cancelling reads.
- A shared module for the three slices, as **fix-overlapping-loads** decided.

## Acceptance criteria
"Held" means that the test delays a storage read until it chooses to end it. A held read answers
with what was stored when it started: `holdReads` in `testing/edit-screens.tsx`, not `holdRead` in
`testing/held-storage.ts`.

Stored: the markets Corner and Depot, the categories Fridge and Shelf, the items Milk and Bread
(`seedAll`). The forms are the create-new screens. "First load" is the one that starts when the form
opens; "second load" is the one that starts after the create.

1. **A new record stays offered and selected.** The first load's read of the collection is held.
   The user creates the record in the shortcut window, the second load ends, and the user selects
   the record. Then the first load ends: its name stays in the form, and the picker still offers
   it. Saving stores its id. This holds for:
   - a market and an item ("Newitem", whose row keeps the quantity "3") in the list form;
   - a category in the item form.
2. **A new market's aisle can be chosen.** In the item form, with the first load's read of the
   markets held, the user adds a location and creates "Newmart" with the aisle "Bakery", number 3.
   The second load ends, the user selects Newmart, and then the first load ends. Newmart stays
   selected, "Bakery" can be chosen, and the item is stored with that market and aisle.
3. **An earlier load that fails late says nothing.** The second load ended with Newmart offered, and
   the first load's read of the markets then fails, in each form. Newmart is still offered, and the
   only toast is "Market Created!".
4. **When the latest read fails, an earlier one still fills the picker.** In each form, Newmart was
   created and the second load's read of the markets fails. The first load's read succeeds after it
   and, in a second case, before it. Both times the picker offers Corner and Depot without Newmart,
   the typed name stays, and "Could not load some options." is shown exactly once.
5. **An earlier load that ends first does not decide the result.** Newmart was created and the reads
   of the markets of both loads are held. In both cases below there is no error toast, and Newmart
   is offered when the second load ends.
   - The first load succeeds: Corner and Depot are offered at once.
   - The first load fails: the picker stays empty.
6. **Each picker is judged on its own.** In the item form, the reads of the categories of both loads
   are held, and those of the markets are not. Newmart was created and is offered. The first load's
   categories end: Fridge and Shelf are offered, and Newmart still is. The second load's categories
   then fail: all of them stay offered, and the error toast is shown once.

**Existing tests that change: none.** No test overlaps two loads of one form. If an existing test
fails, the code is wrong, not the test.

For the tests: `holdReads` also holds the read that a create makes of its own collection. With the
hold kept on, the reads are, in order: first load, create, second load. A return to a create-new
screen may start two loads, because the form is built again.

### Existing code and its tests
The change is in `usePickerOptions` in `components/PickerOptions/index.ts`. The project was adopted,
so this is what the tests cover today, from reading them:

- **Covered**:
  - both pickers offer the stored records, and a create works (`app/create-new-forms.test.tsx`);
  - one unreadable picker, a failure after the user left, and a failed second load
    (`app/unreadable-pickers.test.tsx`);
  - a record created in a window is offered, and the typed name stays
    (`app/shopping-list/[id]/index.test.tsx`, `app/pantry-items/[id]/index.test.tsx`), and a new
    market can be selected (`app/edit-stays-focused.test.tsx`);
  - a selected id missing from the options is still saved (`app/unknown-category.test.tsx`,
    `app/unreadable-edit-screens.test.tsx`).
- **Not covered, to characterize first**, with loads that do not overlap:
  - a market, category or item created in a window, then selected, is stored by its id on save;
  - a selected item keeps its row and quantity after a second load that succeeds;
  - one picker offers its records while the other's read is held;
  - both reads of one load fail: one toast, not two;
  - the item window of the list form is closed while its own load is held, and that load then fails:
    no toast.
- **Not covered, and not to be pinned**:
  - older options replacing newer ones, and the toast of an earlier load. That is the defect, so
    criteria 1, 2 and 3 are its first tests, seen failing before the fix. Criteria 4 to 6 also have
    parts that already hold today and must survive it;
  - "No options available." and "No items available in your pantry." while a read is running;
  - when the toast appears if one read failed and the other is still running.

## Edge cases
- **Several creates in a row**: three or more loads can run. For each picker, the newest load that
  succeeded wins, whatever the order in which they end.
- **One read of a load fails, and a create starts a newer load before the other read ends**: the
  earlier load shows no toast. If the problem remains, the newer load shows it.
- **The picker is open when an earlier load ends**: it stays open and offers the newer options.
- **Forms inside forms**: the item window has its own two pickers and its own loads. "Earlier" never
  compares loads of two forms.
- **Leaving and returning**: the form is built again, so a load of the earlier visit cannot reach
  it, and shows no toast.
- **A selected record deleted elsewhere**: the newest options no longer have it. No name is shown
  and the id is still saved, as today.
- **An earlier load that never ends** has no effect on newer options or on the latest load's toast.
- **A failure of an earlier load is still logged** by the services, with `console.error`.

## Open questions / assumptions
Decided by the developer on 2026-12-24: three slices with no shared module.

Assumptions, for the developer to correct at the Checkpoint:

- **An earlier load may still fill a picker that has nothing newer.** This differs from the other
  two slices, where only the latest load counts. There, an old copy on screen could be saved over
  newer data; a form saves only the ids the user picks. Set aside: the same strict rule here. It is
  simpler to state, but if the latest read failed, the categories could stay empty although an
  earlier read had them. A new item needs a category, so the user would have to leave and lose what
  they typed.
- **Only the latest load shows the toast.** An earlier failure is about options already replaced or
  being read again. Set aside: one toast for each failed load, as today.
- The old read is ignored, not cancelled: the storage library offers no way to cancel it.

Seen while reading, not reproduced and not part of this feature. The developer added both to the
backlog on 2026-12-27:

- **fix-nested-market-option**: in the list form, a market created from inside the item window is
  not offered by the list's own market picker if the user then closes the item window without
  creating the item.
- **fix-picker-loading-text**: while options are being read, a picker says that there are none.
