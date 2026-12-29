# Feature Brief: fix-late-save-navigation

## Title
A slow save no longer changes the screen after the user has left

## Context
The Quest Brief is about shopping faster at the market. Today a save that ends late can take the
user out of the screen they have moved to, such as a list they are checking off.

Likely modules: the four `components/*Form/`, the four `components/*List/`, and at most one new
helper.

Why it happens, from reading the code. Only the move to the list screen was reproduced before, with
delayed writes (backlog). Each action waits for its write, then acts on whatever is open:

| Action that ends late | What it does today, wherever the user is |
|---|---|
| Create, update or delete in a form | opens that area's list screen |
| Delete in the category form | goes back from the screen in view |
| "Repeat List" | opens shopping mode for that list |
| Duplicate or delete on a list screen | writes `status` in the address of the screen in view |
| Create in a shortcut window | closes that window, even if it was closed and opened again |

If the screen in view is another list screen, the new `status` also makes it load again.

## Scope
**One rule.** An action belongs to the **visit** in which its button was pressed. A visit ends when
its screen stops being the one in view, and coming back starts a new visit. When an action ends
after its visit, it does not navigate and does not change the address of any screen.

- **It covers** create, update and delete in the four forms, "Repeat List", "Duplicate List", and
  delete on the four list screens.
- **The save itself does not change.** It is stored, and its success or error toast is shown
  wherever the user is, as earlier fixes decided.
- **Still the same visit**: closing a dialog or window, opening the side menu, searching, or
  sending the app to the background. The action then ends as it does today.

**The same rule for shortcut windows.** A create belongs to one opening of its window. If the user
closed the window before the create ends, no window opened since is closed or cleared. The form
behind still reads its options again, so the new record is offered. It is not selected, as today.

**No list becomes stale.** Today the late navigation also reloads the list. It is not needed after
leaving: a list screen reads on each focus, and that read waits for the saves already called
(**fix-overlapping-saves**). During the same visit the `status` reload is needed and stays.

`docs/architecture.md`, "Screens refresh by reading again", gains this rule in the same change.

**Constraints for the build**:

- The four forms and the four list components are in `eslint-suppressions.json`. Neither their
  counted lines nor their longest function may grow (`guilds/code-style/violation-baseline.md`).
- "The component was removed" does not mean "the user left". Create and list screens stay mounted
  after the user leaves, and a search removes the list component while the user is still there.

## Out of scope
- **Restoring a backup** (`components/ImportBackupModal/`): it still opens Home, even after the user
  left Settings. It replaces all data, and a screen left open could show, and save, old records.
- **fix-tutorial-reset-message**: owns the tutorial reset, which also opens Home when it ends late
  (`app/settings/index.tsx`). It is not a save of the user's records.
- **fix-category-delete-return**: owns where deleting a category leads. During the same visit it
  still goes to Home.
- **fix-second-delete-refresh**: owns a second delete in a row that does not reload the list.
- **fix-nested-market-option**: owns a market created inside the item window of the list form.
- **fix-false-save-success**, **fix-overlapping-saves** and the three **fix-overlapping-…-loads**
  (all done): own the error texts, the order of saves, and late reads.
- A menu or delete window of another list, opened on the same screen while a duplicate or delete
  runs. The reload that follows removes it, as today.
- Blocking the user from leaving during a save, asking for confirmation, keeping what was typed when
  a save fails after the user left, and a link in the toast to open the record.
- A late search (`components/Search/`) and "Finish", which waits for no save.

## Acceptance criteria
"Held" means that the test delays the write until it ends it (`holdWrite` in
`testing/held-storage.ts`). Stored: `seedAll`, plus what a criterion names. "Usual toast" is the one
shown today.

1. **A form that was left moves no one.** In each of the four areas, a create, an update and a
   delete are held. The user opens another area's list screen, and the write ends. The path and the
   parameters stay as they were, the usual toast is shown once, and the change is stored. The other
   screen must not be Home, where going back changes nothing visible.
2. **The list is never stale.** In each area, the user presses the form's button for a create, an
   update and a delete, with the write held, and goes back to that area's list screen. It shows the
   loading indicator. When the write ends, the list shows the new name, the changed name, or no
   deleted record. The user does nothing else, and the address has no `status`.
3. **Coming back does not revive the old action.** With the write held, the user leaves for Home and
   returns to the same screen before it ends:
   - create, in each area: "Second" is typed in the new form. When the write ends, the screen stays,
     "Second" is still typed, and only the first record is stored;
   - update, in each area: when the write ends, the same edit screen shows the form with the stored
     new name;
   - delete, in each area: when the write ends, the same edit screen shows its "not found" text.
4. **An action of a list screen stays there.** Week is finished, Party is not.
   - "Repeat List" of Week is held and the user opens shopping mode for Party. When the write ends,
     Party is still open, "List restarted!" is shown and Week is stored with no checks.
   - "Duplicate List", and a delete on each of the four list screens, are held. The user closes the
     dialog and opens another area's list screen, which loads until the write ends. Its records then
     appear and the address has no `status`. Going back to the first list shows the copy, or no
     deleted record. (Corrected during the build: no delete window can be opened while it loads.)
5. **A late create does not close a new window.** For a market and a category in the item form, and
   a market and an item in the list form: the create is held, the user closes the window with its X,
   opens the same window again and types "Second". When the write ends, the window is open, "Second"
   is typed and the usual toast is shown. After closing it, the picker offers the first record.
6. **A user who stayed sees no difference.** With the write held and then ended, in the same visit:
   - each form goes where it goes today, also when the delete dialog was closed with its X;
   - "Repeat List" opens shopping mode, also when the user searched before the write ended;
   - a duplicate and a delete reload the list without leaving it;
   - a create in a window that is still open closes it, and the picker offers the record.

### Existing tests that change
None found. The tests that hold a write end it on the same screen, or only expect a toast. If an
existing test fails, the code is wrong, not the test. Two are close to the new rule and must pass
unchanged:

- `app/failed-save-behavior.test.tsx`, 76-100: a delete whose dialog was closed with its X still
  leads to the usual screen.
- `app/missing-record-forms.test.tsx`, 103-123: the same, with an update waiting behind the delete.

### Existing code and its tests
The project was adopted, so this is what the tests cover today, from reading them:

- **Covered**:
  - where an update and a delete lead on the four edit screens (`app/edit-screens.test.tsx`);
  - a delete that ends after its dialog was closed (`app/failed-save-behavior.test.tsx`);
  - "Repeat List" when it works (`app/repeat-list.test.tsx`);
  - an error toast after the user left, with no move (`app/missing-record-forms.test.tsx`);
  - a list screen reloads when `status` changes (`app/list-screens.test.tsx`), and a create screen
    is empty on the next visit (`app/create-new-screens.test.tsx`);
  - a read waits for the saves called before it (`services/save-order-reads.test.ts`).
- **Not covered, to characterize first**, with the user staying on the screen:
  - each create form goes to its list screen, with the usual toast;
  - a duplicate, and a delete on each of the four list screens, update the list in view. Today only
    their failures are tested, and what a duplicate stores;
  - "Repeat List" opens shopping mode when the user searched while its write was held;
  - a create held in a shortcut window that stays open then closes the window, and its record is
    offered.
- **Probably true today, but hidden by the late move**: the list read on return already includes the
  held save. Criterion 2 proves it once the move is gone. If it fails, the read must be fixed, not
  the navigation put back.
- **Not covered, and not to be pinned**: the late moves, `status` written on another screen, and the
  reopened window that closes. These are the defects, so criteria 1 to 5 are their first tests. Each
  must be seen failing before the fix, or be named as a guard if it already passes.

## Edge cases
- **The save fails after the user left**: only its error toast is shown, and nothing moves. What was
  typed is lost, because the form is gone, as today.
- **The user leaves and opens the edit screen of another record of the same area**: that record's
  form stays, with what was typed in it.
- **Two actions in one visit**: "Update" and then a delete are pressed. The first to end moves the
  user, which ends the visit. The second only shows its toast, and the list already includes both.
- **A create is held and the user creates the same record again**: both are stored, as today.
- **The window is closed and not opened again**: the form keeps its data and offers the record.
- **The window is closed and the user leaves the form**: nothing moves, and no options error toast
  is shown.
- **A window of another kind is open when the create ends**: it stays open.
- **A backup restore ends first and opens Home**: that ends the visit, so a later save moves no one.
- **A save that never ends**: the list screen keeps loading, as **fix-overlapping-saves** accepted.

## Open questions / assumptions
The developer chose this feature so that a slow save no longer changes the screen after they left.
They stated nothing else, so these are proposals to confirm at the Checkpoint:

1. **Coming back counts as a new visit.** The old action does not move the user, who may already be
   typing a second record. Set aside: move them if they are on the same screen again, which would
   discard that text.
2. **"Repeat List" still restarts the list after the user left.** Only shopping mode does not open,
   and the toast tells them. Set aside: cancel the restart, which a write already started does not
   allow.
3. **The success toast is shown on the other screen.** It is the only sign that the save worked. Set
   aside: say nothing, which leaves the user unsure.
4. **Deletes on the item, market and category list screens are included.** The backlog entry names
   only the forms and the shopping lists, but these have the same defect and the same small fix. Set
   aside: leave them for **fix-second-delete-refresh**, which changes the same lines.
5. **A backup restore still opens Home.** Set aside: stay where the user is, which needs every open
   screen to load again first.
6. **The tutorial reset is left to fix-tutorial-reset-message**, which changes the same function. If
   confirmed, that backlog entry should mention it. Set aside: include it here.

Assumptions:

- Kept as one feature. Shortcut windows could be a second slice, but the forms decide between
  navigating and telling the window in the same lines, so a split would change and test them twice.
  If the developer prefers two, the first is criteria 1 to 4, and the second is criterion 5, each
  with its part of 6.
- No Guild covers what an action does after its screen was left: used judgment, and logged a
  proposal (`guild-proposals/2026-12-29-late-action-does-not-move-user.md`).
