## Proposal: Ignore ids of deleted records, but only after a good read

**Guild**: Data (and Product/Ideation, "Data and surfaces shared between features")
**Context**: Shopping lists store item ids with no integrity check. Deleting an item left its id in
the lists, where it was counted but not shown, so a list could never be completed. The deletion
policies on offer (block, cascade, soft-delete) say nothing about ids that already dangle, in stored
data or in an imported file.
**Proposed rule**: When stored data can hold ids of records that no longer exist, every reader
applies the same test: what is not shown is not counted. An id is treated as deleted only if the
collection it points to was read successfully. After a failed read, nothing is treated as deleted,
and no id is removed. A Brief that chooses a deletion policy also says what happens to ids that
already dangle.
**Evidence**: Pantry Planner, `/quest-forge fix-deleted-item-refs`, 2026-12-29 (found by reading the
code; Brief written, not built yet)
**Generalization test**: Yes. Any app that stores ids without foreign keys, or imports files, meets
this: playlists, carts, tags, assignees, bookmarks.
**Status**: open
