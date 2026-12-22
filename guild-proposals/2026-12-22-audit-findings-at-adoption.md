## Proposal: `high`/`critical` audit findings at adoption are a deviation row

**Guild**: Security (`guilds/security.md`, "Dependencies")
**Context**: The violation baseline excludes vulnerabilities, so an adopted project with old
findings gets a red audit job on its first CI run, and every job that needs it is skipped.
**Proposed rule**: `/quest-adopt` runs the dependency audit before its Checkpoint and gives any
`high`/`critical` finding a `docs/conformance.md` row, with the upgrade it needs, for the
developer to decide.
**Evidence**: Pantry Planner adoption, 2026-12-22: the audit was first run by Artificer and found
22 high and 3 critical; clearing all of them needs a major SDK upgrade.
**Generalization test**: Any adopted project with a dependency manifest can carry old findings,
whatever its type or stack.
**Status**: open
