# Stack profile — Ship

> Written at adoption, 2026-12-22. The project has not been published.

## CI commands
`.github/workflows/ci.yml`, on pull requests and pushes to `main`, Node 22.
By the step numbers of the Ops/Infra Guild:

| Step | Command |
|---|---|
| 1. Branch name | `grep` in the workflow, pull requests only |
| 2. Commit messages | `node scripts/check-commit-message.js <file>` |
| 3. Install | `npm ci` |
| 4. Lint | `npx eslint "**/*.{js,jsx,ts,tsx}"`, `npm run lint:deps`, `npm run check:docs` |
| 5. Format | `npx prettier -c "**/*.{js,jsx,ts,tsx,json}"` |
| 6. Type check | `npm run type-check` |
| 7. Tests with coverage | `npm run test:coverage` |
| 8. Secret scan | `gitleaks/gitleaks-action` |
| 9. Dependency audit | `npm audit --audit-level=high` |
| 10. Build | `npm run export:android` |
| 11. Accessibility audit | no tool for a native app; see `ui.md` |

Steps 4 and 5 locally: `npm run lint` covers ESLint and Prettier.
`check:docs` pins guildhall to the `cliVersion` of `.guildhall-lock.json`;
update it with the lock. Step 10 builds the JavaScript bundle only, not an
installable app. `.github/dependabot.yml` covers npm and the actions.

## Host
EAS Build, configured in `eas.json`. The version number is kept by EAS
(`appVersionSource: remote`).

- **Preview**: `npm run build:android` builds an installable APK with the
  `preview` profile. It is started by hand, not once per pull request.
- **Production**: the `production` profile raises the version by itself. No
  script uses it, and it has never been published.
- **By hand, by the developer**: Expo and Play Console accounts, app
  signing, store listing, privacy policy, review and release. These belong
  to **play-store-release**.

EAS uses `.easignore` **instead of** every `.gitignore`: it is a copy of
`.gitignore`, so change both together. The lock file is uploaded.
`eas-build-pre-install` still runs `npm install` before the EAS install.

## Environment variables
- The code reads none. The git-ignored `.env` holds a local ngrok token.
- `.env.example` lists the names.
- Build-time values go in EAS environment variables (to confirm), never in a
  committed file. `EXPO_PUBLIC_*` values are public.

## Logs, metrics and alerts
None. Errors go to `console.error`, and three to `console.log` (settings
screen and import dialog), so they are seen only during development. No
crash reporting or analytics is installed.

## Rollback
- Before publication: install the previous APK. It meets data written by the
  newer version, and there is no schema version to detect that.
- On the Play Store: an older version can't replace a newer one. Going back
  means publishing the old code with a higher version number.
- Over-the-air updates: `expo-updates` is not installed.
