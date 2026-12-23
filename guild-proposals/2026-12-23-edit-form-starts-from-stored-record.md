## Proposal: An edit form starts from the stored record on every visit

**Guild**: UX/Frontend
**Context**: No Guild says when an edit screen reloads its record, or what happens to unsaved
edits, when the navigator keeps the screen alive between visits.
**Proposed rule**: An edit screen that can outlive a visit reads its record again on each visit and
rebuilds the form from it. It never reloads during a visit, and shows no form until the read ends.
The Feature Brief says whether edits left unsaved are discarded, kept or warned about.
**Evidence**: Pantry Planner, `/quest-forge fix-stale-edit-forms`, 2026-12-23: the drawer keeps
edit screens mounted, so saving a reopened list erased its check-offs (reproduced).
**Generalization test**: Any app with tabs, a drawer or cached pages, and a record that can change
outside its edit form, can overwrite new data with an old copy this way.
**Status**: open
