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
| 4 | Data, "Durability": version, atomic | `backup-service.ts` | Loremaster | backlog |
| 5 | Data, "Modeling": UUID ids | `MarketForm`, `data/` | Loremaster | backlog |
| 6 | Data, "Modeling": timestamps | `interfaces/`, list UI | Loremaster | backlog |
| 7 | Data, deletion of a referenced record | `services/` | Loremaster | backlog |
| 8 | Architecture, "Separation of concerns" | see note | Loremaster | backlog |
| 9 | Architecture, "Folder structure" | `utils/`, `services/` | Loremaster | backlog |
| 10 | Architecture, "Separation": no check | tooling | Loremaster | fix now |
| 11 | Architecture, "Type checking": no CI job | tooling | Loremaster | fix now |
| 12 | Architecture, external deps: no `mocks/` | `mocks/` | Loremaster | backlog |
| 13 | Security, "Dependencies": audit | lock file | Artificer | fix now |
| 14 | Testing/QA, `/lib` coverage of 80% | `utils/`, `services/` | Artificer | backlog |
| 15 | Testing/QA, test-presence checks | tooling | Artificer | tooling |
| 16 | Security, "Dependencies": `latest` | `nativewind` | Artificer | fix now |
| 17 | Ops/Infra, pull requests into `main` | GitHub | Artificer | fix now |
| 18 | Ops/Infra, preview build per PR | EAS | Artificer | tooling |

### Notes on Loremaster's rows
Decided by the developer at the Checkpoint of 2026-12-22. "New" means
the entry is not in `docs/feature-backlog.md` yet.

1. AsyncStorage is a plain key-value store, with no transactions or schema
   version. Its keys (`@app_lists`) are also not `snake_case` names. New entry
   **durable-storage**, before **shared-lists**. It must move the data already
   on the developer's phone.
2. A failed read returns an empty list, so the next save replaces the
   user's records with only the new one. Records are never checked either.
   New entry **fix-storage-read-failure** (data loss).
3. Import only checked that three fields exist. Done on 2026-12-22:
   `utils/backup-validation.ts` checks every record before anything is
   written; tests in `services/backup-service.test.ts` and
   `utils/backup-validation.test.ts`.
4. The backup has no `schemaVersion`, and import writes three keys one by
   one, so a failure leaves a mix of old and new data. Do it with
   **fix-backup-categories**, which already changes the format.
5. Aisle ids come from the clock (`components/MarketForm/index.tsx:37,51`),
   and 292 of 377 starter ids are short codes. Part of **durable-storage**.
6. Only lists have `createdAt`, set by the UI; nothing has `updatedAt`.
   Part of **durable-storage**.
7. Items are **fix-deleted-item-refs**. Deleted markets, aisles and
   categories also leave ids behind; decide all of them in that entry.
8. List rules sit in `app/shopping-list/shop-now/[id]/index.tsx`,
   `components/ShoppingListForm/` and `components/ShoppingListList/`. Move
   each rule out with the `fix-*` entry that changes it, not all at once.
9. `utils/toastConfig.tsx` is UI in a logic folder; `backup-service.ts`
   imports `Platform` from React Native; `utils/` has three
   responsibilities; `AREA_THEMES` exists three times. New entry
   **tidy-utils**.
10. No tool checks that logic never imports the UI. Artificer adds one.
11. `strict` is on and passes, but no script or CI job runs the check.
12. Nothing needs the future server yet, so fixtures would stand in for
    nothing. Create `mocks/` when **shared-lists** is forged.

### Notes on Artificer's rows
Decided by the developer at the Checkpoint of 2026-12-22.

13. `npm audit` on the lock of `8bf88b7`: 22 high, 3 critical. With the test
    and boundary tools: 27 high, 3 critical. CI step 9 fails. A trial of
    `npm audit fix` (no `--force`) on a copy left 24 high, 0 critical; the
    rest ask for Expo SDK 58. Fix now: run `npm audit fix`. The job stays
    red, and Build does not run, until the SDK upgrade (new entry
    **upgrade-expo-sdk**) or an accepted, recorded exception.
14. Thresholds start at 0, the measured value, and only rise.
15. The Guild asks for scripts that require a test per `/lib` file and per
    component with logic; every file would fail today.
16. `package.json` declares `latest`; the lock holds 4.2.2. Pin `4.2.2`.
17. Work is committed to `main`, which has no protection. The repository is
    public, so protection is available. Otherwise record the direct commits
    in `docs/architecture.md`: a red CI then blocks nothing.
18. APKs are built by hand. Automate with **play-store-release**.
