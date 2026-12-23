# Feature Brief: fix-stale-edit-forms

## Title

Edit screens always open with the record as it is stored now

## Context

The Quest Brief promises to keep the user's data safe and that checked items stay checked. Today,
reopening an edit screen can show an old copy of the record, and saving it erases newer changes.

Likely modules: `app/shopping-list/[id]/`, `app/markets/[id]/`, `app/pantry-items/[id]/`,
`app/categories/[id]/` and `eslint.config.js`. The four forms in `components/` may not need to
change.

Why it happens, from reading the code:

- The drawer keeps screens mounted, and the edit screens load only when the id changes.
- Each form copies the record into its own state once, when it is created, and is keyed by record
  id. Reloading the record alone would keep the old name, items, aisles or locations on screen.
- Lists lose check-offs in daily use (reproduced). The other three share the cause: abandoned edits
  come back, and data restored from a backup (items and markets) can be overwritten.

## Scope

- Each time one of the four edit screens gains navigation focus, it reads its record again and the
  form starts from that stored record.
- "Gains focus" means arriving from another screen. The screen does not reload while it stays
  focused: not when typing, opening a dialog, picker, shortcut window or the drawer menu, or when
  the app goes to the background and returns.
- Edits left unsaved when the user goes to another screen are discarded, with no warning. The
  create-new screens already work this way.
- Until the new read finishes, the screen shows its loading indicator and no form.
- If the record no longer exists, or the read fails, no form is shown, so an old copy cannot be
  saved.
- The lint rule `react-hooks/exhaustive-deps` is turned on for the whole project except the
  five files that break it today outside this fix: the four list screens and shopping mode. They
  are listed by name in `eslint.config.js`. The four edit screens comply.

Must not change:

- Saving a list from its edit screen keeps its `checkedItemsIds` and `createdAt`.
- A successful save shows its toast and returns to that record type's list screen.
- A failed save shows its error toast and keeps the form open with what was typed.
- Pickers show current markets, categories and items, including one just created in a shortcut
  window, without closing the form.
- Create-new screens start empty on each visit.
- List screens and shopping mode reload on focus, and list screens also reload when their `status`
  parameter changes, for example after duplicating a list.

## Out of scope

- A warning before leaving with unsaved edits, or saving drafts.
- Picker data (markets, categories, items): the forms already reload it on focus.
- Create-new screens: they already reset on focus, so they do not have this defect.
- Fixing the lint cases outside the four edit screens. The list screens depend on `status` on
  purpose, and removing it to satisfy the rule would stop them refreshing.
- **fix-lost-check-offs**, **fix-silent-save-errors**, **fix-list-without-items**: they own how
  shopping mode saves. This feature owns only what the edit screens load.
- **fix-storage-read-failure**: owns telling a failed storage read from an empty one. Until then,
  such a failure shows "not found" here, which is safe because there is no form to save.
- **fix-removed-item-checks**: owns what happens to the check of an item removed from a list.
- **fix-dropped-rows**, **fix-blank-names**, **fix-item-name-error**: own form validation.
- **fix-second-delete-refresh**: owns the refresh of list screens after a delete.
- **durable-storage**: owns the storage engine and record timestamps.

## Acceptance criteria

"Each edit screen" means list, market, item and category: the criterion is tested on all four.
"Leave" and "return" mean the screen loses and regains navigation focus while still mounted.

1. **Check-offs survive.** A list has items i1 and i2 and nothing checked. The user opens it for
   editing, leaves, checks i1 in shopping mode, returns to the edit screen and presses
   "Update List". The stored `checkedItemsIds` is `["i1"]`.
2. **Returning shows the stored record.** On each edit screen, the user opens a record, types a new
   name without saving, and leaves. The stored record then changes: its name and, where it has
   them, its other fields (list: market, items and quantities; market: aisles; item: brand,
   category and locations). On returning to the same record, the form shows the stored values,
   not the typed or the earlier ones. Pressing the update button leaves the stored values as they
   were.
3. **Nothing is lost while the screen stays focused.** On each edit screen, a typed, unsaved name
   is still there after the app goes to the background and returns, and the record is not read
   again. On the list and item screens it is also still there after creating a market in the
   shortcut window, and the new market can then be selected.
4. **No old form while reading or when the record is gone.** On each edit screen, on returning, the
   update and delete buttons are absent until the read finishes. If the record was deleted
   meanwhile, the screen then shows its "not found" text and no form.
5. **A failed reload offers nothing to save.** On each edit screen, if reading the record throws on
   returning, the existing error toast appears, the screen goes back as it does today, and no form
   with the earlier copy is shown.
6. **The lint rule is on.** `react-hooks/exhaustive-deps` is active at `error` level in
   `eslint.config.js`, off only for the four list screens and shopping mode, by file name.
   `npm run lint` passes, and neither `eslint-suppressions.json` nor an inline comment suppresses
   the rule. This is checked with ESLint, not with Jest.

No existing test covers these screens, so no existing assertion changes.

## Edge cases

- Opening record A, leaving, then opening record B: A's form never appears under B's id.
- Two reads overlap, for example A then B, or a quick leave and return: only the result for the
  latest visit is used, even if an earlier read finishes last.
- A read that finishes after the user left shows no toast and does not navigate.
- Leaving and returning when nothing changed: the form shows the same stored values.
- Returning right after a save shows the saved record. For a market, aisles come back in stored
  order and the blank rows that were dropped are gone.
- A market stored with no aisles still opens with one blank aisle row.
- An open delete dialog or picker is closed after leaving and returning.
- If the record is read again but the form is not rebuilt, criterion 1 passes while names and items
  stay old. Criterion 2 exists to catch that.

## Open questions / assumptions

Confirmed by the developer at the Checkpoint of 2026-12-23:

1. **Unsaved edits are discarded on leaving.** Today they are still there on returning to the same
   record. Set aside: warn before leaving (new behavior, could be its own entry), or keep the draft
   (the draft could overwrite newer data).
2. **The lint rule is on except in five named files.** Each leaves the list when it is fixed. The
   baseline cannot take them: entries are only added during `/quest-adopt`. Set aside: fixing all
   9 here, which touches shopping mode and the list screens and risks their refresh; or a separate
   entry, which delays the check that would have caught this defect.

Assumptions:

- The 9 cases are the four edit screens, the four list screens and shopping mode, one each
  (confirmed with ESLint on 2026-12-23).
- If Android closes the app in the background, unsaved edits are lost, as today.
- The feature stays whole: the four screens share one cause and one fix, and it needs six criteria
  and at most one new shared module. The lint rule could ship alone, but `docs/conformance.md`
  row 29 already assigns it here.
