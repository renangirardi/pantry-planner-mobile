# Stack profile — Ship

> Written at adoption, 2026-12-22. The project has no CI and has not been
> published. Artificer replaces each "missing" when it adds the tooling.

## CI commands
No CI workflow exists. By the step numbers of the Ops/Infra Guild:

| Step | Command today |
|---|---|
| 1. Branch name | missing |
| 2. Commit messages | missing |
| 3. Install | `npm ci` (lock file present; not run at adoption) |
| 4. Lint | `npx eslint "**/*.{js,jsx,ts,tsx}"`; boundary check missing |
| 5. Format | `npx prettier -c "**/*.{js,jsx,ts,tsx,json}"` |
| 6. Type check | `npx tsc --noEmit` |
| 7. Tests with coverage | missing |
| 8. Secret scan | missing |
| 9. Dependency audit | `npm audit` (to confirm; not run at adoption) |
| 10. Build | `npx expo export --platform android` |
| 11. Accessibility audit | no tool for a native app; see `ui.md` |

Step 4 also needs the Guild's markdown check, which `guildhall` prints.
Step 5 fails today on two files written by guildhall:
`.claude/quest-manifest.json` and `.guildhall-lock.json`.
Step 10 builds the JavaScript bundle only, not an installable app.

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

`.easignore` lists only `package-lock.json`, with two effects to confirm in
the EAS documentation before the next build:
- builds install without the lock file, so versions can change between
  builds, `nativewind` (`latest`) first;
- EAS uses `.easignore` in place of `.gitignore`, so git-ignored files such
  as `.env` may be uploaded to the build server.

## Environment variables
- The code reads none. A git-ignored `.env` exists on the developer's
  machine; what uses it is not known.
- `.env.example`: missing.
- Build-time values go in EAS environment variables (to confirm), never in a
  committed file. `EXPO_PUBLIC_*` values are public.

## Logs, metrics and alerts
None. Errors go to `console.error` and are seen only during development. No
crash reporting or analytics is installed.

## Rollback
- Before publication: install the previous APK. It meets data written by the
  newer version, and there is no schema version to detect that.
- On the Play Store: an older version can't replace a newer one. Going back
  means publishing the old code with a higher version number.
- Over-the-air updates: `expo-updates` is not installed.
