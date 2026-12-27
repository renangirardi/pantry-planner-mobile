# Feature Brief: fix-overlapping-list-loads

## Title
On the list screens, only the latest load counts

## Context
Criterion 2 of the Quest Brief promises that checked items stay checked, and the user's edits
deserve the same. Today an older load of a list screen that ends late can bring back an old copy of
a list, and "Repeat List" then saves it over the newer one.

Likely module: `components/ListLoader/` only. The screens of shopping lists, markets, pantry items
and categories (`app/*/index.tsx`) use it and should not need to change.

Why it happens, from reading the code (not reproduced):

- Each focus, search or reload starts a load, and every load that ends changes the screen.
- Reads wait for earlier saves, not for each other, so **fix-overlapping-saves** did not fix this.
- "Repeat List" saves the whole list as the screen shows it, with the checks removed. An old copy
  on screen therefore replaces a newer name, market, items and quantities.
- `components/ShopModeData/` and `components/RecordLoader/` already ignore earlier loads.

## Scope
A list screen starts a **load** when it gains focus, when its search changes, and when a duplicate,
delete or save asks for a reload (the `status` parameter). A load is **earlier** when a newer one
has started or the user has left the screen.

- **An earlier load changes nothing on screen**, whether it succeeds or fails: the records, the
  "found nothing" text, the loading indicator and the "Could not load" text all stay as the latest
  load left them.
- **Order does not matter**: this holds whether the earlier load ends before or after the latest.
- **All four list screens** behave this way.
- **"Repeat List" and "Duplicate List"** therefore start from the copy the latest load read.

Must not change, for the latest load:

- The loading indicator and its text show until it ends, without the records of an earlier load.
- A failed read shows "Could not load your ..." and no toast.
- The records shown, their order, and what a search matches.

## Out of scope
- **fix-overlapping-loads** (done): owns shopping mode (`components/ShopModeData/`).
- **fix-overlapping-picker-loads**: owns older picker reads in the forms
  (`components/PickerOptions/`).
- **fix-late-save-navigation**: owns a restart, duplicate or delete that ends after the user left
  (`components/ShoppingListList/`).
- **fix-second-delete-refresh**: owns a reload that never starts, because `status` did not change.
- **fix-false-save-success**: owns "List restarted!" for a list that is no longer stored.
- **fix-duplicate-checks**: owns the checks that "Duplicate List" copies.
- How "Repeat List" saves. It still stores the copy on screen: see "Open questions / assumptions".
- Cancelling reads, a time limit, a retry button, any new message, and the search delay.
- A shared module for the three slices, as **fix-overlapping-loads** decided.

## Acceptance criteria
"Held" means that the test delays a storage read until it chooses to end it. A held read answers
with what was stored when it started: `holdReads` in `testing/edit-screens.tsx`, not `holdRead` in
`testing/held-storage.ts`, which answers with what is stored when it ends.

Criteria 1, 3, 4 and 5 hold on each of the four list screens, with "Alpha" and "Bravo" stored.

1. **An older search never replaces a newer one.** The user searches "alp" with its read held, then
   "brav". The second load ends and shows only "Bravo". Then the first load ends: "Bravo" stays and
   "Alpha" does not appear.
2. **"Repeat List" never saves an old copy.** The list "Week" (`l1`) has the market Corner (`m1`)
   and the items Milk (`i1`) and Bread (`i2`), both checked. The steps, in order:
   - the user opens the list screen with its read held, then the edit screen of "Week" (a test may
     open it by its address);
   - the user changes the name to "Month" and the market to Depot (`m2`), and presses "Update List";
   - the list screen loads again and shows "Month"; then the first load ends: "Month" stays and
     "Week" does not appear;
   - the user presses "Repeat List". The stored list has the name "Month", the market `m2`, the
     items `["i1","i2"]` and the checks `[]`.
3. **An earlier visit or reload never brings back old records.** The screen opens with its read
   held. "Alpha" is then stored as "Charlie", and a newer load starts and shows "Charlie". When the
   first load ends, "Charlie" stays and "Alpha" does not appear. The newer load starts in two ways:
   - the user leaves and comes back;
   - `status` changes while the screen stays open.
4. **An earlier load that ends first does not end the wait.** Two loads are held. The first ends, by
   success and, in a second case, by failure. The loading indicator stays, with no records, no
   "found nothing" text and no "Could not load" text. When the second ends, its records are shown.
5. **An earlier load that ends last does not change the result.**
   - The latest load showed its records and the earlier one then fails: the records stay, without
     the "Could not load" text.
   - The latest load failed and the earlier one then succeeds: the "Could not load" text stays and
     no record appears.

**Existing tests that change: none.** No test overlaps two loads of a list screen. If an existing
test fails, the code is wrong, not the test.

### Existing code and its tests
The change is in `useListOnFocus` in `components/ListLoader/index.tsx`. The project was adopted, so
this is what the tests cover today, from reading them:

- **Covered, on the four screens**: the records, the empty text and a search
  (`app/list-screens-content.test.tsx`), a reload when `status` changes
  (`app/list-screens.test.tsx`), and a failed load with recovery on the next focus
  (`app/unreadable-lists.test.tsx`).
- **Covered**: "Repeat List", "Duplicate List" and deletes when the storage cannot be read
  (`app/unreadable-list-actions.test.tsx`).
- **Not covered, to characterize first**:
  - while the only running load is held, the screen shows the loading indicator and its text, and no
    earlier records or "Could not load" text: on the first visit, on a return after a loaded and
    after a failed visit, and after a search change;
  - "Repeat List" that works: it stores the list with no checks and everything else unchanged, shows
    "List restarted!" and opens shopping mode for that list.
- **Not covered, and not to be pinned**:
  - overlapping loads. That behavior is the defect, so criteria 1 to 5 are its first tests, seen
    failing before the fix;
  - the checks in a duplicated list (**fix-duplicate-checks**).

## Edge cases
- **Several quick searches**: only the last one counts, whatever the order in which they end.
- **A search is cleared while its load runs**: the whole list is shown and stays.
- **The user leaves while a load runs**: its result is ignored. Coming back shows the loading
  indicator until the new load ends.
- **An open menu or delete window**: an earlier load that ends does not close it. Today a late
  failure removes the list and the window with it.
- **An earlier load that never ends** has no effect on the latest one.
- **A failure of an earlier load is still logged** with `console.error`, as in shopping mode.

## Open questions / assumptions
Decided by the developer: the split into three slices (2026-12-24, **fix-overlapping-loads**).

Assumptions, for the developer to correct at the Checkpoint:

- **"Repeat List" keeps saving the copy on screen.** From reading the code, no other everyday way
  was found for that copy to be old: every return to the screen reads again, and that read waits for
  the saves already called. What remains is a save called while the screen stays open, such as an
  import still running after the user left Settings, which then moves the app to Home. Set aside:
  "Repeat List" reads the stored list and clears only its checks. That is safer in itself, but it
  changes a second module. **shared-lists** will need it, because another person can then change a
  list that is on screen.
- Earlier results are ignored without telling the user, as in shopping mode.
- The old read is ignored, not cancelled: the storage library offers no way to cancel it.

Seen while reading, not part of this feature and with no backlog entry: a search waits 300 ms before
it is applied, and is then applied to the screen that is open. If the user types and moves to
another list screen within that time, the term probably filters the wrong screen
(`components/Search/`, not reproduced). The developer decides whether it becomes a `planned` fix.
