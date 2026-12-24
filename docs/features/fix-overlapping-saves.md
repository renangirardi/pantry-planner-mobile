# Feature Brief: fix-overlapping-saves

## Title
Saves run one at a time, so none erases another

## Context
The Quest Brief promises that checked items stay checked and that the user's data is safe. Today
two saves at almost the same time can erase each other: each one reads a whole collection, changes
one record and writes everything back.

Likely modules: `services/` only (`storage.ts`, the four record services, `backup-service.ts` and
`seed.ts`), with at most one new module there.

## Scope
"Save" means any create, update or delete of a list, item, market or category, the write of a backup
import, and the launch seed. "Turn" means the time in which one save reads and writes the storage.

- **One order.** Saves take turns in the order they were called, whatever the collection. A turn
  covers both the read and the write, and the next starts only when it ends. There is one order for
  all four collections because an import writes several at once.
- **Reads wait for earlier saves.** Reading any collection waits for every save called before it.
  Ordering the writes is not enough: a screen that loads during a save would hold an old list and
  later save it whole, erasing the newer change.
- **Reads wait only for saves**, never for other reads. A save never waits for a read made outside
  a turn, and a read does not wait for saves called after it.
- **A refused save ends its turn.** The next one still runs, and each reports its own result.
- **Only storage work happens in a turn.** Choosing and checking a backup file, choosing a folder
  and sharing happen outside it, or an open file picker would block the whole app.
- An import stays one all-or-nothing write (Data Guild, `client-side-persistence.md`, "Durability
  and backup"). The seed still writes both its keys in one call.

## Out of scope
- **fix-late-save-navigation**: owns a late save that moves the user or closes a window.
- **fix-overlapping-loads**: owns results of an earlier visit or search that arrive late. This
  feature only guarantees that a read includes the saves called before it.
- **fix-false-save-success**: owns saving a record that no longer exists. A check-off that runs
  after a delete still writes nothing and reports success.
- **fix-second-delete-refresh**: owns refreshing a list screen after a delete.
- **durable-storage**: owns transactions and the storage engine (`docs/conformance.md`, 1). The
  order here exists only in memory, while the app runs.
- Saving only the changed fields of a list, joining several waiting saves into one, a time limit
  for a save, and any new message.
- Dismissed hints (`services/tutorial-service.ts`): they are not records and stay outside the order.

## Acceptance criteria
"Held" means that the test delays a storage call until it chooses to end it.

1. **Overlapping saves both survive.** In each of the four collections, with records A and B stored,
   an update of A is held and then a create of C and a delete of B are called. Neither reads or
   writes the storage until the update ends. Afterwards exactly the updated A and C are stored. Two
   updates of A leave the values of the one called last. A save of another collection called during
   the held update also waits, and is then stored.
2. **A check-off survives "Update List".** The list "Week" has Milk (`i1`) and Bread (`i2`), nothing
   checked. The user checks Milk in shopping mode, its write is held, and the user opens the edit
   screen of "Week": it shows the loading indicator and no form. When the write ends, the form
   appears. Renaming the list to "Party" and pressing "Update List" stores the name "Party" and
   `checkedItemsIds` `["i1"]`.
3. **Reads wait for earlier saves, and only for them.** In each collection, a read called during a
   held update stays pending, then returns the updated record. If the update is refused, the read
   returns the record as it was and does not fail because of it. Two held reads can end in either
   order, and a save called while a read is held finishes without waiting for it.
4. **A refused save does not stop the next.** An update of A is held, then an update of B is called.
   The first is refused, by a failed write or an unreadable read: it rejects with its usual error,
   the second resolves, and only B's change is stored.
5. **Import and seed take their turn.**
   - An import called during a held update of an item leaves exactly the backup's records stored.
   - An item created during a held import is stored beside the backup's items.
   - On an empty app, a category created during the held seed is stored beside the 40 starter
     categories, and all 337 starter items are stored.
   - A seed called during a held first creation of an item writes nothing.
6. **Waiting for the user blocks nothing.** While the import's file picker is open, and while the
   export's folder picker or share sheet is open, a save finishes and a read returns.

### Existing tests that change
All are in `app/shop-now-save-order.test.tsx`. They hold a save while a newer one of the same
collection runs, or while the list loads again. Scope, "One order" and "Reads wait for earlier
saves", makes both impossible. Only the order of steps, the count of held saves and test names may
change. The rule of **fix-silent-save-errors** that only the newest save counts still holds, but the
sequence in its criterion 5 (Bread succeeds, then Milk fails) is replaced by the first entry.

- **71-85, both cases** (criterion 4): one save is held at 76, not two; Milk fails, then Bread
  succeeds. Stays: the log, both checks stored, no toast, no notice.
- **89-102** (criterion 1): Milk succeeds, then Bread fails. Stays: the log, only `i1` stored, the
  notice, one toast.
- **146-164, both cases** (criteria 3 and 4): the old save fails while the list is loading; then the
  list opens and Bread is checked. Stays: the log, `["i2"]` stored in the opened list, one toast, no
  notice.
- **167-185** (criteria 3 and 4): one save is held at 172, not two; Milk fails while the list is
  loading again, then Bread is stored and the list opens. Stays: the log, "2 of 2 items", then
  `["i2"]` after unchecking Milk, no toast, no notice.
- **187-204** (criteria 3 and 4): the old save fails while the list is loading; then the list opens
  and the save of Bread is refused. Stays: two logged refusals, two toasts, the notice at the end.

The helper at 64-68 opens a list and waits for its name. These tests need the two steps apart.

Expected to pass unchanged: lines 104-118 and 123-138 of the same file, and all of
`app/edit-reading.test.tsx`, which ends a newer read before an older one (136-145, 170-186). If one
of them fails, the code is wrong, not the test.

## Edge cases
- **A save or read called from inside a turn** would wait for itself, and every later save and read
  would wait too. The record services call their own public reads today (`createItem` calls
  `getItems`), so they are at risk. Work inside a turn uses only reads and writes that do not wait,
  and never calls a public save or read. Every test of criteria 1, 4 and 5 must finish, which
  catches this for each operation.
- **A save that never ends** blocks every later save and read until the app is closed. Screens stay
  loading, waiting saves are lost, and shopping mode shows no notice because nothing was refused.
  Today only that one save would be stuck. See question 1.
- **A slow save** delays the next screen, which shows its usual loading indicator.
- **App closed with saves waiting**: they are lost, as an unfinished save is today.
- **An operation that throws before writing**, such as on an unreadable collection, ends its turn.
- **An update that finds no record** writes nothing and ends its turn.
- **A list deleted while its check-off is waiting**: the saves run as called. The delete is final
  and no save brings the list back.
- **An import refused** by the storage changes nothing, and the next save works on the old data.
- **An old backup with no categories** still leaves the stored categories alone.
- **Tests share the order** within a file: one that leaves a save held blocks the tests after it, so
  each test ends what it holds.

## Open questions / assumptions
Decided by the developer on 2026-12-24, on the split proposal:

- The entry is split. This is the first slice; **fix-late-save-navigation** is the second.
- Reads wait for earlier saves. Set aside: "Update List" saving only the fields it edits, which
  would still let shopping mode undo an edit.
- All four record types, the import and the seed share one order. Set aside: lists only, which
  leaves the same defect in the other three.
- After a refused save the next still runs, and each reports its own result.

For the developer to confirm. The brief is written with the recommended option:

1. **A save that never ends.** Recommended: no time limit, and accept the risk above. A save given
   up on could still reach the storage later and erase a newer one, which is this same defect. Set
   aside: a time limit that reports the save as refused.

Assumptions:

- A read waits for earlier saves of every collection, not only its own. It follows from the single
  order, and costs a short wait at most.
- Edit screens drop their form when the user leaves (**fix-stale-edit-forms**), so no form loaded
  before a save in another screen can be saved after it.
- An export running during an import could mix old and new collections, as today. The two are not
  expected to run together, so this is not covered.
- No Guild covers the order of overlapping saves. The Data Guild asks for a store with transactions,
  which **durable-storage** owns; this order is the protection until then.
