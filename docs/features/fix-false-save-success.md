# Feature Brief: fix-false-save-success

## Title
The app never says a change was saved when the record no longer exists

## Context
The Quest Brief asks for lists, items and markets the user can rely on. Today, saving a change
to a record that is gone stores nothing, and the app still says "Updated!".

Likely modules: the four record services in `services/`, the four `components/*Form/`,
`components/ShoppingListList/`, `components/ShopModeSave/`, and at most one new helper.

Why it happens (found by reading the code, not reproduced): the four update functions skip the
write when they do not find the id, and end as if they had saved. Every caller trusts that:

| Caller | Shown today when the record is gone |
|---|---|
| The four edit forms | "... Updated!", then the list screen |
| "Repeat List" on the list screen | "List restarted!", then shopping mode: "List not found." |
| Shopping mode: a check, the Add window, "Done" | nothing, so the change looks saved |

"Finish" in shopping mode saves nothing, so it is not affected.

**How a user gets here: rarely.** Edit screens and shopping mode read the record again each time
they open. A record already gone shows "... not found." or "List not found.", with nothing to
save. It has to disappear while the screen is open, which today takes a slow phone and quick taps:

- In an edit form, the user confirms "Delete", closes the dialog with its X while the delete is
  running, and presses "Update". The same works with a list's delete dialog and "Repeat List".
- A backup without the record is restored while its edit screen or shopping mode is open, in the
  moment before the restore opens Home.

It will become common with **shared-lists**, when another person can delete a list being used.

## Scope
**One rule for updates.** Updating a list, item, market or category that is not stored writes
nothing and reports an error. Callers can tell this error from a failed write or read without
comparing message texts. The record is never created again: a delete is final
(**fix-overlapping-saves**).

**What the user sees** is one `customError` toast, with the title that action already uses:

| Action | Title | Text |
|---|---|---|
| "Update Market" | "Error saving market" | "This market no longer exists." |
| "Update Item" | "Error saving item" | "This item no longer exists." |
| "Update List" | "Error saving list" | "This list no longer exists." |
| "Update Category" | "Error" | "This category no longer exists." |
| "Repeat List" | "Error restarting the list." | "This list no longer exists." |
| Any save in shopping mode | "Error saving list" | "This list no longer exists." |

- **Edit forms** stay open and keep everything typed, as after any failed save.
- **"Repeat List"** stays on the list screen and does not open shopping mode.
- **Shopping mode** treats it as a refused save (**fix-silent-save-errors**): the change stays on
  screen, the notice appears, and only the newest save counts. Only the toast's text is new.

Any other failed save keeps its current texts.

`docs/architecture.md`, "How it behaves", gains this rule in the same change.

**Constraint for the build**: the four forms and `components/ShoppingListList/` are listed in
`eslint-suppressions.json`. Neither their counted lines nor their longest function may grow
(`guilds/code-style/violation-baseline.md`).

## Out of scope
- **fix-late-save-navigation**: owns what a save, delete or restart that ends late does to the
  screen the user is on now. Here, a late error only shows its toast.
- **fix-deleted-item-refs**: owns lists that still count a deleted item. Saving a list that exists
  but refers to deleted items, or to a deleted market, still works.
- **fix-second-delete-refresh**: owns deleted records that stay on a list screen. Opening one
  already shows "... not found."
- **fix-finish-list**: owns what "Finish" records.
- **fix-category-delete-return**: owns where deleting a category leads.
- **localization**, **accessibility-baseline**: own translating and announcing the messages.
- Deleting a record that is already gone: it still says "Deleted", which is true.
- Disabling "Update" while a delete is running, saving the typed data as a new record, and
  bringing a deleted record back.
- Changing the "not found" screens.

## Acceptance criteria
Stored (`seedAll`): the markets Corner and Depot, the categories Fridge and Shelf, the items Milk
and Bread, the list Week. "Removed" means the test takes the record out of the storage while the
screen is open, leaving any others of its kind.

1. **An update of a missing record is refused.** In each of the four collections, with A and B
   stored, updating an unknown id rejects, writes nothing and leaves A and B as they were. The
   next save still runs. The same holds when the collection is `[]` or was never written, and the
   key then stays as it was. The error is distinguishable from that of a failed write.
2. **An edit form says so and keeps what was typed.** On each of the four edit screens, the user
   types the name "Renamed", the record is removed, and the user presses the update button. The
   only toast is the one in the table. The stored text is unchanged, the screen is the same,
   "Renamed" is still in its field and the update button can be pressed. Pressing it again shows
   the toast again.
3. **"Repeat List" does not restart a missing list.** Week is finished and on the list screen, and
   is then removed. "Repeat List" shows only "Error restarting the list." / "This list no longer
   exists.". The stored text is unchanged and the app stays on the list screen.
4. **Shopping mode does not hide it.** Week, with Milk and Bread, is open in shopping mode and is
   then removed. Checking Milk shows only "Error saving list" / "This list no longer exists.".
   Milk stays checked ("1 of 2 items"), the notice is visible and the stored text is unchanged.
   Removing Bread in the Add window, and pressing "Done", each show the same toast and store
   nothing.
5. **An update pressed during a delete does not claim success.** On each edit screen the delete's
   write is held, the user closes the dialog with its X and presses the update button, and the
   write then ends. The record stays deleted. The toasts are the usual deleted one and then the
   one in the table, with no "Updated!". The app ends where a delete alone leads.
6. **Other failures and successes keep their messages.** A failed write still shows "Something
   went wrong." in the forms, "Please try again." for "Repeat List" and "Your latest changes are
   not saved." in shopping mode. Updating a record that exists shows its usual success toast.

### Existing tests that change
Two, both in `services/save-order.test.ts`. They wait for all saves together, so the new error
would fail them:

- **117-126**, "an update that finds no record writes nothing and ends its turn", in the four
  collections: the update of `gone` is now expected to reject. Stays: one write, and `a`, `b` and
  `c` stored.
- **134-149**, only the case "delete then check-off": the check-off is now expected to reject.
  Stays: the list does not come back and `b` is stored as "Earlier". "Check-off then delete" is
  unchanged.

No other test that updates a missing record was found. If another one fails, the code is wrong,
not the test.

### Existing code and its tests
The project was adopted, so this is what the tests cover today, from reading them:

- **Covered**:
  - an update changes only the record with that id (`services/record-services.test.ts`);
  - a failed write in an edit form keeps the typed name, shows the error title and does not
    navigate (`app/edit-screens.test.tsx`);
  - "Repeat List" when it works (`app/repeat-list.test.tsx`), and its error title when the lists
    cannot be read (`app/unreadable-list-actions.test.tsx`);
  - a refused save in shopping mode, with its full toast and the notice
    (`app/shop-now-save-errors.test.tsx`);
  - an unknown id on the edit screens and in shopping mode (`app/edit-screens.test.tsx`,
    `app/shop-now-load.test.tsx`).
- **Not covered, to characterize first**:
  - a failed write in each edit form shows exactly one toast, with its full text, and the update
    button can be pressed again. Today only the title is checked;
  - a refused "Repeat List" shows "Please try again.", stays on the list screen and still shows
    the list. A failed write is not covered there at all;
  - updating an item, market or category keeps stored fields that the update does not mention,
    while updating a list replaces the whole record;
  - the X closes the delete dialog of an edit form while the delete is running, and the delete
    then ends as usual.
- **Not covered, and not to be pinned**: "Updated!", "List restarted!" or silence for a record
  that is gone. These are the defects, so criteria 2 to 5 are their first tests, seen failing
  before the fix.

## Edge cases
- **The user left before the error arrives**: the toast is shown wherever they are. Nothing moves.
- **A check-off waiting behind a delete of its list**: it is refused, and the list stays deleted.
- **An older save in shopping mode finds the list gone, but a newer one has started**: only the
  newest result is shown, as for any refused save.
- **The same id is restored by a backup while the form is open**: the record exists, so the
  update is stored.
- **An update that changes nothing** in a record that exists is a success, as today.
- **The collection cannot be read**: the record is not known to be gone, so the usual error is
  shown, never "no longer exists".
- **Logs**: the error contains no name or other user data.

## Open questions / assumptions
The developer chose this feature so that the app stops showing "Updated!" when nothing was saved.
They stated nothing else, so these are proposals to confirm at the Checkpoint:

1. **The form stays open with the typed data.** The user can copy it to a new record. The cost is
   a form that can never be saved. Set aside: go to the list screen with the error, which
   discards what was typed.
2. **The message says that the record no longer exists.** Set aside: the existing "Something went
   wrong.", which is smaller but invites a retry that cannot work.
3. **The record is not created again.** Set aside: save it as new, which would undo a delete the
   user asked for.
4. **Shopping mode keeps its notice**, "Not saved yet. Your next change will try again.". For a
   missing list that retry also fails, but each one shows the reason again. Set aside: a second
   notice text for this case, which is more honest but adds a state for something very rare today
   (**shared-lists** can add it); or leave the screen, which loses the list while shopping.
5. **"Repeat List" does not reload the list screen.** In the case known today, the running delete
   already reloads it. Set aside: reload it after this error too.

Assumptions:

- Kept as one feature. Once the update functions report the error, every caller is affected, so
  the parts cannot ship apart safely.
- The impact today is small, because the case is rare. The developer may prefer to do a more
  visible fix first.
