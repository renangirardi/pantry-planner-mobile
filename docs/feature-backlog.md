# Feature backlog

Candidate features for this Quest: one to two sentences each, tagged with a status, not full
specifications. Written by Herald in Vision Mode during `/quest-adopt`; Herald in Feature Brief
Mode adds any feature that `/quest-forge <feature>` forges and was not listed. Full rule:
Product/Ideation Guild, "Feature backlog format".

- **Status values**: `planned` (not yet forged) | `in-progress`
  (a `/quest-forge` invocation is under way) | `done`
  (implemented, tested, and reviewed).
- **`(pre-existing)`**: the capability was in the code at adoption. It has no
  Feature Brief and no tests from this Quest.

## Entries

### Fixes: data loss

Found by reading the code, not reproduced, unless the entry says so.

- **fix-backup-categories** — `done`. Export and import leave out categories, so custom ones
  are lost when moving to another device (`services/backup-service.ts`).
- **fix-reseed-overwrite** — `done`. When the item list is empty at launch, the starter data
  overwrites the user's own categories (`services/seed.ts`).
- **fix-lost-check-offs** — `done`, with **fix-silent-save-errors**. Using the Add window of
  shopping mode saved an outdated list and dropped check-offs (`shop-now/[id]/index.tsx`).
- **fix-storage-read-failure** — `done`. A failed read looks like an empty list, so the next
  save replaces all records with only the new one (`services/storage.ts`).
- **fix-stale-edit-forms** — `done`. Reopening an edit screen shows old data, and saving it
  overwrites newer changes such as check-offs (reproduced for lists, `app/*/[id]/index.tsx`).
- **fix-silent-save-errors** — `done`. In shopping mode a failed save shows no message, so
  checks and added items can be lost unnoticed (`app/shopping-list/shop-now/[id]/index.tsx`).
- **fix-dropped-rows** — `done`. Saving silently discarded aisles without a name and locations
  without an aisle (`components/MarketForm/`, `components/ItemForm/`).
- **fix-false-save-success** — `done`. Saving a record that was no longer found wrote nothing but
  still showed "Updated!" (the update functions in `services/`).
- **fix-failed-shop-reload** — `done`, with **fix-storage-read-failure**. If shopping mode failed to
  reload a list, the next check saved the older copy (`shop-now/[id]/index.tsx`).
- **fix-overlapping-saves** — `done`. Two saves at almost the same time can erase each other,
  such as a check-off and "Update List" (reproduced with delayed writes, `services/`).
- **fix-late-save-navigation** — `done`. A save, delete or list restart that ended after the user
  left still moved them, or closed a shortcut window opened since (`components/Visit/`).
- **fix-overlapping-loads** — `done`. In shopping mode, a late load can show another list or
  old checks, which the next check saves, or hide the list, show a toast or navigate after the user
  left (`components/ShopModeData/`; old checks reproduced with a delayed read).
- **fix-overlapping-list-loads** — `done`. A late search or reload could replace a newer result,
  and "Repeat List" saved the old copy (`components/ListLoader/`; reproduced with a delayed read).
- **fix-overlapping-picker-loads** — `done`. In forms, a late first load could drop a record just
  created in a shortcut window (`components/PickerOptions/`; reproduced with a delayed read).

### Fixes: wrong behavior

- **fix-finish-list** — `planned`. "Finish" in shopping mode does not record the list as finished
  when some items are unchecked (`app/shopping-list/shop-now/[id]/index.tsx`).
- **fix-duplicate-checks** — `planned`. Duplicating a list also copies its checked items, so the
  copy does not start fresh (`components/ShoppingListList/index.tsx`).
- **fix-brand-search** — `planned`. Pantry search offers to search by brand but only matches the
  item name (`services/item-service.ts`).
- **fix-aisle-order** — `done`. Aisle numbers accept any text, but values such as "A1" counted as
  zero in shopping mode, so those aisles were not ordered (`utils/shopping-helpers.ts`).
- **fix-blank-aisle-title** — `planned`. In shopping mode an aisle with no number shows
  "Aisle  - Bakery", or "Aisle null - Bakery" after some imports (`utils/shopping-helpers.ts`).
- **fix-removed-item-checks** — `in-progress`. Removing a checked item from a list keeps its check,
  so progress and finished status are wrong (`shop-now/[id]/index.tsx`, `ShoppingListForm`).
- **fix-deleted-item-refs** — `planned`. An item deleted from the pantry stays counted in existing
  lists but is not shown, so those lists can never be completed (`services/item-service.ts`).
- **fix-modal-back-button** — `planned`. Android's back button probably does nothing in open
  dialogs: no native modal sets `onRequestClose` (`components/Modal/` and four others).
- **fix-toast-width** — `planned`. The toast width is probably not applied, because Tailwind does
  not scan `utils/` (`utils/toastConfig.tsx`, `tailwind.config.js`).
- **fix-item-name-error** — `planned`. Saving an item with no name shows "handleSubmit" as the
  error title (`components/ItemForm/index.tsx`).
- **fix-list-without-items** — `planned`. In shopping mode, adding or removing an item throws, with
  no message, if an imported list has no `itemsIds` (`app/shopping-list/shop-now/[id]/index.tsx`).
- **fix-second-delete-refresh** — `planned`. A second item, market or category deleted in a row
  stays on screen until a reload (reproduced for items, `components/ItemList/`). Shopping lists
  reload right, but no test deletes or duplicates two in a row.
- **fix-blank-names** — `planned`. Items and markets can be saved with a name made only of spaces
  (`components/ItemForm/`, `components/MarketForm/`).
- **fix-backup-messages** — `planned`. Every import error says the file is invalid, even a full
  disk, so a good backup may be thrown away (`components/ImportBackupModal/index.tsx`). Saving
  always says "Downloads", whatever folder was picked (`app/settings/index.tsx`).
- **fix-toast-colors** — `planned`. List toasts use an unknown area and lose their color; two
  delete errors use the library's default style (`utils/toastConfig.tsx`).
- **fix-category-delete-return** — `planned`. Deleting a category from its edit screen goes to Home,
  not the category list (reproduced, `components/CategoryForm/index.tsx`). A failed read on any
  edit screen does the same (`app/*/[id]/index.tsx`).
- **fix-cancel-backup-error** — `planned`. Cancelling the folder choice when saving a backup shows
  an error, because Android reports it as a failure (`services/backup-service.ts`). Two quick taps
  on an export option may write the same file at once (read in the code, `app/settings/index.tsx`).
- **fix-import-error-log** — `planned`. Importing a broken backup logs the parser's error, which may
  quote user data (`services/backup-service.ts`, `components/ImportBackupModal/index.tsx`).
- **fix-tutorial-reset-message** — `planned`. "Tutorials Reset!" is shown even when the reset failed
  (`services/tutorial-service.ts`). A reset that ends after the user left still opens Home.
- **fix-empty-list-done** — `planned`. Shopping mode says "All done!" for a list with no items
  (`app/shopping-list/shop-now/[id]/index.tsx`). A missing list briefly says "This list is empty".
- **fix-nested-market-option** — `planned`. A market created inside the list form's item window is
  not in the list's market picker if that window closes unsaved (`components/ShoppingListForm/`).
- **fix-picker-loading-text** — `planned`. While their options are being read, form pickers say that
  there are none (`components/PickerOptions/`, `components/SingleSelectModal/`).

### Technical work

- **async-ready-tests** — `done`. Prepare the tests for Testing Library 14, on SDK 54.
- **upgrade-expo-sdk** — `done`. Move to Expo SDK 58 and clear the high audit findings.
- **durable-storage** — `planned`. Store records with transactions, a schema version, UUIDs and
  timestamps, moving the data already on the phone. Do it before **shared-lists**. Android may not
  read back a collection over about 2 MB (not tested; the starter items take 23 KB).
- **tidy-utils** — `planned`. Split `utils/` by responsibility, keep one `AREA_THEMES`, and remove
  unused props and Portuguese comments.
- **accessibility-baseline** — `planned`. Add screen reader labels and states, enough contrast and
  48 px touch targets, and announce loading and "not found" (`components/RecordLoader/`). Do it
  before **play-store-release**.
- **test-gaps** — `planned`. Clear the toast spy between tests (`testing/app-router.tsx`), check the
  whole exception list in `eslint.config.test.js`, let `rejectReads` fail two collections at once
  (`testing/unreadable.ts`), and assert more in `services/unreadable-launch.test.ts` (`multiSet`),
  `services/first-launch.test.ts` (the write failed) and, for a missing list,
  `app/shop-now-overlapping-loads-edges.test.tsx`. Close what `async-ready-tests` left open.
- **design-tokens** — `planned`. Define the colors once instead of repeating them across the UI.

### New features

- **pantry-stock** — `planned`. Record how much of each item is at home, which the README already
  promises but the app does not do.
- **expiry-dates** — `planned`. Record when items at home expire.
- **localization** — `planned`. Offer the whole interface in Portuguese and English. Includes the
  stray "Aisles (Corredores)" label and deciding what to do with the unused files in `data/`.
- **shared-lists** — `planned`. Let invited people see and use the same shopping list, with an
  account only for those who share; needs a server and user identity, which do not exist yet.
- **play-store-release** — `planned`. Prepare the store listing, policies and production build
  for publication. Depends on **shared-lists**, which must be done first.

### Existing capabilities

- **pantry-items** — `done` (pre-existing). Create, edit, delete and search items with brand,
  category, and an aisle for each market.
- **markets** — `done` (pre-existing). Create, edit, delete and search markets with their aisles.
- **categories** — `done` (pre-existing). Create, edit, delete and search item categories.
- **shopping-lists** — `done` (pre-existing). Create, edit, delete, search and duplicate lists,
  with an optional market and free-text quantities.
- **shopping-mode** — `done` (pre-existing). Follow a list grouped by aisle, or by category when
  no market is set, checking items off and adding forgotten ones.
- **continue-or-repeat-list** — `done` (pre-existing). Resume a list in progress, or restart a
  completed one.
- **inline-creation** — `done` (pre-existing). Create a category, market or item without leaving
  the form being filled in.
- **backup-restore** — `done` (pre-existing). Save or share the data as a JSON file, and restore
  it from one.
- **hint-banners** — `done` (pre-existing). Show dismissible hints on the screens, which can be
  brought back from Settings.
- **starter-data** — `done` (pre-existing). Fill an empty app with default categories and items.
