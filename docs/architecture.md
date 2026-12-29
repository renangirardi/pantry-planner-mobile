# Architecture

> Describes the code as it was at adoption, 2026-12-22, by Loremaster.
> Index of modules: `docs/codemap.md`. Gaps against the Guilds and their
> decisions: `docs/conformance.md`. Tools and commands: `guilds/stack/`.
> "Reason not recorded": neither the README nor the Brief gives one.

## Overview
A single Android app with no server. Screens in `app/` read and write
records through `services/`, which keep them in AsyncStorage on the device.
No code makes a network call or reads an environment variable.

## Stack
| Choice | Reason |
|---|---|
| React Native 0.88, Expo SDK 58, React 19 | not recorded |
| TypeScript 6.0, `strict` on | not recorded |
| Expo Router with a drawer | not recorded |
| NativeWind 4 (Tailwind CSS 3) | not recorded |
| AsyncStorage 2.2 | offline use (README); why this engine: not recorded |
| `react-native-toast-message` | not recorded |
| EAS Build | not recorded |

The lock's `stack` is `custom`. The developer keeps the current stack
(Quest Brief, "Constraints"), so its profile describes what is installed.

Installed but imported nowhere in `app/`, `components/`, `services/` or
`utils/`: `expo-constants` and `expo-linking`, which `expo-router` requires
as peer dependencies. `expo-splash-screen` is used through its plugin in
`app.json`, which draws the splash screen.

## Persistence
A database engine is not used. All records are in AsyncStorage, a plain
key-value store, as one JSON array per key (`services/storage.ts`):

| Key | Content |
|---|---|
| `@app_items` | `Item[]` |
| `@app_markets` | `Market[]`, each with its `aisles` inside |
| `@app_categories` | `Category[]` |
| `@app_lists` | `ShoppingList[]` |

`services/tutorial-service.ts` keeps one more key per dismissed message.

How it behaves:
- **Every write rewrites a whole collection**: the service reads the
  array, changes one record and saves the array again.
- **An update of a record that is not stored is an error** (`MissingRecordError`
  in `services/storage.ts`): it writes nothing, so a delete is final. The caller
  says that the record no longer exists (`components/SaveError/`).
- **Only backup import and the first-launch seed write several keys at once**
  (one transaction on Android). No other write covers two keys.
- **Saves run one at a time** (`services/save-order.ts`), in the order they were
  called: every create, update and delete of the four collections, the import's
  write and the seed. A read of records, export included, waits for the saves
  called before it. The order is in memory only, is not a transaction and has no
  time limit: a save that never ends blocks every later save and read until the
  app is closed. Work inside a turn must not call a waiting read or another save.
- **No schema version** is stored with the data; only the backup file has one.
- **A failed read is an error** (`readStorageData`, which
  `getStorageData` uses): a rejected read, or
  stored text that is not a JSON array. Only a key never written, or `[]`,
  is empty. So create, update, delete, the launch seed and export write
  nothing over data they could not read. Import reads nothing stored.
- **Nothing checks a record's shape** on read or on write: a read only
  checks that the value is an array. Import does check each record
  (`utils/backup-validation.ts`).

### Starter data
At launch, `services/seed.ts` writes `data/default-data.json` only if neither
the items key nor the categories key was ever written (a key holding `[]` was
written) and both could be read: 40 categories and 337 items, both keys in one
`multiSet` call. Written in bulk to avoid UI freezes and duplicated ids
(README). Its ids are the same on every device.

### Backup
The user exports and imports a JSON file (`services/backup-service.ts`) with
the four collections and `schemaVersion: 1`. Import replaces the stored
collections; it does not merge. It writes them in one `multiSet` call, all or
nothing on Android, and does not read what is stored, so it also replaces
damaged data. A file with no version is an old backup: the stored categories are
left as they are. A version above 1 is refused.

The Google backup is off (`allowBackup: false` in `app.json`). On some phones Android
can still copy the records straight to a new phone. Decided by the developer, 2026-12-27.

## Data model
Types are in `interfaces/`. Links are ids with no integrity check:

- `Item.categoryId` → `Category`
- `Item.locations[]` → a `Market` and one of its aisles. `aisleId` may
  be `''`, meaning "aisle not chosen". An item may have several locations
  in one market; in shopping mode the first whose aisle still exists
  decides its place
- `ShoppingList.marketId` → `Market`, optional
- `ShoppingList.itemsIds`, `checkedItemsIds` and the keys of
  `itemQuantities` → `Item`

An id in `itemsIds` counts only if its item exists, and a check counts only if
its id does. Without a successful read of the pantry, no feature may treat an id
as deleted or remove it. Removing an item from a list removes its check, and an
added item starts unchecked, but stored lists may still hold other checks. Never
use the length of `itemsIds` or `checkedItemsIds` as a count: use
`listProgress` in `utils/list-checks.ts`, with the pantry.

Where ids come from:

| Record | Id |
|---|---|
| Items, lists | UUID, created in the UI (`ItemForm`, `ShoppingListForm`, `ShoppingListList`) |
| Markets, categories | UUID, created in the service |
| Aisles | `Date.now()` text, created in `MarketForm` |
| Starter data | 85 UUIDs; the other 292 are short codes such as `cat-01` |

`ShoppingList.createdAt` is the only timestamp, set by the UI. No record
has `updatedAt`. Quantities are free text. `Category.number` is unused.

Deleting a record leaves the ids that point to it:
- item: its lists keep the id, its check and its quantity in storage, and every
  screen ignores them;
- market: its lists fall back to grouping by category;
- category: its items show under "Other Items" in that grouping.

## Modules
- **`interfaces/`** — record types only.
- **`services/`** — the only code that touches device storage or files.
  Results come back sorted, so every screen shows the same order (README).
- **`utils/`** — six unrelated helpers: `shopping-helpers.ts` (the aisle
  grouping), `list-checks.ts` (items and checks of a list),
  `backup-validation.ts` (backup file check) and
  `market-form-validation.ts` (market form check), all pure logic,
  `area-themes.ts` (colors per area) and `toastConfig.tsx` (toast layout,
  which is UI).
- **`components/`** — reusable UI, one folder per component. Split so files
  keep one responsibility and re-render less (README).
- **`app/`** — screens, one folder per area.

Imports go one way: `app/` → `components/` → `services/` and `utils/` →
`interfaces/`. `npm run lint:deps` checks only part of this: no circular or
unresolved import, nothing in `components/` importing `app/`, and nothing in
`services/`, `utils/` or `interfaces/` importing UI code. It does not stop
`utils/` or `interfaces/` importing `services/`. Known exceptions are in its
baseline.

### Forms inside forms
`ShoppingListForm` can open `MarketForm` and `ItemForm`; `ItemForm` can
open `MarketForm` and `CategoryForm`. They open in
`ContextualShortcutModal`, which has its own `Toast`, because a native
modal would hide the app's one (README). A nested form calls `onSuccess`
instead of navigating, and says whether its window is still the same opening.

### Screens refresh by reading again
There is no shared state library. List screens, shopping mode and edit screens
read again from `services/` when they gain focus. Reason not recorded.
List screens do it through `components/ListLoader/`, shopping mode through
`components/ShopModeData/`, and the pickers of the item and list forms through
`components/PickerOptions/`. Edit screens do it through
`components/RecordLoader/`, which also removes the form on blur, so unsaved
edits are discarded. After saving, a form navigates with a `status` parameter.
List screens, shopping mode and edit screens ignore a read from an earlier load
that ends late, so an old copy is never shown or saved. Pickers differ, since a
form saves only the ids the user picks: in each picker, an earlier load still
fills the options until a newer load has succeeded there. Only the latest load of
a form shows the error toast.

An action of a form or a list screen belongs to the visit in which its button was
pressed (`components/Visit/`). A visit ends when its screen stops being the one in
view; coming back starts a new one. An action that ends later saves and shows its
toast, but does not navigate or change an address, and a shortcut window opened
since stays open. Nothing goes stale: a list screen reads again on each focus.

### Logic that lives in the UI
Business rules are partly in screens and components, not in pure files:
- `app/shopping-list/shop-now/[id]/index.tsx` — checking, adding, finishing
- `components/ShoppingListForm/` — list creation, default name, quantities
- `components/ShoppingListList/` — duplicate and restart
- `components/MarketForm/`, `components/ItemForm/` — ids, validation

### Area colors exist three times
`utils/area-themes.ts`, `components/Button/` and `components/MiniButton/`
each define `AREA_THEMES`. The README describes one central constant. The
copies already differ: the default area is slate in one, blue in `Button`.

## Extensibility risks
No technology is chosen here. Each item names the backlog entry that will
test it.

### shared-lists
Needs a server and user identity. It must work offline and sync later, and
ask for login only from people who share. What it will strain:

1. **Whole-collection writes.** Sync needs to know which record changed.
   Today the smallest unit saved is every list at once.
2. **Whole-list updates.** `updateShoppingList` replaces the entire list,
   so two people checking different items would overwrite each other.
3. **No `updatedAt`, no change history.** Nothing says which version of a
   record is newer.
4. **Deletes leave no trace.** A deleted record just disappears, so another
   device could bring it back.
5. **Ids that are not unique across people.** Aisle ids come from the
   clock, and starter ids repeat on every device: `cat-01` renamed by one
   person is still `cat-01` for another.
6. **A list holds only ids.** Names, categories and aisles live in the
   owner's other collections, so a guest needs those too or sees nothing.
   Which ones guests see is an open question in the Brief.
7. **No owner.** No record says who it belongs to.
8. **No schema version.** Stored data can't be upgraded safely, and two
   app versions sharing a list can't tell their formats apart.
9. **Direct service calls.** Screens call `services/` directly and reload only on
   focus, so a change arriving from sync would not appear on the screen in view.
   The good side: storage is behind `services/`, so the engine can change
   without rewriting the screens, except for the backup, which reads the
   keys itself.

Items 1, 3, 5 and 8 are cheaper to solve before sharing than during it.

### Other entries
- **localization** — texts are written inside components, and the "Aisle"
  and "Other Items" titles inside `groupItemsForShopping`. Default list
  names use a fixed `en-US` date. Starter data exists in one language.
- **pantry-stock**, **expiry-dates** — new fields on `Item` have no
  upgrade path for data already stored. Quantities are free text, so they
  can't be added or subtracted.
- **play-store-release** — after release, stored data belongs to other
  people, and a storage change without an upgrade path would lose it.
