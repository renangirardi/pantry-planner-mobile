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
