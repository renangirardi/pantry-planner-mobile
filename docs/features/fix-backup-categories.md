# Feature Brief: fix-backup-categories

## Title

A backup carries all the user's data, and importing it replaces all or nothing

## Context

Criterion 3 of the Quest Brief: a backup restored on another device recovers all data, including
categories. Today the file leaves them out, so restored items can point to categories that do not
exist. This feature also closes row 4 of `docs/conformance.md` (file version, all-or-nothing import)
and gives damaged categories the way out that **fix-storage-read-failure** left open.

Likely modules: `services/backup-service.ts`, `utils/backup-validation.ts`, `app/settings/`.

## Scope

**The file.** An export holds `schemaVersion`, `markets`, `items`, `shoppingLists`, `categories` and
`exportDate`. `schemaVersion` is the number `1`. A collection never stored is exported as `[]`.

**Which files are accepted**

| `schemaVersion` in the file | Treated as | Result |
|---|---|---|
| absent | old backup | its three collections are imported |
| `1` | current backup | needs all four collections, and all four are imported |
| a whole number above `1` | newer backup | refused, with its own message |
| anything else, including `null`, `0`, `1.5` and `"1"` | invalid | refused as an invalid file |

- The version is checked before the records, so a newer file with another shape gets the right
  message.
- A category needs what every record needs: an `id` that is non-empty text and a `name` that is
  text. `number` is optional and not checked: nothing uses it, and neither the form nor the starter
  data writes it. Unknown fields are kept. The rules for the other records do not change.

**Import**

- It applies fully or changes nothing. If saving fails, storage is full or the app is killed midway,
  the device has either all the old data or all the new data, never a mix.
- It still works whatever is stored, readable or not, and never requires the old data to be valid.
- A current backup replaces all four collections, including damaged ones.
- An old backup replaces markets, items and lists. The stored categories stay exactly as they are.

**Export** refuses, with its existing error toast and no file, when any of the four collections is
unreadable, as defined in **fix-storage-read-failure**. Categories are new in this rule.

**Settings texts**

- Data Management: "Create a backup of your markets, items, categories, and shopping lists to avoid
  losing your data if you change phones or reinstall the app."
- Import dialog, between the current warning and "Do you wish to continue?": "Older backups have no
  categories. If you import one, your current categories are kept."
- Newer backup, error toast: "Update the app to import this backup." / "It was made by a newer
  version."

**Documents that become false**: `README.md` ("Categories are not in the backup yet"),
`docs/architecture.md` ("No transaction", "No schema version" and "Backup"), row 4 and note 4 of
`docs/conformance.md`, and the known gap for criterion 3 in `docs/quest-brief.md`.

**Data contract for later features**: every later version of the app still imports files with no
version and files with version 1. A change that this version would import wrongly or incompletely,
such as a new collection, raises the number. This binds **durable-storage**, **pantry-stock** and
**shared-lists**.

## Out of scope

- **fix-reseed-overwrite**: launch replaces categories when the item list is empty. See question 1.
- **fix-backup-messages**: this feature adds only the newer-backup message. That entry still owns
  the other import errors, including a failed save reported as an invalid file, and "Downloads".
- **fix-import-error-log**: the parser's error is still logged. Errors added here quote no user
  data.
- **fix-cancel-backup-error**: cancelling the folder choice is not touched.
- **durable-storage**: a version for the stored data, and checking records when they are read.
- Merging a backup with the current data, choosing what to import, or undoing an import.
- Repairing items that point to a category that does not exist. Deleting a category still leaves its
  items pointing to it, as today.

## Acceptance criteria

Examples use the category `{ id: 'c1', name: 'Pet food' }` and an item with `categoryId: 'c1'`.
"Unreadable cases" are the three in `testing/unreadable.ts`.

1. **An export is complete, or there is none.** Each of the three export paths writes one file with
   `schemaVersion: 1`, the four collections as stored and `exportDate`, and no other field. With no
   categories stored, `categories` is `[]`. With categories unreadable, in each unreadable case,
   both export functions reject and create no file.
2. **A round trip gives back the same data.** A file exported with records in all four collections
   is imported on an empty device, and on one with other records in all four. In both, the four
   stored collections equal the exported ones, with nothing left from before. A category's `number`
   and unknown fields survive.
3. **Old backups still import.** A file with no `schemaVersion` replaces markets, items and lists.
   The stored text of the categories is the same before and after: with categories stored, with none
   stored, and with damaged text (`{}`).
4. **A refused file changes nothing, and Settings says why.** Refused: a version `null`, `0`, `1.5`,
   `"1"` or `2`; a version 1 file with `categories` missing or not an array; a category that is
   `null`, or has an empty `id` or no `name`. In each case all four stored texts are unchanged. In
   Settings, version `2` shows "Update the app to import this backup.", even if the rest of the
   file has an unknown shape. The others show "The selected file is invalid."
5. **Import is all or nothing.** With other data in all four collections, a version 1 import runs
   with the first storage write rejected, then again with the second, the third and the fourth.
   Each run ends in one of two ways: it rejects and all four stored texts are unchanged, or it
   returns true and all four hold the backup. With the first write rejected, it rejects. The same
   holds for an old backup and its three collections.
6. **A backup recovers damaged categories.** With all four collections stored as `{}` or `[{"id":`,
   importing a version 1 file returns true. The category list then shows "Pet food", and the item
   form offers it. The import also works while reads of categories are rejected. The import dialog
   shows the sentence about older backups.

For criterion 5, reject `multiSet` in the AsyncStorage mock: the mock's `setItem` goes through it,
so the test catches both ways of writing. The mock cannot prove what happens when the app is killed;
that rests on the fact below, for Warden to check.

### Existing assertions this feature changes

Only one test, which runs once per export path:

- `services/backup-export.test.ts`, "writes the three collections as stored" (line 46). It requires
  the file to hold exactly three collections and `exportDate`. It now also expects
  `schemaVersion: 1` and `categories`. The match stays exact, and its name may say "four". No design
  avoids this, because the file must gain a version.

No other existing test may be edited. Those that import files without categories stay valid as old
backups, and `importDataFromFile` still resolves to `true` or `false`.

### Current behavior to pin before the change

Two behaviors have no test that shows them, and must pass before and after:

- Importing a file without categories leaves the stored categories as they were.
- An item whose `categoryId` does not exist: in shopping mode without a market it is under "Other
  Items", with the other categories readable. Its edit form shows "Select a category...", and saving
  without choosing one keeps the stored `categoryId`.

## Edge cases

- **Old backup on a new phone**: starter categories have the same ids on every device, so items in
  them are fine. Items in custom categories behave as pinned above: nothing crashes or is lost, and
  the user chooses a category again. Importing a current backup later also repairs them.
- **A file with no version that has `categories`**: the app never made one. It is an old backup, and
  the field is ignored, as today.
- A version 1 backup with `categories: []` is valid and leaves the device with no categories.
- An item in a version 1 file may point to a category that is not in it, because the user may have
  deleted that category. The file is accepted.
- Cancelling the file choice returns false and changes nothing, as today.
- **Screens after an import**: Settings goes to Home. Lists, edit screens, pickers and shopping mode
  read again on each focus, so they show the new data with no extra work.

## Open questions / assumptions

For the developer to decide. The brief is written with the recommended option of each.

1. **A backup with no items loses its categories at the next launch.** The starter data then
   replaces them (**fix-reseed-overwrite**). The bug exists today, but it now also reaches restored
   categories, so criterion 3 of the Quest Brief is not met for a user with no items. Recommended:
   forge that entry next, because it needs its own decision about what a first launch is. The
   alternative is to include it here, which also changes the launch rules.
2. **Damaged categories are repaired only by a version 1 backup made before the damage.** An old
   backup leaves them damaged, and export refuses, so a user with neither has no way out.
   Recommended: accept it, keep one simple rule for old backups, and export a new backup right
   after updating.
   The alternative is that an old backup also replaces damaged categories with the starter ones.
   That gives a way out, but writes data that is not in the file.
3. **Export refuses when only categories are damaged.** Today it works. Recommended: refuse, as
   already decided for the other three. The alternative is to export without categories, which saves
   the healthy data but produces an incomplete backup.
4. **The old-backup note is in the dialog, before the file is chosen.** Every user sees it.
   The alternative is a message after an old import, which needs the import to report the kind of
   file and changes existing tests that expect `true`.

Facts, found by reading the code and not by running it:

- **The previous app version can import a new file.** It ignores unknown fields, so it restores
  markets, items and lists, and leaves categories out. This is not a requirement.
- **All-or-nothing is possible with the installed AsyncStorage (2.2.0) on Android.** `multiSet` puts
  all its pairs in one SQLite transaction (`AsyncStorageModule.java:168-227`) and rolls back on an
  error. SQLite discards an unfinished transaction if the app is killed. Separate calls have no such
  guarantee. The project does not turn on the library's other Android engine. iOS was not checked:
  the Quest Brief lists it as "maybe later".

Size: six criteria, no new screen and no new module. Kept as one feature: the version and the
all-or-nothing import change the same function and the same file format as the categories.
