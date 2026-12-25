# Feature Brief: fix-overlapping-loads

## Title
In shopping mode, only the latest visit's load counts

## Context
Criterion 2 of the Quest Brief promises that checked items stay checked. Today a load from an
earlier visit to shopping mode that ends late can bring back another list or old checks, and the
next check saves them.

Likely module: `components/ShopModeData/` only. `app/shopping-list/shop-now/[id]/index.tsx` uses it
and should not need to change.

Why it happens, from reading the code:

- Each visit starts a load, and every load that ends changes the screen, whichever visit it is from.
- Reads wait for earlier saves, not for each other, so **fix-overlapping-saves** did not fix this.
- A late failure sticks: the newer load succeeds, but "Could not load this shopping list." stays.
- `components/RecordLoader/` already ignores results of earlier visits on the edit screens.

## Scope
A **visit** starts when shopping mode gains focus or its route changes to another list. It ends
when the user leaves, or when the next visit starts. Each visit loads once. A load is **earlier**
when its visit has ended.

- **An earlier load changes nothing on screen**, whether it succeeds, fails, finds no list or is
  partial (markets or categories unreadable). The list, its checks, the "Not saved yet" notice, the
  loading indicator and the "Could not load" text all stay as the current visit left them.
- **An earlier load says nothing and goes nowhere**: no toast and no navigation.
- **Order does not matter**: this holds whether the earlier load ends before or after the current
  one, and when there is no current visit because the user is on another screen.

Must not change, for the load of the current visit:

- The loading indicator shows until it ends, with nothing left from an earlier visit.
- An unreadable list or items: the "Failed to load shopping list." toast and the "Could not load"
  text.
- Only markets or categories unreadable: the list opens, with "Items may be out of order."
- A list that does not exist: "List not found." and the app goes back.

## Out of scope
- **fix-overlapping-list-loads**: owns older searches and reloads on the four list screens
  (`components/ListLoader/`).
- **fix-overlapping-picker-loads**: owns older picker reads in the item and list forms
  (`components/PickerOptions/`).
- **fix-late-save-navigation**: owns a late save, delete or list restart that moves the user.
- Late failures of a save: the toast shown after the user left stays, as **fix-silent-save-errors**
  decided. This feature covers loads only.
- **fix-category-delete-return**: owns where going back lands.
- Cancelling reads, a time limit for a load, a retry button, and any new message.
- A shared module for the three slices. Each one can follow `components/RecordLoader/`.

## Acceptance criteria
List A is "Week" (`l1`) and list B is "Other" (`l2`). Both have Milk (`i1`) and Bread (`i2`),
nothing checked. "Held" means that the test delays a storage read until it chooses to end it. A held
read answers with what was stored when it started.

1. **Another list never replaces the open one.** The user opens A, then B, with A's read held. B's
   load ends, then A's: "Other" stays on screen and "Week" does not appear. Checking Milk stores
   `["i1"]` in B, and A still has `[]`.
2. **Old checks never come back.** The user opens A with its read held, leaves, and opens A again.
   The second load ends and the user checks Milk, which is stored. Then the first load ends: "1 of 2
   items" stays. Checking Bread stores `["i1","i2"]`.
3. **An earlier load that ends first does not end the wait.** The user opens A, then B, with both
   reads held. A's load ends first, by success and, in a second case, by failure. The loading
   indicator stays, with no list, no "Could not load this shopping list." and no toast. When B's
   load ends, "Other" is shown.
4. **An earlier load that ends last does not change the result.**
   - B is open and A's load then fails: "Other" stays, without the "Could not load" text or a toast,
     and Milk can still be checked and stored.
   - B's load failed and A's then succeeds: the "Could not load" text stays, "Week" does not appear,
     and there is still only the toast of B's failure.
5. **Nothing follows the user out of shopping mode.** The user opens a list and leaves for the list
   screen while a read is held. In each case below, no toast is shown and the user stays there:
   - the read of the lists, or of the items, fails;
   - the list does not exist (an unknown id);
   - the read of the markets, or of the categories, fails.

**Existing tests that change: none.** No test overlaps two loads of shopping mode. If an existing
test fails, the code is wrong, not the test.

### Existing code and its tests
The change is in the load function of `components/ShopModeData/index.ts`. The project was adopted,
so this is what the tests cover today, from reading them:

- **Covered**: a single load that succeeds, fails or is partial (`app/unreadable-shop-now.test.tsx`,
  `app/shop-now-screen.test.tsx`), and loads that wait for a save
  (`app/shop-now-save-order.test.tsx`).
- **Not covered, to characterize first**: a list that does not exist makes the app go back. The test
  at `app/shop-now-screen.test.tsx:53` checks only the toast. Also the loading indicator while the
  only load is held.
- **Not covered, and not to be pinned**: overlapping loads. That behavior is the defect, so criteria
  1 to 5 are its first tests, seen failing before the fix.

## Edge cases
- **A refused save, then an earlier load ends**: the unsaved check and the notice stay on screen.
  Today the late load removes both, and the change is lost without a word.
- **Several quick visits**: only the last one counts, whatever the order in which the loads end.
- **An earlier load stopped half way**: a load reads the lists, items, markets and categories one
  after the other. If the user leaves between two of them, the rest may still run and is ignored.
- **The current list does not exist while an earlier load is running**: "List not found." is shown
  once and the app goes back once.
- **An earlier load that never ends** has no effect on the current one.
- **A failure of an earlier load is still logged** with `console.error`, as `services/storage.ts`
  and `components/RecordLoader/` do. Only the user sees nothing.

## Open questions / assumptions
Decided by the developer on 2026-12-24:

- The entry is split in three, and shopping mode is the first slice. The others are
  **fix-overlapping-list-loads** and **fix-overlapping-picker-loads**.

Assumptions, for the developer to correct at the Checkpoint:

- Results of earlier visits are ignored without telling the user. Set aside: a toast when an earlier
  load fails, which would be about a screen the user already left.
- The old read is ignored, not cancelled. The storage library offers no way to cancel a read, and
  reading changes nothing.
- A save that fails after the user left still shows its toast. A lost change matters to the user
  wherever they are; a load that is no longer needed does not.
- **fix-late-save-navigation** stays a separate entry, although it also moves the user after they
  left: it is about saves, in other modules.

Finding 2 of the Warden review of **fix-storage-read-failure** came to this slug. Commit `a65d592`,
which closed that feature, added two cases to the old backlog entry: a late "not found" that
navigates (criterion 5) and pickers that drop a new record (**fix-overlapping-picker-loads**).
