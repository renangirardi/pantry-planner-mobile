## Proposal: Say what an import does with each backup version

**Guild**: Data
**Context**: `guilds/data/client-side-persistence.md`, "Durability and backup", requires a
`schemaVersion` in the backup file, but not what an import does with a version it does not expect.
"A database newer than the code" covers the database only. The brief of `fix-backup-categories` had
to decide it, because real backups without a version already exist.
**Proposed rule**: The version is checked before the records. A file newer than the app is refused,
changes nothing, and gets a message asking the user to update. Every version ever released still
imports, including files made before the version existed. For data an older file does not carry, the
brief says whether the device's own data is kept or removed.
**Evidence**: Pantry Planner, `docs/features/fix-backup-categories.md`, 2026-12-23
**Generalization test**: Any app with a file backup meets older files after its first format change,
and newer files when two devices run different versions.
**Status**: open
