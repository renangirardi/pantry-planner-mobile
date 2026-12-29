# Conformance

> /quest-adopt, adoption, 2026-12-22. Guilds 0.1.57.

## Before
Measured on commit `8bf88b7`, before any change.

Suite: no tests, and no `test` script. Type check: passes
(`tsc --noEmit`, `strict` on; no script for it in `package.json`).
Build: passes (`expo export --platform android`, a JS bundle only; no
native or EAS build was run).

Lint: ESLint passes, with one warning about the obsolete
`/* eslint-env */` comment in `eslint.config.js`. Prettier fails on two
files, both written by guildhall: `.claude/quest-manifest.json` and
`.guildhall-lock.json`. So `npm run lint` fails as a whole.

## Deviations
| # | Guild rule | Where | Found by | Decision |
|---|---|---|---|---|
| 1 | Data, "Storage engine and schema history" | `storage.ts` | Loremaster | backlog |
| 2 | Data, "Records that fail their schema" | `storage.ts` | Loremaster | backlog |
| 3 | Data, "Durability": import validated | `backup-service.ts` | Loremaster | fix now |
| 4 | Data, "Durability": version, atomic | `backup-service.ts` | Loremaster | fix now |
| 5 | Data, "Modeling": UUID ids | `MarketForm`, `data/` | Loremaster | backlog |
| 6 | Data, "Modeling": timestamps | `interfaces/`, list UI | Loremaster | backlog |
| 7 | Data, deletion of a referenced record | `services/` | Loremaster | backlog |
| 8 | Architecture, "Separation of concerns" | see note | Loremaster | backlog |
| 9 | Architecture, "Folder structure" | `utils/`, `services/` | Loremaster | backlog |
| 10 | Architecture, "Separation": no check | tooling | Loremaster | fix now |
| 11 | Architecture, "Type checking": no CI job | tooling | Loremaster | fix now |
| 12 | Architecture, external deps: no `mocks/` | `mocks/` | Loremaster | backlog |
| 13 | Security, "Dependencies": audit | lock file | Artificer | backlog |
| 14 | Testing/QA, `/lib` coverage of 80% | `utils/`, `services/` | Artificer | backlog |
| 15 | Testing/QA, test-presence checks | tooling | Artificer | tooling |
| 16 | Security, "Dependencies": `latest` | `nativewind` | Artificer | fix now |
| 17 | Ops/Infra, pull requests into `main` | GitHub | Artificer | fix now |
| 18 | Ops/Infra, preview build per PR | EAS | Artificer | tooling |
| 19 | Code Style, `max-lines`: 3 | `eslint-suppressions.json` | Warden | baseline |
| 20 | Code Style, `max-lines-per-function`: 21 | same, 18 files | Warden | baseline |
| 21 | Architecture, `logic-not-ui`: 3 | dependency-cruiser file | Warden | baseline |
| 22 | Security, "Input validation": forms | `ItemForm`, `MarketForm` | Warden | backlog |
| 23 | Security, Zod as default | `backup-validation.ts` | Warden | backlog |
| 24 | Security, undeclared dependency | `package.json` | Warden | fix now |
| 25 | Security, unused dependency | `expo-secure-store` | Warden | tooling |
| 26 | Security, Dependabot limits | `dependabot.yml` | Warden | fix now |
| 27 | Security, full-history secret scan | git history | Warden | tooling |
| 28 | Code Style, "Tooling" | Prettier, ESLint config | Warden | fix now |
| 29 | Code Style, hooks rule off | `eslint.config.js` | Warden | backlog |
| 30 | Code Style, language, names, dead code | see note | Warden | backlog |
| 31 | UX/Frontend, accessibility baseline | `app/`, `components/` | Warden | backlog |
| 32 | UX/Frontend, design tokens | `app/`, `components/` | Warden | backlog |
| 33 | UX/Frontend, `accessibility.md` | `docs/` | Warden | fix now |
| 34 | Documentation, README format | `README.md` | Warden | fix now |
| 35 | Monitoring, logs and metrics | `services/`, `app/` | Warden | backlog |

### Notes on Loremaster's rows
Decided by the developer at the Checkpoint of 2026-12-22. "New entry"
means it was added to `docs/feature-backlog.md` by this adoption.

1. AsyncStorage is a plain key-value store, with no transactions or schema
   version. Its keys (`@app_lists`) are also not `snake_case` names. New entry
   **durable-storage**, before **shared-lists**. It must move the data already
   on the developer's phone.
2. A failed read returned an empty list, so the next save replaced the
   user's records with only the new one. Done on 2026-12-23 by
   **fix-storage-read-failure**: a rejected read, bad JSON or a value that
   is not an array is an error, and nothing is written over it (tests in
   `services/`). Still open, with **durable-storage** and its schemas:
   single records are not checked on read.
3. Import only checked that three fields exist. Done on 2026-12-22:
   `utils/backup-validation.ts` checks every record before anything is
   written; tests in `services/backup-service.test.ts` and
   `utils/backup-validation.test.ts`.
4. The backup had no `schemaVersion`, and import wrote three keys one by
   one. Done on 2026-12-23 by **fix-backup-categories**: the file has
   `schemaVersion: 1`, and import writes every key in one `multiSet` call, all
   or nothing on Android (not checked on iOS).
5. Aisle ids come from the clock (`components/MarketForm/index.tsx:37,51`),
   and 292 of 377 starter ids are short codes. Part of **durable-storage**.
6. Only lists have `createdAt`, set by the UI; nothing has `updatedAt`.
   Part of **durable-storage**.
7. Items: decided in **fix-deleted-item-refs**. The delete is allowed, lists
   keep the id and do not count it. Deleted markets, aisles and categories also
   leave ids behind, and stay as they are: nothing gets stuck.
8. List rules sit in `app/shopping-list/shop-now/[id]/index.tsx`,
   `components/ShoppingListForm/` and `components/ShoppingListList/`. Move
   each rule out with the `fix-*` entry that changes it, not all at once.
9. `utils/toastConfig.tsx` is UI in a logic folder; `backup-service.ts`
   imports `Platform` from React Native; `utils/` has four
   responsibilities; `AREA_THEMES` exists three times. New entry
   **tidy-utils**.
10. Done on 2026-12-22: `npm run lint:deps` (`.dependency-cruiser.cjs`)
    checks that logic never imports the UI, and CI runs it.
11. Done on 2026-12-22: `npm run type-check` runs as a job in
    `.github/workflows/ci.yml`, which has not run on GitHub yet.
12. Nothing needs the future server yet, so fixtures would stand in for
    nothing. Create `mocks/` when **shared-lists** is forged.

### Notes on Artificer's rows
Decided by the developer at the Checkpoint of 2026-12-22.

13. `npm audit` on the lock of `8bf88b7`: 22 high, 3 critical. With the test
    and boundary tools: 27 high, 3 critical. On 2026-12-22, `npm audit
    fix` (no `--force`), holding `@react-navigation/core`, its `routers` and
    `react-is`, because the fix moved core to a release one day old, left 25
    high, 0 critical. The developer chose to defer them to
    **upgrade-expo-sdk**, knowing that SDK 58 alone leaves 16 (`plist`,
    `parse5`). Until all are cleared, CI step 9 is red, Build does not run
    and `/quest-ship` is blocked.
    Measured on 2026-12-27: 13 high. In a trial copy, SDK 58 left 4 (`parse5`, development
    only), and the npm override `parse5: ^8.1.1` cleared them (tests not run with it).
    Done on 2026-12-27 by **upgrade-expo-sdk** (SDK 58): no high finding. `package.json`
    overrides `parse5` to `^8.1.1`, because development tools still ask for a version with a
    high finding. Remove the override when `npm audit --audit-level=high` passes without it.
14. Thresholds start at 0, the measured value, and only rise.
15. The Guild asks for scripts that require a test per `/lib` file and per
    component with logic; every file would fail today.
16. Done on 2026-12-22: `package.json` pins `nativewind` to `4.2.2`.
17. Work is committed to `main`, which has no protection. The repository is
    public, so protection is available. Otherwise record the direct commits
    in `docs/architecture.md`: a red CI then blocks nothing.
18. APKs are built by hand. Automate with **play-store-release**.

### Notes on Warden's rows
Review of `ebac34c`; decided by the developer at the Checkpoint of 2026-12-22.

19. Rows 19-21 hold existing violations only; new ones block. Row 21 goes
    away with **tidy-utils**.
22. Blank names, and incomplete rows dropped without a message. Do it with
    **fix-blank-names** and **fix-dropped-rows**.
    Done on 2026-12-29 by **fix-dropped-rows**: a half-filled aisle is refused, and a
    location with no aisle is stored.
23. Decide with **durable-storage**, which needs schemas for reads.
24. Done on 2026-12-22: `@expo/vector-icons` is declared in `package.json`.
25. Done on 2026-12-27: the package and its plugin are removed (**upgrade-expo-sdk**).
26. Done on 2026-12-22: `.github/dependabot.yml` ignores major and minor
    updates of the packages Expo fixes the version of.
    Since 2026-12-23 also patches of React, React Native and its worklets, and
    every major npm update. Since 2026-12-27 also patches of Reanimated.
27. Run `gitleaks` once over all history. `.env` was never committed.
28. Done on 2026-12-22: `.prettierignore` completed; `eslint.config.js` lost
    the obsolete comment and now uses `eslint-config-prettier`.
29. Done on 2026-12-23: on for every file since **fix-storage-read-failure**.
30. Portuguese comments, unused props, generic names. Part of **tidy-utils**.
31. New entry **accessibility-baseline**, before **play-store-release**.
32. New entry **design-tokens**, with the three `AREA_THEMES` copies.
33. Done on 2026-12-22: `docs/accessibility.md`.
34. Done on 2026-12-22: `README.md`.
35. With **play-store-release**; until then errors are seen in development.
