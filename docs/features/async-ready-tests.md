# Feature Brief: async-ready-tests

## Title
The tests are ready for Testing Library 14, still on Expo SDK 54

## Context
The Quest Brief keeps the Expo stack, and **upgrade-expo-sdk** must move it to SDK 58 to clear the
audit findings that block `/quest-ship`. This is the first of two slices: it prepares the tests.

Likely modules: the tests in `app/`, the helpers in `testing/`, and `eslint.config.js`.

Why first, and why on SDK 54:

- expo-router 58 requires `@testing-library/react-native` 14 or later if it is installed. The
  project has 13.3.3. Version 14 makes `render`, `fireEvent` and `act` async and removes `UNSAFE_*`.
- In a trial of SDK 58 with version 14 and unchanged tests, 499 of 863 tests failed. How many are
  API changes and how many are real behavior changes is not known.
- `await` also works on what version 13 returns. Edited here, the tests are proved against the
  current app, so a failure during the upgrade points to the upgrade.

## Scope
- **Await** every `render`, `renderRouter`, `renderApp`, `fireEvent` and `act` call in the tests and
  in `testing/`. Helpers that call them become async, and their callers await them.
- **Keep deliberate non-waits.** `await fireEvent.press(...)` also waits for what the handler
  returns, so it never ends if the handler waits for a held read or save. A test that must not
  wait writes `void fireEvent...` inside an `act` that is awaited or returned. Known today:
  - `createHeldMarket` (`testing/form-pickers.tsx:84`);
  - the press helper of `testing/shop-mode.tsx:40`, which already does it;
  - the two presses made together (`app/shop-now-save-errors.test.tsx:176-177`).
- **Replace the lookups that version 14 lacks**: 10 lines with `UNSAFE_*` in 8 files, and
  `findAllByType` and `findByType` in `closeWindow` (`testing/form-pickers.tsx:71-72`). The new
  lookups are shared helpers in `testing/`.
- **A lint rule** that stops the old forms from coming back before the upgrade.

**upgrade-expo-sdk** relies on this: only setup and helpers that depend on the library's version
should still need to change there.

## Out of scope
- **upgrade-expo-sdk**: owns every dependency change, version 14 included, and the audit findings.
  **CI stays red after this feature.**
- **test-gaps**: owns weak or missing assertions, such as the toast spy not cleared between tests.
- **accessibility-baseline**: owns labels for buttons that have only an icon.
- Any change to what the app does or shows.
- Running the suite with version 14. That is the upgrade's work.

## Acceptance criteria
1. **No test is lost.** The 863 tests of the baseline, in 56 files, still exist with the same ids
   and pass. The suite has 0 failures. New tests are added to that number.
2. **No assertion changes.** In existing tests and helpers, the diff only:
   - adds `await`, `async` or `void`, and the types that follow from them;
   - changes how an element is found, not what is expected of it;
   - moves a lookup into `testing/`.
3. **Lint refuses the old forms** in test files and in `testing/`, as errors:
   - any `UNSAFE_*` member, and `findByType`, `findAllByType`, `findByProps`, `findAllByProps`;
   - a call to `render`, `renderRouter`, `renderApp`, `fireEvent` (its methods included) or `act`
     that is neither awaited nor returned. The one exception is `void fireEvent...` inside an `act`
     that is itself awaited or returned.

   `eslint.config.test.js` checks one refused and one accepted example of each, and that
   `void fireEvent...` outside such an `act` is refused.
4. **The new loading-indicator lookup can fail.** A test holds a read: the lookup finds the
   indicator while it is held, and finds none after it ends. Otherwise the existing "no indicator"
   assertions could pass without checking anything.
5. **Nothing else moves.** `package-lock.json` and the dependencies in `package.json` do not change.
   Every command of `npm run check:ci` except `npm audit` exits 0, each run on its own, with no
   new lint suppression and no coverage threshold lowered.

**Existing tests that change**, authorised by subject: tests and helpers that render, fire events,
use `act`, or find elements by component type or props. Only the edits of criterion 2 are allowed.
If a test fails after them, the edit is wrong, not the assertion.

Criteria 2 and 5 are about the change itself, so no permanent test can hold them. Warden checks them
on the diff and from the commands' exit statuses.

## Edge cases
- **An extra `await` lets pending work run earlier.** In tests with held reads or saves, the order
  and number of held operations must stay the same.
- **Two presses in one `act`** test two saves that start together. Awaiting the first one before the
  second would still pass, but would no longer test that.
- **Icons**: the `more-vertical` button (three test files) and the "x" of a shortcut window are
  found by their icon component. Version 14 probably shows only native elements, so the new lookup
  must not depend on a component's type or on props that reach only the component.
- **Several matches**: `app/list-screens-overlapping-loads-edges.test.tsx:38` presses the first
  list's button. The new lookup keeps the same order.
- **`app.getPathname()`** (13 assertions in 7 test files) comes from what `renderApp` returns. It
  must still work on the awaited result.
- **Local helpers named `press`** (`app/pantry-items/[id]/index.test.tsx:10` and
  `app/shopping-list/[id]/index.test.tsx:17`) return the event, so their callers already wait.
- **File size**: test files keep the 300-line limit after the edits.

## Open questions / assumptions
Decided by the developer on 2026-12-27: split the Expo upgrade in two, with the tests first.

For the developer to approve or change with this Brief:

- **A `testID` is the only app edit allowed**, and only on an icon button that the tests can find in
  no other way. It changes nothing the user sees or hears. Set aside: accessibility labels, which
  change what a screen reader says and belong to **accessibility-baseline**; and no app edit at all,
  which could leave a lookup that depends on the position of elements.

Assumptions:

- **Version 13 stays.** Set aside: version 14 on SDK 54. From reading its code, expo-router 6 adds
  `getPathname()` to what `render` returns. In version 14 that is a promise, so awaiting it would
  lose the function, and the workaround would be removed again by the upgrade.
- **What version 14 does was not tested here.** It comes from the trial, and from the async variants
  that 13.3.3 already ships (`renderAsync`, `fireEventAsync`). The upgrade may still need small
  changes in `testing/`, the `void fireEvent...` calls included.

Accepted as-is by the developer on 2026-12-27, after the review. Both belong to **test-gaps**:

- **The lint rule misses some forms**, none of them used today: a call returned by a callback that
  nobody awaits (`forEach`, an unawaited `.map` or `.then`, `setTimeout`, `expect(() => ...)`), the
  left side of `&&` or `??`, a member named by a template literal, and `RNTL.render(...)`.
- **`getNearestIcon` crashes when there is no such icon**, instead of naming the missing one
  (`testing/lookups.ts`).
