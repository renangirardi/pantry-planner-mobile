# Feature Brief: fix-storage-read-failure

## Title

A failed storage read never erases the user's data

## Context

The Quest Brief promises that the user's data is safe and that checked items stay checked. Today a
failed read looks like an empty collection, so the next save, delete or app launch can replace
everything the user has stored.

Likely modules: `services/storage.ts`, `services/seed.ts`, `services/backup-service.ts`, the four
list screens, `components/ItemForm/`, `components/ShoppingListForm/` and
`app/shopping-list/shop-now/[id]/`. The four record services, `components/RecordLoader/` and
`app/settings/` may not need to change.

Why it happens, from reading the code:

- `getStorageData` logs a failed read and returns `[]`. Create, update and delete then change that
  empty copy. A create leaves only the new record; a delete leaves nothing.
- The launch seed takes that empty copy of the items for a new install and writes starter data.
- Most screens already catch errors, but list screens then say "No ... found.", the pickers do not
  catch at all, and shopping mode keeps an older list that can still be saved.

## Scope

**Unreadable** means that, for one of the four collections (lists, markets, items, categories):

- the storage read is rejected; or
- the stored text is not valid JSON; or
- the stored text is valid JSON but not an array, including `null`.

A key that was never written, or holds `[]`, is an empty collection, not an unreadable one.

- **Reading**: an unreadable collection is reported to the caller as an error, never as empty.
- **Writing**: create, update and delete write nothing when their collection is unreadable. The
  stored text, damaged or not, stays exactly as it was.
- **Launch**: starter data is written only if both items and categories could be read.
- **List screens** show, in place of the list, "Could not load your shopping lists." (or "markets",
  "items", "categories") and "Your saved data was not changed. Please try again later." They show
  neither "No ... found." nor records from an earlier visit. The next focus reads again.
- **Edit screens** show their existing error toast and go back, instead of "not found".
- **Item and list forms**: if a picker's data is unreadable, an error toast says "Could not load
  some options." The other picker still works, and what the user typed or had selected is kept.
- **Shopping mode** depends on what could not be read:
  - The list or the items: the existing "Failed to load shopping list." toast, and "Could not load
    this shopping list." in place of the content. Nothing can be checked, added or finished, and no
    earlier copy of the list is kept.
  - Only markets or categories: the list opens and can be used, with an error toast "Items may be
    out of order." Items that cannot be grouped go under "Other Items", as today.
- **Export** fails with its existing error toast when markets, items or lists are unreadable. It
  never creates a file with a collection missing or damaged.
- **Import** does not depend on reading the stored data. It is the only action that replaces an
  unreadable collection, because the user chooses and confirms it.

Data contract for later features: a read either returns the stored array or fails. Every new code
that writes a collection, including **durable-storage**, must stop when the read fails.

Must not change:

- First launch, with nothing stored, still writes the starter categories and items.
- A failed save or delete keeps its current error toast, and the form keeps what was typed.
- A list that really does not exist still shows "List not found." in shopping mode and goes back.
- The format of the backup file and the checks made on import.
- Home and the tutorial messages: they do not read these collections.

## Out of scope

- Repairing, exporting, deleting or showing damaged text, and automatic retries.
- Single malformed records inside a valid array: **durable-storage** owns them, with its schemas.
  A record that breaks sorting already makes the read fail, so nothing is written over it.
- **fix-reseed-overwrite**: owns the launch when everything was read correctly and the item list is
  empty on purpose. This feature owns only the launch when a collection is unreadable.
- **fix-silent-save-errors**: owns the message when a save in shopping mode fails. A save refused by
  this feature is one more case for it.
- **fix-false-save-success**: owns updating a record that no longer exists. After this feature it no
  longer includes failed reads, which now show the error toast.
- **fix-category-delete-return**: owns where `router.back()` lands (Home, not the list screen). Edit
  screens reach it more often now, because a failed read used to stay on "not found".
- **fix-overlapping-saves**: unchanged. Two saves that both read correctly can still conflict.
- **fix-backup-categories**: owns adding categories to the backup. Until then, import cannot
  replace damaged categories.
- **fix-backup-messages**: owns the wording of import and export errors.

**fix-failed-shop-reload** is covered here in full. Today a rejected read leaves shopping mode with
"List not found."; once reads fail with an error, the older list would stay and be easier to save.

## Acceptance criteria

"Each collection" means lists, markets, items and categories. "Each unreadable case" means a
rejected `getItem`, the text `[{"id":` and the text `{}`. "Unchanged" compares the raw stored text.

1. **No write follows a failed read.** For each collection and each unreadable case, create, update
   and delete reject, and `setItem` is not called. When a collection with two records is read
   successfully again after one rejected read, both are there, and a create then stores three.
   With a missing key or `[]`, reading gives an empty list and a create stores one record.
2. **Launch never overwrites unreadable data.** With items unreadable, in each unreadable case, the
   launch seed writes nothing. The same holds with no items stored and categories unreadable. With
   neither key stored, it writes the starter categories and items.
3. **Screens do not call a failed read empty or missing.** On each list screen, in each unreadable
   case, the "Could not load your ..." text appears, without "No ... found." and without records
   shown on an earlier visit; returning after the read works shows the records. On each edit
   screen, a rejected `getItem` shows the existing error toast and goes back, not "not found".
4. **Forms survive a failed read.** On the create-new item and list screens, with one picker's
   collection unreadable, the "Could not load some options." toast appears and the other picker
   still offers its records. On each create-new screen, if the read made by saving is rejected, the
   existing error toast appears, the typed name is kept, and the stored text is unchanged.
5. **Shopping mode never saves a list it could not load.** A list with i1 checked was open, and the
   user left. On returning, the list read (or the items read) is rejected: "Could not load this
   shopping list." appears, with no item, "Add Items" or finish control, and the stored list is
   unchanged. Returning after the read works shows i1 checked. With only markets or only
   categories unreadable, the toast appears, and checking i2 stores `["i1","i2"]`.
6. **Backups are complete, and import still recovers.** With markets, items or lists unreadable, in
   each unreadable case, both export functions reject and create no file. With all three damaged
   (`{}` or `[{"id":`), importing a valid backup stores its three collections, and the list screens
   show them.

No existing assertion changes. The tests that store `{}` to force a failure
(`app/edit-reading.test.tsx`, `app/edit-screens.test.tsx`) stay valid: `{}` remains an error.
The comment on `fail` in `testing/edit-screens.tsx` (a rejected read "would be swallowed") becomes
false and should be updated.

### Current behavior to pin before the change

These have no tests, or only partial ones, and must pass before and after:

- Each record service: create, update, delete and get by id; sorting by name; search ignoring case;
  a market's aisles sorted by number; a missing key read as an empty list.
- `services/storage.ts`: a rejected `setItem` is reported as an error.
- `services/seed.ts`: seeds when nothing is stored, and writes nothing when there are items.
- Both export functions: the file holds the three collections as stored; choosing no folder
  returns false.
- List screens: the records, the "No ... found." text when empty, and search results.
- Item and list forms: both pickers offer the stored records; a create shows its success toast.
- Shopping mode: grouping, storing a check, and "List not found." for an unknown id.
- Settings: the success and error toasts of export and import.

## Edge cases

- `null`, `"text"`, `0` and an empty string are unreadable. The app never writes them.
- A rejected read for one collection does not affect saving another.
- "Duplicate" and "Repeat" on the list screen are a create and an update, so criterion 1 covers
  them. Their error toasts already exist.
- The read fails between opening a form and saving it: the save is refused and the form stays open.
- A picker read that fails after the user left the form shows no toast.
- Reloading pickers after creating a market or category in a shortcut window fails: the options
  loaded before stay available.
- With categories unreadable, a new item cannot be saved, because a category is required. Editing
  an existing item keeps its category.
- First launch with a rejected read: no starter data on that launch. The next launch tries again,
  unless the user has added items meanwhile.
- A check tapped in shopping mode while the read fails stays on screen but is not stored, with no
  message, as when a write fails today (**fix-silent-save-errors**).
- Import fails halfway: the collections already written stay replaced, as today.

## Open questions / assumptions

Confirmed by the developer at the Checkpoint of 2026-12-23:

1. **Damaged data is kept, and the only way out in the app is importing a backup.** Import replaces
   all three collections in the file, so newer healthy ones are lost too. Set aside: a "discard
   damaged data" button, a new feature that destroys data.
2. **Damaged categories have no way out in the app** until **fix-backup-categories** is done. Lists
   and shopping still work. Recommendation: forge that entry next.
3. **Export refuses everything if one collection is unreadable.** Set aside: exporting the healthy
   ones, since a later import of that file would erase the missing one.
4. **Shopping mode opens without markets or categories, but not without items.** Set aside: refusing
   in every case, which is simpler but could block shopping for good over damaged categories.
5. **The message is the same for a passing failure and for damaged data**, and does not suggest a
   restore, which would replace good data after a passing failure. Set aside: a second message.
6. **fix-failed-shop-reload is absorbed** and its backlog entry can be closed with this feature.

Assumptions:

- No failure at launch is shown on Home. The user learns of it on the first screen that reads.
- The feature stays whole. The storage part could ship alone, but shopping mode would then risk
  check-offs, and list screens would tell the user that their data is gone.
