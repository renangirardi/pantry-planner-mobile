# Stack profile — Test

> Written at adoption, 2026-12-22, with the tooling. The project has no
> tests yet, so the suite and CI step 7 fail until the first one exists.
> Never add `--passWithNoTests`.

## Running the suite
- Quiet command: `npm test -- --silent`.
- Coverage command: `npm run test:coverage`.
- Expected-failure marker (Guilds write `it.fails`): `it.failing`.
- Every local command CI blocks on: `npm run check:ci` (it stops at the
  first failure; secret scan, branch and commit checks are not in it).

## Tools
- Runner: `jest` 29 with the `jest-expo` 54 preset, in `jest.config.js`.
- Components: `@testing-library/react-native` 13, with
  `react-test-renderer` at exactly the version of `react`.

## Setup
- Imports from the project root resolve through `modulePaths`.
- `jest.setup.js` replaces AsyncStorage with its official fake;
  `jest.setup-after-env.js` empties it before each test.
- `jest-expo` stubs the native side of Expo modules. A test that depends on
  what files, sharing, the file picker or UUIDs return declares its own
  `jest.mock`.

## Coverage
The Guild's 80% floor for `/lib` applies to `utils/` (except
`toastConfig.tsx`) and `services/`. Thresholds are in
`coverage-thresholds.json`, 0 at adoption. `scripts/ratchet-coverage.js`
raises them after a coverage run; commit the change. Never lower them.

## Layers
- `utils/` — pure unit tests. Start with `groupItemsForShopping`, which
  decides the aisle order.
- `services/` — tests against the fake storage, failed reads included.
- `components/` and `app/` — behavior tests for anything with state or a
  handler: look for `useState`, `useFocusEffect` or an `on*` prop.
- Tests sit next to their source: `shopping-helpers.test.ts`, under `app/`
  too: `metro.config.js` keeps `*.test.*` and `*.spec.*` out of the bundle,
  which Expo Router would otherwise turn into routes.
- Device tests: no tool. Real behavior is checked by hand on Android.
