# Feature Brief: upgrade-expo-sdk

## Title
The app runs on Expo SDK 58, with no high audit finding

## Context
The Quest Brief keeps the Expo stack and the user's data safe. 13 high audit findings keep the CI
job "Dependency audit" red, so "Build" is skipped and `/quest-ship` is blocked. SDK 58 clears them.
This is the second slice of the upgrade, after **async-ready-tests**.

Likely modules: `package.json`, `app.json`, `jest.config.js`, `app/_layout.tsx`, the four
`app/*/create-new/`, `components/MarketForm/` and `testing/`.

Measured on 2026-12-27 in a copy of `main` with SDK 58 and Testing Library 14. Nothing was run on a
phone, and no EAS build was made:

- Tests: 902 in 57 files pass on SDK 54. After two setup changes, 890 pass and 12 fail on SDK 58.
- Type check: 9 errors. ESLint: 5 new errors, all `react-hooks/purity`.
- Audit: 4 high, all through `parse5`, which only development tools use. The npm override
  `parse5: ^8.1.1` leaves 0. The suite was not run with it.

## Scope
- **Packages**: SDK 58 and the versions it expects, Testing Library 14, and `test-renderer` instead
  of `react-test-renderer`. AsyncStorage stays at 2.2.0 and NativeWind at 4.2.7.
- **Removed**: `@react-navigation/drawer`, which Expo Router no longer uses, and the unused
  `expo-secure-store` with its plugin in `app.json`.
- **Audit**: the `parse5` override.
- **Test setup**: the Jest resolver of `react-native-reanimated`, and `renderApp` declaring its
  screens, because Expo Router 58 shows only declared ones. `app/_layout.tsx` already declares all.
- **Types**: the drawer icon color, which may now be null, and the element type in
  `testing/lookups.ts`. The menu icons keep today's colors.
- **Lint**: the first value of the form key (four create-new screens) and of the first aisle's id
  (`components/MarketForm/index.tsx:37`) is computed once, when the form is built. Nothing the user
  sees changes, and ids keep their format.
- **Documents and Dependabot**, as criterion 6 says.

**The app does and shows the same as before.** No stored key or record format changes.

## Out of scope
- **durable-storage**: storage engine, record format and new kinds of id.
- **fix-modal-back-button**, **accessibility-baseline**, **design-tokens**: dialogs, labels, colors.
- **test-gaps**: what the lint rule misses, and `getNearestIcon` without an icon.
- **tidy-utils**: the three known module boundary violations.
- **play-store-release**: the production build and the store.
- iOS, web, new SDK features, another NativeWind major version, the moderate audit findings, and
  replacing `@expo/vector-icons`, which is deprecated but still works.

## Acceptance criteria
1. **Clean install.** On Node 22.13 or later, `npm ci` succeeds without `--force` or
   `--legacy-peer-deps`, `expo` is 58.x, and `npx expo install --check` exits 0. The two removed
   packages are not in `package.json`, and `expo-secure-store` is not in `app.json`.
2. **No high finding.** `npm audit --audit-level=high` exits 0. The only override is `parse5`.
   Conformance row 13 says why it exists and when to remove it: when the audit passes without it.
3. **Every test stays.** The 902 tests keep their ids and pass, with the override installed. No
   coverage threshold is lowered. Existing tests change only as listed below.
4. **Every check passes.** `npm run check:ci` exits 0, with no new `@ts-ignore`,
   `@ts-expect-error`, `any`, lint suppression or looser setting. The known boundary violations stay
   at three, for the same files and rule; only their paths may be updated. On the pull request,
   "Dependency audit" and "Build" are green.
5. **It works on the phone.** Before `done`, the developer saves a backup, installs a preview APK
   (`npm run build:android`) **over** the current app without uninstalling it, and confirms:
   - the lists, items, markets and categories are the same, and checks survive closing the app;
   - icon, splash screen, colors and layout look as before, nothing is under the system bars, and
     the keyboard does not cover the field being typed in;
   - the menu, the header arrow and Android's back button work, and with the menu open TalkBack does
     not reach the screen behind it;
   - a list can be created, followed in shopping mode and repeated, and a market created in a form;
   - a backup can be saved to a folder, shared and imported, and the saved file is complete.
6. **The documents are true.** README, `docs/architecture.md`, `guilds/stack/build.md`,
   `guilds/stack/test.md` and `.github/dependabot.yml` name the new versions and no removed package.
   README no longer says that `check:ci` fails, and its run instructions work with SDK 58.
   Conformance rows 13 and 25 are closed.

Criteria 1, 2, 4 and 6 are checked by commands and by Warden, and criterion 5 by the developer. They
have no permanent test. Criterion 3 is the suite itself.

### Existing tests that change, authorised by subject
- **Setup and helpers that depend on the library versions**: the two setup changes, and the types in
  `testing/lookups.ts`.
- **Tests that count calls to `router.back`**. Only the way to observe the call changes; each keeps
  its expected number. Seven fail in the trial: `edit-reading` (4), `shop-now-load` (1) and
  `shop-now-overlapping-loads-edges` (2). Five more still pass but would check nothing: "shows no
  toast and stays put" expects **no** call (`shop-now-overlapping-loads.test.tsx:157`). All twelve
  use one helper, which must be seen counting a real call.
- **The four "while the drawer menu is open" tests** (`edit-stays-focused.test.tsx:80`). The line
  that proves the menu opened may use another sign, which must fail while the menu is closed. The
  checks that the typed name stays and that nothing is read again do not change.

**Not authorised: the failing test in `repeat-list.test.tsx`.** It does not count `router.back`, so
its cause is unknown. Find it first: the app or the setup is fixed, not the assertion.

For the other eleven, the causes are inferred: `useRouter()` probably no longer returns the exported
`router`, and the drawer probably hides the screen through props that Jest does not apply. Prove
each one before editing. If the app really stopped going back, fix the app.

## Edge cases
- **The suite cannot see the real file system.** Backup tests replace `expo-file-system`. The app
  does not wait for `write` or `createFile` (`services/backup-service.ts`). If SDK 58 made either
  async, a backup could report success before it is written: check their types, and await them.
- **Code shrinking (R8)** is new and runs only in release builds. A crash or a missing icon may
  appear only in the preview APK, never in the suite or in CI.
- **Navigation is now queued** until the screen has updated. A save followed by a move, and "Repeat
  List", must still end on the same screen, with one toast.
- **`router` is a dependency of the loads** in `components/RecordLoader/` and
  `components/ShopModeData/`. If its identity changes between renders, a focused form could be read
  again and lose what was typed.
- **An APK signed with another key** is refused by Android. Do not uninstall to get past it: that
  erases the data. Stop and ask.
- **Going back to the old version** may also need an uninstall, so the backup comes first.
- **A real behavior change that SDK 58 makes impossible to avoid**: stop and ask.

## Open questions / assumptions
Decided by the developer on 2026-12-27: split the upgrade in two, with the tests first.

For the developer to approve or change with this Brief:

1. **Accept the `parse5` override.** It affects only development tools. Set aside: waiting for a fix
   in the packages that use it, with CI red until then.
2. **Remove `expo-secure-store`.** Nothing uses it, and **shared-lists** can add it back. Set aside:
   keeping and upgrading it.
3. **Keep NativeWind 4.2.7**, although no source confirms that it supports SDK 58. The phone check
   is the proof. If styles break, stop and ask.
4. **The phone check comes before `done`.** The developer starts or approves the EAS build. Set
   aside: closing the feature on CI alone, which cannot see the native app.
5. **Keep R8 on**, the default, and prove it with that APK. Set aside: turning it off, which needs
   one more package (`expo-build-properties`). If the APK fails only because of R8, stop and ask.
6. **Change "Expo 54" to "Expo 58" in the Quest Brief**, "Constraints", with a note of this
   Checkpoint, and remove its line about the unused `expo-secure-store`. Not edited yet.
7. **Fix small lint errors**, as the five above. One that needs a refactor or changes behavior: stop
   and ask. Set aside: suppressing them.
8. **Upgrade before Expo Go for SDK 58 is in the stores.** Expo expects it in the "next few weeks".
   Until then, the store's Expo Go cannot open this project on a phone. README says so and gives a
   way that was tried. Set aside: waiting, with `/quest-ship` blocked.

Decided on 2026-12-27, at the code and review Checkpoints: **the Google backup stays off**
(`allowBackup: false` in `app.json`), **and a direct transfer to a new phone is allowed**. The rules
of `expo-secure-store` kept the user's records out of both. On some phones `allowBackup: false` does
not stop the direct transfer, which does not go through the Google account and helps keep the data.

Assumption: the size fits one pass. Packages, setup, types and lint only pass CI together, and no
part of them is useful alone.
