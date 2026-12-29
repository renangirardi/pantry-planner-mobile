# Feature Brief: fix-deleted-item-refs

## Title
An item deleted from the pantry no longer counts in shopping lists

## Context
The Quest Brief promises lists that can be followed at the market. Today a list that holds a deleted
item can never be completed, because the item counts in the total but is not shown.

Likely modules: `utils/list-checks.ts`, `app/shopping-list/index.tsx`,
`components/ShoppingListList/`, `app/shopping-list/shop-now/[id]/` and
`components/ShoppingListForm/`.

Why it happens (found by reading the code, not reproduced):

- `deleteItem` changes only the items. The id stays in each list's `itemsIds`.
- `listProgress` counts every id in `itemsIds`, but `groupItemsForShopping` shows only items that
  exist. With Milk and Bread in a list and Bread deleted, checking Milk shows "1 of 2 items", and
  nothing is left to check.

## Scope
- **Only items that still exist in the pantry count**, in the total and in the checked figure: the
  header, progress bar and "Finish" dialog of shopping mode, and the text and button of each list
  on the list screen.
- **Lists already stored are corrected too**, and so are lists from an imported backup. The
  correction is in the count only: no stored list is rewritten.
- **The edit form says "No items selected yet."** when every item of the list was deleted, instead
  of showing an empty box.
- **If the pantry cannot be read, nothing is treated as deleted.** The list screen still shows the
  lists, and counts every id as it does today.

How the figures are calculated, from the list and the pantry as read when the screen gained focus:

| Figure | Formula |
|---|---|
| Counted ids | ids in `itemsIds` whose item is in the pantry; none if it is missing or null |
| Total | number of counted ids |
| Checked | number of counted ids that are also in `checkedItemsIds` |
| Left | total minus checked |
| Percentage | checked / total, rounded to a whole number as today; 0% if the total is 0 |

**Deletion policy of an item**: the delete is allowed, as today. Lists keep the id, its check and
its quantity in the storage, and every screen ignores them (see "Open questions", 2).

**Data contract** for later features: an id in `itemsIds` counts only if its item exists. Without a
successful read of the pantry, no feature may treat an id as deleted or remove it. The build updates
`docs/architecture.md` ("Data model", both places) and row 7 of `docs/conformance.md`.

**Constraints for the build**:

- These are in `eslint-suppressions.json`: `app/shopping-list/shop-now/[id]/index.tsx`,
  `components/ShoppingListForm/index.tsx`, `components/ShoppingListList/index.tsx` and its
  `ShoppingListListItem/index.tsx`. Neither their counted lines nor their longest function may grow
  (`guilds/code-style/violation-baseline.md`). `utils/list-checks.ts` and
  `app/shopping-list/index.tsx` are not listed.
- "Repeat List" and "Duplicate List" save the list object they were given, so that object must be
  the stored list, not a copy without the deleted ids.

## Out of scope
- Removing deleted ids from stored lists: on delete, at launch, on import or on save.
- A warning in the delete confirmation that the item is in a list (see "Open questions", 5).
- **fix-empty-list-done**: owns "All done!" and the dialog text of a list with nothing to show. A
  list with only deleted items now behaves like any other empty list.
- **fix-finish-list**: owns what "Finish" records. **fix-duplicate-checks**: owns the checks that
  "Duplicate List" copies. Deleted ids are copied too, and ignored in the copy.
- **fix-list-without-items**: owns adding or removing an item in a list with no `itemsIds`.
- **fix-second-delete-refresh**: owns the pantry screen after a second delete in a row.
- **shared-lists**: owns what a guest without the owner's items sees. This count would give 0.
- Deleted categories, markets and aisles (see "Open questions", 6).

## Acceptance criteria
Milk is `i1`, Bread is `i2` and Eggs is `i3`. "Deleted" means that the id is in the list and the
item is not in the pantry.

1. **Worked example of the count.** A list has Milk, Bread and Eggs, and Eggs was deleted. Its
   stored checks are as below, where `i9` was never in the list.

   | Stored checks | List screen | Shopping mode |
   |---|---|---|
   | `["i1", "i1", "i9"]` | "2 items (1 done)", "Continue Shopping" | "1 of 2 items", "50%" |
   | `["i1", "i3"]` | "2 items (1 done)", "Continue Shopping" | "1 of 2 items", "50%" |
   | `["i3"]` | "2 items", "Start Shopping" | "0 of 2 items", "0%" |
   | `["i1", "i2"]` | "2 items (All done!)", "Repeat List" | "2 of 2 items", "100%" |

   In the first two rows the dialog says "You still have 1 items left. End anyway?". In the last,
   shopping mode shows "All done!" and "Finish Shopping!". With Eggs in the pantry, the first row
   still shows "3 items (1 done)", and "1 of 3 items" and "33%".
2. **Deleting an item lets its lists be completed.** A list has Milk and Bread. The user deletes
   Bread, from the pantry list or from its edit screen. The stored text of the lists does not
   change. If nothing was checked, the list shows "1 item" and "Start Shopping", and checking Milk
   in shopping mode shows "1 of 1 items" and "All done!". If Milk was already checked, the list
   shows "1 item (All done!)" and "Repeat List".
3. **Saving keeps what is stored for a deleted item.** A list has Milk and Bread, both checked, with
   a quantity for each, and Bread was deleted. Showing it on the list screen, in shopping mode and
   in the edit form changes nothing stored. Unchecking Milk stores the checks `["i2"]`. "Repeat
   List" stores no checks. "Update List" with no edits stores the same items, checks and
   quantities. In all of them `itemsIds` stays `["i1", "i2"]` and the quantities do not change.
4. **A list with only deleted items looks empty.** With Milk in the pantry and only Bread in the
   list, Bread deleted and checked, the list screen shows "0 items" and "Start Shopping". Shopping
   mode shows "This list is empty.", "0 of 0 items" and "0%". The edit form shows "No items selected
   yet.". Adding Milk there and pressing "Update List" makes the list screen show "1 item".
5. **A pantry that cannot be read deletes nothing.** A list has Milk and Bread, only Milk is checked
   and Bread was deleted. With the items unreadable (each case of `UNREADABLE` in
   `testing/unreadable.ts`), the list screen shows "2 items (1 done)" and "Continue Shopping", with
   no error toast, and nothing stored changes. On the next focus after the items can be read again,
   it shows "1 item (All done!)". Shopping mode still says "Could not load this shopping list.". The
   edit form does not say "No items selected yet.", and "Update List" keeps both ids.

**Existing assertion that changes: one**, justified by criterion 1.
`app/shop-now-progress.test.tsx:111-121`, only the row at line 113 (Eggs "deleted from the pantry"):
"1 of 3 items" becomes "1 of 2 items", "33%" becomes "50%", and "2 items left" becomes "1 items
left". The row at line 112 (Eggs "in the pantry") keeps every assertion.

**Existing tests that only need a pantry.** They show the real list screen without storing any
item, so every id would count as deleted. Store Milk and Bread before the screen opens, and keep
every assertion:

| Test | Where the list is stored |
|---|---|
| `app/repeat-list.test.tsx` | line 32 |
| `app/late-save-list-actions.test.tsx`, both "Repeat List" cases | lines 30 and 56 |
| `app/list-actions-reload.test.tsx`, "Repeat List" | line 105 |
| `app/missing-record-lists.test.tsx`, "Repeat List" | line 40 |
| `app/unreadable-list-actions.test.tsx`, action "repeat" | line 56 |
| `app/list-screen-progress.test.tsx`, which also needs Eggs | line 12 |

Authorised by subject: any other test that shows a count or a list button without storing the items
may store them, with its assertions unchanged. The list above comes from reading, not from a run.
Any other failing test means the code is wrong. In particular, the unit tests of `listProgress` in
`utils/list-checks.test.ts` do not change: without a pantry, every id counts.

This feature replaces two lines of **fix-removed-item-checks**: "whether or not the item still
exists in the pantry", and "If Eggs is deleted from the pantry, the figures are the same".

### Existing code and its tests
- **Not covered, to characterize first**:
  - deleting an item leaves the stored text of the lists unchanged;
  - the list screen opens, with its counts and no toast, when the items cannot be read;
  - shopping mode says "This list is empty." for a list with `itemsIds` `[]`;
  - the edit form says "No items selected yet." for a list with no items, not for one with Milk;
  - "Duplicate List" copies `itemsIds` as stored.
- **Not covered, and not to be pinned**: the empty box in the edit form of a list with only deleted
  items. This is the defect.

## Edge cases
- **A repeated id in `itemsIds`** (an imported backup): counts each time if the item exists, and not
  at all if it was deleted.
- **An imported backup whose lists hold ids of items missing from the file**: accepted, as today,
  and those ids do not count.
- **Restoring a backup made before the delete**: it replaces both items and lists, so the item is
  back in the pantry and in the lists of that backup, with the checks it had there.
- **An empty pantry that was read** (every item deleted): every list shows "0 items". The edit form
  keeps today's empty box in this case, because its picker cannot tell an empty pantry from one not
  read yet. The same box shows while the items are being read.
- **The lists cannot be read**: "Could not load your shopping lists.", as today, whatever happened
  to the items.
- **The list screen now reads two collections**: its loading text stays until both reads end. A late
  load is still ignored as a whole (**fix-overlapping-list-loads**). A failed read of the items is
  logged by `services/storage.ts`, as every failed read is.
- **A refused delete**: the item stays in the pantry and still counts. No list is involved.
- **The list is open in another screen when the item is deleted**: each screen reads again on focus.

## Open questions / assumptions
Proposals to confirm at the Checkpoint. The Brief is written with the recommended option of each.

1. **Correct lists already stored?** Recommended: yes. The user has no way to remove a deleted item
   from a list today. Set aside: correcting only future deletes, which leaves stuck lists stuck.
2. **How?** Recommended: count only items that exist, and never remove ids. No user data is written,
   so a failure cannot lose any. The cost: old ids stay in the storage, and every future count must
   look at the pantry. This departs from the Guild's default, which is to block a delete while a
   list uses the item. Set aside:
   - removing the id when the item is deleted: it does not correct stored or imported lists, and
     adds a write of two collections that can be refused or blocked by unreadable lists;
   - both: the same result on screen, with that risk added;
   - blocking the delete: the user would first have to take the item out of every list.
3. **What if the pantry cannot be read on the list screen?** Recommended: show the lists with
   today's count and no message. The cost: until the next good read, a finished list may offer
   "Continue Shopping". Set aside: an error in place of the lists, which hides data that was read;
   or a toast, about a number that is probably right.
4. **A list may become finished, or empty, because of a delete.** Recommended: accept it, with no
   message. A finished list then offers "Repeat List", which clears its checks, instead of "Continue
   Shopping". A list with only deleted items says "All done!" in shopping mode, like every empty
   list, until **fix-empty-list-done**. Set aside: a special text for deleted items.
5. **Should the delete window warn that the item is in lists?** Recommended: not here. It needs a
   read of the lists in two screens and new wording, and the defect is solved without it. Set aside:
   adding it now; or a new backlog entry, if the developer wants the warning.
6. **Deleted categories, markets and aisles.** `docs/conformance.md`, row 7, left them to this
   entry. Recommended: change nothing. Their items and lists fall back to "Other Items" or to
   grouping by category, and nothing gets stuck. Set aside: cleaning those ids too.
7. **The empty box in the edit form.** Recommended: correct it here, as it has the same cause and
   needs one condition. Set aside: leaving it, so a list with "0 items" would open on a blank box.

Assumption: the feature stays whole. It needs five criteria and no new module or screen.
