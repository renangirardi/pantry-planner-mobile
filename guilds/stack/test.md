# Stack profile — Test

> Written at adoption, 2026-12-22. The project has no test runner, no tests
> and no `test` script. Artificer replaces each "missing" with the real
> setup when it adds the tooling.

## Running the suite
- Quiet command: missing.
- Coverage command: missing.
- Expected-failure marker (Guilds write `it.fails`): depends on the runner.

What can be checked today: `npx tsc --noEmit` and `npm run lint`.

## Tools
None installed. Proposed for the Checkpoint, versions to confirm against
Expo SDK 54:
- Runner: `jest` with `jest-expo` (to confirm), Expo's own preset, so React
  Native modules load without custom setup.
- Components: `@testing-library/react-native` (to confirm).

## Setup
Missing. Whatever runner is chosen has to:
- resolve imports from the project root (`services/item-service`) from the
  one source they have, `baseUrl` in `tsconfig.json`;
- replace AsyncStorage with a fake that is emptied between tests;
- replace the native modules for files, sharing, the file picker and UUIDs.

## Coverage
Not measured. The Guild's 80% floor for `/lib` applies here to `utils/`
(except `toastConfig.tsx`) and `services/`. There is no code to exempt.

## Layers
- `utils/` — pure unit tests. Start with `groupItemsForShopping`, which
  decides the aisle order.
- `services/` — tests against the fake storage, failed reads included.
- `components/` and `app/` — behavior tests for anything with state or a
  handler: look for `useState`, `useFocusEffect` or an `on*` prop.
- Tests sit next to their source: `shopping-helpers.test.ts`. Under `app/`,
  first confirm that Expo Router does not treat a test file as a route.
- Device tests: no tool. Real behavior is checked by hand on Android.
