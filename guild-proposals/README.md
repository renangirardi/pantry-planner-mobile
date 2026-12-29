# Guild proposals

Candidate Guild rules found while building this Quest: a decision
that would apply the same way to five unrelated Quests. Rules:
`guilds/ai-agents/proposals-and-gaps.md`, "How the two logs are
stored" and "Logging a `guild-proposals/` entry".

- One file per entry, `YYYY-MM-DD-short-title.md`, at most 80 lines.
- Add its line under "Open entries" in the same step.
- Resolved entries move to `archive/` and leave the index.

Entry format:

    ## Proposal: <title>

    **Guild**: <affected Guild>
    **Context**: <what prompted it>
    **Proposed rule**: <the rule itself>
    **Evidence**: <Quest and date>
    **Generalization test**: <why it applies to other Quests>
    **Status**: open

## Open entries

Format: `- [Title](file.md) — <Guild> — <Quest, date>`

- [Record defects of adopted behavior as planned fixes](2026-12-22-adopted-defects-in-backlog.md)
  — Product/Ideation — Pantry Planner, 2026-12-22
- [A failed read is never returned as "no data"](2026-12-22-failed-read-is-not-empty.md)
  — Data — Pantry Planner, 2026-12-22
- [`mocks/` waits for the first feature that uses it](2026-12-22-mocks-wait-for-first-use.md)
  — Architecture — Pantry Planner, 2026-12-22

- [Audit findings at adoption are a deviation row](2026-12-22-audit-findings-at-adoption.md)
  — Security — Pantry Planner, 2026-12-22
- [An edit form starts from the stored record](2026-12-23-edit-form-starts-from-stored-record.md)
  — UX/Frontend — Pantry Planner, 2026-12-23
- [A new error needs a check of every caller](2026-12-23-new-error-needs-caller-check.md)
  — Product/Ideation — Pantry Planner, 2026-12-23
- [Say what an import does with each backup version](2026-12-23-backup-file-version-rules.md)
  — Data — Pantry Planner, 2026-12-23
- [An all-or-nothing test fails each write position](2026-12-23-atomicity-test-fails-each-write.md)
  — Testing/QA — Pantry Planner, 2026-12-23
- [Say what a refused save shows](2026-12-23-refused-save-after-screen-change.md)
  — UX/Frontend — Pantry Planner, 2026-12-23
- [Saves that rewrite a whole collection run in order](2026-12-24-ordered-collection-saves.md)
  — Data — Pantry Planner, 2026-12-24
- [Only the latest load changes the screen](2026-12-25-only-latest-load-counts.md)
  — UX/Frontend — Pantry Planner, 2026-12-25
- [Break the code to prove a test that already passes](2026-12-27-break-tests-that-already-pass.md)
  — Testing/QA — Pantry Planner, 2026-12-27
- [Make the tests ready before an upgrade](2026-12-27-tests-ready-before-upgrade.md)
  — Testing/QA — Pantry Planner, 2026-12-27
- [Check what a removed package was configuring](2026-12-27-removed-package-native-config.md)
  — Architecture — Pantry Planner, 2026-12-27
- [A save never drops input without saying so](2026-12-29-save-never-drops-input.md)
  — UX/Frontend — Pantry Planner, 2026-12-29
- [An update that finds no record is an error](2026-12-29-update-of-missing-record-is-error.md)
  — Data — Pantry Planner, 2026-12-29
- [A late action does not move a user who left](2026-12-29-late-action-does-not-move-user.md)
  — UX/Frontend — Pantry Planner, 2026-12-29
- [Count only the marks of current members](2026-12-29-count-marks-of-current-members.md)
  — Data — Pantry Planner, 2026-12-29
- [Ignore ids of deleted records, after a good read](2026-12-29-ignore-ids-of-deleted-records.md)
  — Data — Pantry Planner, 2026-12-29
