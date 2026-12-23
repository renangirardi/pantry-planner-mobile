# Feature Brief: fix-reseed-overwrite

## Title
The starter data is written only on a first launch, never over the user's data

## Context
Closes the remaining gap in criterion 3 of the Quest Brief: a restored backup must stay restored.
Today every launch that finds no items writes the 40 starter categories and 337 starter items. A
user who deletes every item, or restores a backup with no items, loses their own categories.

Likely modules: `services/seed.ts`, perhaps `services/storage.ts`.

## Scope
**First launch.** The starter data is written only if neither the items key (`@app_items`) nor the
categories key (`@app_categories`) was ever written. A key holding `[]` was written: the user, or an
import, emptied it. Markets and lists do not count, because the starter data never touches them.

| Items key | Categories key | Launch writes |
|---|---|---|
| never written | never written | the starter categories and items |
| never written | written, even `[]` | nothing |
| written, even `[]` | never written | nothing |
| written, even `[]` | written, even `[]` | nothing |
| any, and either one is unreadable | any | nothing, as today |

**All or nothing.** Both keys are written in one `multiSet` call, as import does. If it fails,
neither is stored, the error is logged as today, and the next launch tries again.

**Starter records** stay ordinary records. One that is edited or deleted is never re-created, and
import replaces them. `data/default-data.json` does not change.

**Statements to correct with the fix**
- `README.md:13`: remove "If you have no items, the starter data still replaces your categories at
  the next launch."
- `docs/architecture.md`, "How it behaves" (48-50): import is no longer the only write of several
  keys; the first-launch seed is another.
- `docs/architecture.md`, "Starter data" (61-62): the condition is that neither key was ever
  written, and both are written in one call.
- `docs/architecture.md`, "Backup" (72-74): remove the sentence about the next launch.
- `docs/quest-brief.md` (78-79): remove the criterion 3 gap.

Finished briefs stay as they are, as history.

## Out of scope
- A button or setting that brings the starter data back. See question 2.
- An "already seeded" marker, and repairing a first launch that an older version left half done.
- Blocking the screens while the first seed runs. See question 3.
- A message when the seed fails, and the wording of its logs.
- **fix-deleted-item-refs**: ids left behind by deleted items and categories.
- **durable-storage**: the storage engine, ids and record schemas. It must keep the rule above when
  it moves the data: a user with an empty list is not a new install.

## Acceptance criteria
"Launch" means calling `populateDatabaseWhenEmpty()`. "Unchanged" compares the stored text.

1. **A new install gets the starter data, all or nothing.** With neither key stored, a launch stores
   the categories and items of `data/default-data.json`. The same holds when only a market is
   stored, and the market is unchanged. When the first or the second storage write fails in turn
   (`failWrite` in `testing/backup.ts`), the launch resolves and the two keys are either both
   missing or both complete. If they are missing, the next launch, with writes working, stores both.
2. **Emptying the app is respected.** With the category `{ id: 'c1', name: 'Pet food' }` and one
   item, delete the item with `deleteItem`, then launch: categories are unchanged and items are
   `[]`. A launch also writes nothing when only categories are stored, whether that one or `[]`.
3. **A restored backup with no items stays as restored.** Import a version 1 file with one market,
   one list with no items, the category above and `items: []`, then launch: all four collections are
   unchanged since the import. The same holds with `categories: []`, and for a file with no version
   and `items: []`, imported with the category above stored and with no categories key.
4. **Unreadable data still blocks the seed.** For items and for categories, in each case of
   `UNREADABLE` (`testing/unreadable.ts`) and with the other key never written, a launch resolves,
   writes nothing, and leaves both keys unchanged.

"Writes nothing" is checked on `multiSet` as well as on the stored text. The fake `setItem` writes
through `multiSet`, so this catches both; checking only `setItem` would miss a `multiSet` call.

**Existing tests that change: none.** The two that run the launch seed, `services/seed.test.ts` and
`services/unreadable-launch.test.ts`, never expect starter data over an emptied or half-filled
store. The second checks `setItem`, which the seed will no longer call, but its checks of the stored
text still hold.

**Characterization tests needed first: none.** The existing tests already cover the new install, a
user with items, unreadable data, and the retry after a failed read.

## Edge cases
- **User with items updates the app**: nothing is written, as today.
- **First launch whose read failed**: nothing is written. The next launch seeds, unless the user has
  created a category or an item, or imported a backup, in between. A new market or list does not
  prevent it.
- **First launch interrupted by an older version** (categories stored, items key missing): opening
  that old version again completes it. If the app is updated first, the user keeps the 40 categories
  and gets no items. See question 1.
- **Import on a new phone**: normally the starter data is already there and the import replaces it.
  An old backup keeps the starter categories, and with no items it leaves the item list empty. If
  the seed had failed before, any import writes the items key, so nothing is seeded later.
- **No items and no categories**: read in the code, nothing breaks.
  - Item and category lists show "No items found." and "No categories found."
  - The item picker of the list form shows "No items available in your pantry."
  - The category picker of the item form shows "No options available." and can create a category. An
    item cannot be saved without one: "Please select a category."

## Open questions / assumptions
For the developer to decide. The brief is written with the recommended option of each.

1. **What a first launch is.** Recommended: neither key was ever written. The options differ only in
   these cases; all of them respect an item list that holds `[]`, except a marker alone:

   | Rule | Categories stored, items key missing | Only a market stored |
   |---|---|---|
   | Items key never written | overwrites the categories | seeds |
   | **Neither key ever written** | writes nothing | seeds |
   | None of the four ever written | writes nothing | never seeds |
   | "Already seeded" marker alone | overwrites the categories | seeds |

   - *Items key, writing only the missing key*, never overwrites and completes an interrupted first
     launch. But if the user created their own category after a failed first launch, they get 337
     items whose categories do not exist, shown under "Other Items" in shopping mode.
   - *None of the four* protects nothing more, and denies the starter data to a user who only
     created a market.
   - *A marker* is missing for every current user after the update, so it needs the key check too.
     No case needs it.

   The cost of the recommendation is the interrupted launch above: that user has no starter items.
   It needs an interruption between two consecutive writes, and an update before the next launch.
2. **Starter data cannot be brought back after deleting everything.** Recommended: accept. The ways
   back are clearing the app's data, which erases everything, or importing a backup that has it. No
   backlog idea is proposed: nobody has asked for it.
3. **The user could save something while the first seed runs.** The seed does not block the screens,
   so a category or an import saved between its reads and its write would be replaced. That gap is
   two reads long, while saving needs opening a form and typing, or choosing a file. It exists only
   while neither key is written. Recommended: accept it and record it here only. The alternative,
   holding the screens until the seed ends, delays every launch to prevent it.

Assumption: one `multiSet` call is all or nothing on Android, as **fix-backup-categories** found in
the library's code. iOS was not checked.

Size: four criteria and no new module or screen, so it is one feature.
