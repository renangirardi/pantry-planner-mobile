# Feature Brief: fix-removed-item-checks

## Title
An item removed from a list no longer counts as checked

## Context
The Quest Brief promises lists that can be followed at the market, and that checked items stay
checked. Today a removed item leaves its check behind, so a list can look finished while an item is
still missing.

Likely modules: `app/shopping-list/shop-now/[id]/`, `components/ShoppingListForm/`,
`components/ShoppingListList/ShoppingListListItem/` and one new pure helper in `utils/`.

Why it happens (found by reading the code, not reproduced):

- In shopping mode, `handleToggleAddList` removes the item and its quantity, but not its check.
- The edit form saves `...initialData`, which still holds the checks of the items removed in it.
- The counts use the length of `checkedItemsIds`, whatever is in the list. With Milk and Bread in
  the list and only Milk checked, removing Milk shows "1 of 1 items" and "All done!".

## Scope
- **Removing an item removes its check**, in the Add window of shopping mode and in the edit form.
- **An added item always starts unchecked**, even if it was checked before it was removed, or if an
  old check for it is still stored. In the edit form this includes removing an item and adding it
  back before saving. Its quantity is already cleared in that case.
- **Only checks of items in the list count**, everywhere a count or a finished status is shown: the
  header, progress bar and "Finish" dialog of shopping mode, and the text and button of each list
  on the list screen. This corrects lists already stored, with no data migration.
- The checks of the items that stay in the list do not change.

How the figures are calculated, always from the list as it is on screen:

| Figure | Formula |
|---|---|
| Total | number of ids in `itemsIds`; 0 if it is missing or null |
| Checked | number of ids in `itemsIds` that are also in `checkedItemsIds` |
| Left | total minus checked, never negative |
| Percentage | checked / total, rounded to a whole number as today; 0% if the total is 0 |

"In the list" means that the id is in `itemsIds`, whether or not the item still exists in the
pantry.

**Data contract** for later features: a check counts only if its item is in `itemsIds`. Stored lists
may still hold other checks, so no feature may use the length of `checkedItemsIds` as a count.
`docs/architecture.md`, "Data model", says so in the same change.

**Constraint for the build**: the three existing files are in `eslint-suppressions.json`. Neither
their counted lines nor their longest function may grow
(`guilds/code-style/violation-baseline.md`).

## Out of scope
- **fix-deleted-item-refs**: owns items deleted from the pantry. Their ids are still in `itemsIds`,
  so they still count in the total, and as checked if they were checked. Saving keeps both.
- **fix-duplicate-checks**: owns "Duplicate List" copying the checks. A copy still receives them
  all; here, only those of items in the list count.
- **fix-list-without-items**: owns the error when an item is added or removed in shopping mode in a
  list with no `itemsIds`. Here, such a list only has to be counted without failing.
- **fix-empty-list-done**: owns the "All done!" header and the dialog text of a list with no items.
  See "Open questions", 4.
- **fix-finish-list**: owns what "Finish" records. Here, only the count in its dialog changes.
- **shared-lists**: owns two people changing the same list at the same time.
- Rewriting stored lists at launch, on import or in `services/`.
- The wording of the messages, including "1 items".

## Acceptance criteria
Milk is `i1` and Bread is `i2`. Unless a criterion says otherwise, the list has both, in that order,
and "stored" means the list read back from the storage.

1. **Removing in shopping mode removes the check.** With only Milk checked, removing Milk in the Add
   window stores `itemsIds` `["i2"]` and `checkedItemsIds` `[]`. The screen shows "0 of 1 items",
   "0%", "Let's get everything." and "End Shopping Early", and the dialog says "You still have 1
   items left. End anyway?". With both checked, removing Milk stores the checks `["i2"]` and shows
   "1 of 1 items", "All done!" and "Finish Shopping!".
2. **An item added in shopping mode is unchecked.** After the first case of criterion 1, adding Milk
   again stores `itemsIds` `["i2", "i1"]` and `checkedItemsIds` `[]`, and shows "0 of 2 items". The
   result is the same for a list stored with `itemsIds` `["i2"]` and an old check `["i1"]`.
3. **Removing in the edit form removes the check.** With both checked, removing Milk and pressing
   "Update List" stores `itemsIds` `["i2"]` and `checkedItemsIds` `["i2"]`. This holds for the "x"
   beside the item and for the "Add Items" window.
4. **An item added in the edit form is unchecked.** With both checked, removing Milk, adding it back
   and pressing "Update List" stores `itemsIds` `["i2", "i1"]` and `checkedItemsIds` `["i2"]`. For a
   list stored with `itemsIds` `["i2"]` and checks `["i1", "i2"]`, adding Milk stores the same.
5. **Lists already stored are corrected on screen.** Both lists below have `itemsIds` `["i2"]`.
   Showing them on the list screen and opening them in shopping mode does not change what is stored.

   | Stored checks | List screen | Shopping mode |
   |---|---|---|
   | `["i1"]` | "1 item", no "done", "Start Shopping" | "0 of 1 items", "Let's get everything." |
   | `["i1", "i2"]` | "1 item (All done!)", "Repeat List" | "1 of 1 items", "All done!" |

6. **Worked example of the count.** A list has Milk, Bread and Eggs (`i3`), and the stored checks
   are `["i1", "i1", "i9"]`, where `i9` is not in the list. The list screen shows "3 items (1 done)"
   and "Continue Shopping". Shopping mode shows "1 of 3 items" and "33%", and the dialog says
   "You still have 2 items left. End anyway?". If Eggs is deleted from the pantry, the figures are
   the same. A list with checks `["i1"]` whose `itemsIds` is missing or null shows "0 items" and
   "Start Shopping" on the list screen, and "0 of 0 items" and "0%" in shopping mode.

**Existing tests that change: none.** If one fails, the code is wrong, not the test. Those
closest to this change:

- `app/shopping-list/[id]/index.test.tsx:29`, `app/shopping-list/[id]/check-offs.test.tsx` and
  `app/shop-now-then-update-list.test.tsx`: "Update List" keeps the checks of items that stay.
- `app/shop-now-save-errors.test.tsx:154`: removing Bread keeps the check of Milk.
- `app/shop-now-add-and-finish.test.tsx:39` and `:56`: adding and removing with nothing checked.
- `app/repeat-list.test.tsx`: a finished list offers "Repeat List", which clears every check.

This feature replaces two lines of earlier Briefs, neither of them tested for a removed item:
**fix-stale-edit-forms**, "Saving a list from its edit screen keeps its `checkedItemsIds`", now
holds only for items that stay; **fix-silent-save-errors**, "It is stored as the screen holds it",
now means without the check.

### Existing code and its tests
- **Not covered, to characterize first**, with every check belonging to an item in the list: the
  list screen's "(1 done)", "(All done!)", "Start Shopping" and "Continue Shopping"; in shopping
  mode, "All done!", the percentage, "Finish Shopping!" and the dialog text "Awesome! You got
  everything on the list. Ready to checkout?".
- **Not covered, and not to be pinned**: a removed item that still counts, "2 of 1 items", 200%, or
  a negative number of items left. This is the defect.

## Edge cases
- **Repeated ids in `checkedItemsIds`** (an imported backup): the item counts once. Unchecking it
  removes all its copies, as today.
- **A repeated id in `itemsIds`** (an imported backup): it counts as many times in the total as in
  the checked figure, so the list can still be completed.
- **`checkedItemsIds` missing or null**: nothing is checked. Adding, removing and saving work.
- **A removal whose save is refused**: the screen shows the item removed and unchecked, with the
  usual notice. The storage keeps both until the next successful save, which removes both. Leaving
  before that brings both back, as **fix-silent-save-errors** decided.
- **Two quick taps on the same item in the Add window**: removed and added again, so unchecked.
- **An edit form with old checks**: not possible today. The form reads the list on each focus, after
  any save in progress, and is discarded when the user leaves (**fix-stale-edit-forms**,
  **fix-overlapping-saves**). So it does not need to merge its checks with newer ones.
- **An edit form closed without saving** changes neither the items nor the checks.
- **Old checks of items the user did not touch** may stay stored or be dropped by a later save. No
  test should require either.
- **Removing the last item** leaves an empty list with no checks (see "Open questions", 4).

## Open questions / assumptions
Proposals to confirm at the Checkpoint. The Brief is written with the recommended option of each.

1. **Correct lists already stored?** Recommended: yes, by counting only the checks of items in the
   list. Set aside: rewriting the stored lists once, which risks the user's data for the same
   result; or correcting only new removals, which leaves today's wrong lists wrong.
2. **Does an item removed and added again come back unchecked?** Recommended: yes, as its quantity
   already does. The cost is that a tap by mistake in the Add window loses the check. Set aside:
   remembering the check, which would show an item just added as already bought.
3. **The same inside the edit form, before saving?** Recommended: yes, so both places follow one
   rule. Set aside: keeping the check if the item is in the list when the form is saved. That is a
   little simpler, but the result would depend on when the user saved.
4. **An empty list with old checks will say "All done!"** in the shopping mode header, and the
   dialog will say "Awesome! You got everything on the list.". Today it says "Let's get everything."
   and shows "1 of 0 items". Every other empty list already says "All done!", and
   **fix-empty-list-done** will correct them all. Recommended: accept it until then,
   and forge that entry soon. Set aside: correcting the empty list here, taking over that entry.

Assumption: the feature stays whole. It needs six criteria and at most one new module, and stopping
new old checks without correcting the count, or the reverse, would leave the defect visible.
