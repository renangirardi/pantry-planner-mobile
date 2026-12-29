# Stack profile — Build

> How this Quest's stack meets the Guilds. Written at adoption, 2026-12-22,
> from the tools the project already uses; tooling added the same day.
> "Missing" means not installed.

## Read only when needed
- `guilds/stack/test.md` — writing or running tests.
- `guilds/stack/ship.md` — CI, builds, releases, environment variables.
- `guilds/stack/ui.md` — building or reviewing a screen or component.

## Framework
- Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6.0.
- Expo Router 58: every file in `app/` is a route. Entry: `expo-router/entry`.
- NativeWind 4 with Tailwind CSS 3, styled through `className`.
- Package manager: npm, with `package-lock.json`.
- `nativewind` is pinned to 4.2.7.
- `npm start` starts the development server. `npm run android` also opens it
  on Android.
- There is no server code.

## Folders
| Guild name | Here |
|---|---|
| `/lib`, pure logic | `utils/`, except `utils/toastConfig.tsx`, which is UI |
| `/lib`, data access | `services/`, the only code that touches storage or files |
| types | `interfaces/` |
| `/components` | `components/` |
| `/app` | `app/` |
| `testing/` | `testing/`, shared test helpers |
| `mocks/` | missing; created when first needed |
| hooks | `components/<Name>/index.ts`, exported as `use<Name>` |

- New business rules go to `utils/`, one file per subject, with no import
  from `react`, `react-native`, `components/` or `app/`.
- `data/default-data.json` is the starter data. The other files in `data/`
  are listed in `.gitignore` and unused.
- `ios/` and `android/` are generated and git-ignored: never edit them.

## Module boundaries
Tool: `dependency-cruiser`, config `.dependency-cruiser.cjs`, over `app`,
`components`, `services`, `utils` and `interfaces`: `npm run lint:deps`.
It fails on circular imports, unresolved imports, `components/` importing
`app/`, and `utils/`, `services/` or `interfaces/` importing `app/`,
`components/`, `react`, `react-native` or `expo-router`. The violations
older than the rule are in `.dependency-cruiser-known-violations.json`.

Imports start from the project root (`services/item-service`), through one
`paths` entry per folder in `tsconfig.json`: a new top-level folder needs its
own. The `@/*` alias points to `app/*`; no import using it was found.

## Lint and format
- ESLint 9 with `eslint-config-expo`, in `eslint.config.js`. It turns off
  `react/display-name`. `react-hooks/exhaustive-deps` is an error everywhere.
- In tests and `testing/`, `local/async-testing` (`scripts/eslint-async-testing.js`)
  refuses a `render`, `fireEvent` or `act` call that is not awaited, and `UNSAFE_*`.
- Prettier 3 with `prettier-plugin-tailwindcss`, in `prettier.config.js`:
  100 columns, 2 spaces, single quotes.
- `npm run lint` checks both. `npm run format` fixes both and rewrites files.
- `eslint-config-prettier` turns off preset rules that would format.
- `.prettierignore` leaves out `guilds/`, `.claude/`, `*.md` and generated files.
- Limits, in `eslint.config.js`: 300 lines a file, 50 a function, blank lines
  and comments not counted; test files are exempt from the function limit.
  Older violations are in `eslint-suppressions.json`
  (`guilds/code-style/violation-baseline.md`).
- Type check: `npm run type-check` (`tsc --noEmit`).
- Git hooks are in `.githooks/`, set by `npm install` (`prepare`):
  `commit-msg` runs `scripts/check-commit-message.js`, `pre-push` runs
  `npm test`.

## Naming
- Components: a `PascalCase` folder with an `index.tsx`. A part used by one
  component is a folder inside it (`ItemForm/ItemLocationCard/`).
- Routes: `kebab-case` folders with an `index.tsx`; `[id]` for a parameter.
- Services: `kebab-case`, `<record>-service.ts`.
- Types: `PascalCase`, one interface per file.
- Utilities: `kebab-case`; `toastConfig.tsx` is the exception.

## Persistence
- Engine: AsyncStorage 2.2, one JSON array per key, through
  `getStorageData` and `setStorageData` in `services/storage.ts`.
  `readStorageData` also tells a key never written (`null`) from `[]`.
  Import and the first launch write several keys with one `multiSet`.
- Migrations: none, and no schema version.
- Backup: a JSON file the user exports and imports
  (`services/backup-service.ts`).
- The engine is a recorded deviation: `docs/conformance.md`, row 1.

## Security defaults
- The JavaScript bundle, `app.json` and every bundled file reach the user's
  device. None of them may hold a secret.
- Expo puts variables named `EXPO_PUBLIC_*` in the bundle: treat them as
  public. The code reads no environment variable today.
- AsyncStorage is not encrypted: never keep a password or token in it. No
  package for secrets is installed (`expo-secure-store` is Expo's).
