# Codemap

> Index of the codebase, not documentation of it: the code is the source
> of truth. Updated 2026-12-29 by Artificer.
> Short names under "Depends on": a root folder without its slash, or a
> group of `components/` folders, named at the start of its row (`ui`,
> `forms`, `lists`, `shopping`). `ui` covers all twelve `ui` rows.

## Modules
| Path | Responsibility | Depends on |
|---|---|---|
| `interfaces/` | Types of the stored records | — |
| `data/` | Starter data (only `default-data.json` is used) | — |
| `services/` | Device data access, one file per record, saves in order | interfaces, data, utils |
| `utils/` | Helpers: aisles; list, form and backup checks; colors; toasts | interfaces |
| `components/{Button,MiniButton,Input,Search,SelectTrigger}/` | ui: form controls | — |
| `components/{Container,ContentBox,PageTitle,PageDescription}/` | ui: page layout | — |
| `components/{BackButton,CallToAction,ExportButton}/` | ui: action buttons | — |
| `components/{Modal,SingleSelectModal,MultiSelectModal}/` | ui: dialogs | ui |
| `components/ContextualShortcutModal/` | ui: sheet that hosts a nested form | utils |
| `components/MessageBar/` | ui: help message the user can dismiss | services |
| `components/{ActiveShoppingListItem,ShoppingProgressBar}/` | shopping: display | interfaces, ui |
| `components/SaveError/` | ui: log and toast of a refused save | services |
| `components/RecordLoader/` | ui: an edit screen's record, read again on each focus | — |
| `components/ListLoader/` | ui: a list screen's records, read again on each focus | — |
| `components/ListProgress/` | lists: a list's figures against the pantry read | interfaces, utils |
| `components/PickerOptions/` | ui: a form's picker options, read again on each focus | — |
| `components/Visit/` | ui: stops an action that ends late from moving the user | — |
| `components/ImportBackupModal/` | ui: import dialog and error toasts | services, utils, ui |
| `components/ShopModeData/` | shopping: what shopping mode reads on focus | interfaces, services |
| `components/ShopModeSave/` | shopping: saves and unsaved notice | interfaces, services, ui |
| `components/*Form/` | forms: create or edit one record | interfaces, services, utils, ui |
| `components/*List/` | lists: records with their actions | interfaces, services, utils, ui |
| `app/` | Navigation shell, home screen | services, utils, ui |
| `app/categories/` | Category screens | interfaces, services, ui, forms, lists |
| `app/markets/` | Market screens | interfaces, services, ui, forms, lists |
| `app/pantry-items/` | Item screens | interfaces, services, ui, forms, lists |
| `app/shopping-list/` | List screens | interfaces, services, ui, forms, lists |
| `app/shopping-list/shop-now/` | Shopping mode | interfaces, services, utils, ui, shopping |
| `app/settings/` | Backup, restore, tutorial reset | services, ui |

## Entry points
- `app/_layout.tsx` — root layout: drawer, toasts, starter data at launch
- `app/index.tsx` — home
- `app/categories/index.tsx`, `create-new/`, `[id]/` — search, create, edit
- `app/markets/index.tsx`, `create-new/`, `[id]/` — search, create, edit
- `app/pantry-items/index.tsx`, `create-new/`, `[id]/` — search, create, edit
- `app/shopping-list/index.tsx`, `create-new/`, `[id]/` — search, create, edit
- `app/shopping-list/shop-now/[id]/index.tsx` — follow a list at the market
- `app/settings/index.tsx` — backup, restore, tutorials

## Tooling
- `scripts/` — commit message check, hook installer, coverage ratchet, and the lint rule for the
  async test calls (`eslint-async-testing.js`, loaded by `eslint.config.js`)
- `.githooks/` — `commit-msg`, `pre-push`
- `.github/workflows/ci.yml` — CI; commands in `guilds/stack/ship.md`
- `testing/` — shared test helpers (screens in a real drawer, edit screen records, fake file
  system, unreadable and held storage, record collections, backup files, shopping mode, list
  screens, the create forms, shortcut windows and their four specs, form pickers, market and item
  forms, the four forms' actions with the write held, toasts, lookups by native element, the
  `router.back` observer)
- `jest.config.js`, `.dependency-cruiser.cjs` — tests, module boundaries

## External boundaries
- `services/storage.ts` — AsyncStorage, all user records
- `services/tutorial-service.ts` — AsyncStorage, dismissed help messages
- `services/backup-service.ts` — AsyncStorage, device files, share sheet, file picker
- `services/seed.ts` — AsyncStorage, the first-launch write of two keys
- No network call exists. The future server: `docs/integration-contract.md`
