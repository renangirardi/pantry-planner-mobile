# Feature Brief: fix-dropped-rows

## Title
Saving a market or an item never discards a row the user filled in

## Context
The Quest Brief asks for markets with their aisles and items the user can rely on. Today a
half-filled aisle or location disappears on save, under a success message.

Likely modules: `components/MarketForm/`, `components/ItemForm/` and `utils/shopping-helpers.ts`.

Why it happens (found by reading the code, not reproduced):

- The market form keeps only aisles with a name. An aisle with a number and no name is dropped.
- The item form keeps only locations with a market and an aisle. A location with only a market is
  dropped. If that market has no aisles, the location can never be completed.

## Scope
**Aisles, in the market form.** A name is required, and the user can always type one:

| Name | Number | On save |
|---|---|---|
| filled | filled or blank | stored, as today |
| blank | filled | **save refused**, with a message (today: dropped) |
| blank | blank | dropped without a message, as today |

"Blank" means empty or only spaces. A refused save stores nothing, stays on the form and keeps
everything typed. It shows one `customError` toast: title "Validation Error", text
"Name aisle 5, or remove it.", where 5 is the trimmed number of the first such row on screen.

**Locations, in the item form.** The aisle becomes optional, because it cannot always be chosen:

| Market | Aisle | On save |
|---|---|---|
| chosen | chosen | stored, as today |
| chosen | none | **stored** as `{ marketId, aisleId: '' }` (today: dropped) |
| none | any | dropped without a message, as today |

- Reopening the item shows that location with its market and "Select an aisle...", so the user can
  complete it later.
- "Chosen" is judged by the stored id, never by the label on screen.

**Shopping mode.** An item whose location in the list's market has no aisle is in "Other Items", as
the grouping already does. If the item has several locations in that market, the first **with an
aisle** decides its place: one whose aisle still exists in the market. Today the first location
decides, so one that is now kept could otherwise move the item out of its aisle.

These rules apply to create and edit, on the screens and in the shortcut windows.

**Data contract**: `ItemLocation.aisleId` may be `''`, meaning "aisle not chosen". The type and the
backup check already accept it. `docs/architecture.md`, "Data model", is updated in the same change.

## Out of scope
- **fix-blank-names**: owns market and item names made only of spaces.
- **fix-item-name-error**: owns the "handleSubmit" title of the missing item name.
- **fix-aisle-order**: owns which aisle numbers are accepted and how they are ordered.
- **fix-false-save-success**, **fix-late-save-navigation**, **fix-nested-market-option**: own what
  happens when a record is gone, a save ends late, or a window closes unsaved.
- **fix-picker-loading-text**: owns "No options available." while options are being read.
- **localization**, **accessibility-baseline**: own translating and announcing the message.
- Warning when the user leaves a form without saving, inline errors next to a field, adding an aisle
  from the item form, and stopping two locations in the same market.
- Repairing locations or items that refer to a deleted market or aisle.
- Recovering rows dropped by earlier saves: they were never stored.

## Acceptance criteria
Stored (`seedAll`): the markets Corner (aisle Dairy, number 7) and Depot (aisle Frozen, number 9),
the categories Fridge and Shelf, the item Milk (in Corner, Dairy).

1. **A new market with an unnamed aisle is refused.** The user types the name "Newmart" and the
   aisle number "5", and leaves the aisle name empty or types only spaces. "Create Market" shows
   only the toast "Validation Error" / "Name aisle 5, or remove it.". The stored markets are
   unchanged, and the form stays open with "Newmart" and "5". After the user names the aisle
   "Bakery", saving stores it with number "5".
2. **Editing a market follows the same rule.** In Corner, the user clears "Dairy" and leaves "7".
   "Update Market" shows "Name aisle 7, or remove it." and Corner is stored as before. After the
   user removes the row, saving succeeds and Corner has no aisles.
3. **Rows with nothing in them are still dropped, with no error.** A market saved with one filled
   aisle and one blank row stores only the filled aisle. An item saved with a blank location row
   stores no location. Each save shows only its success toast.
4. **A location without an aisle is stored and shown again.** In each case the item is stored with
   the market's id and `aisleId: ''`, the only toast is the success one, and reopening the item
   shows the market and "Select an aisle...":
   - a new item with the market Depot and no aisle chosen;
   - a new item with a market that has no aisles;
   - Milk, after its market is changed from Corner to Depot and no aisle is chosen.
5. **Shopping mode places the item by its aisle, if it has one.** For a list with the market Depot:
   - an item whose only location is Depot without an aisle is in "Other Items";
   - an item with two Depot locations, one without an aisle and one in Frozen, is in
     "Aisle 9 - Frozen", in both orders;
   - the same holds when the other Depot location refers to an aisle that no longer exists.
6. **Shortcut windows follow the same rules.**
   - In the market window of the item form, an aisle with number "5" and no name is refused as in
     criterion 1. The window stays open, and the item form keeps its typed name.
   - In the item window of the list form, an item with Depot and no aisle is created with that
     location, and the window closes.

**Existing tests that change: none.** `app/edit-return.test.tsx:89` ("shows a market without the
blank aisle rows its save dropped") adds a row and types nothing in it, so criterion 3 keeps it.
If an existing test fails, the code is wrong, not the test.

### Existing code and its tests
The project was adopted, so this is what the tests cover today, from reading them:

- **Covered**:
  - a complete location is stored by both ids (`app/create-new-forms.test.tsx`,
    `app/form-pickers-load.test.tsx`);
  - a blank aisle row is dropped on update (`app/edit-return.test.tsx`), and a market with no aisles
    opens with one blank row (`app/markets/[id]/index.test.tsx`);
  - ids are kept when the pickers cannot be read (`app/unreadable-edit-screens.test.tsx`);
  - an item with no location is in "Other Items" (`app/shop-now-screen.test.tsx`).
- **Not covered, to characterize first**:
  - a blank aisle row is dropped on create, and a blank location row on create and update;
  - an aisle with a name and no number is stored;
  - removing an aisle row or a location row, then saving, stores the others unchanged;
  - saving a market with no name shows "Market name is required." and stores nothing;
  - choosing another market for a location clears its aisle on the form;
  - in shopping mode, a stored location with `aisleId: ''`, or with an aisle that no longer exists,
    puts the item in "Other Items";
  - with two locations in one market that both have an aisle, the first decides.
- **Not covered, and not to be pinned**: the silent drop of a half-filled row, and a first location
  without an aisle hiding a later one that has it. These are the defects, so criteria 1, 2, 4, 5
  and 6 are their first tests, seen failing before the fix where they fail today.

## Edge cases
- **Several unnamed aisles**: one toast, for the first on screen. The next save reports the next.
- **No market name and an unnamed aisle**: only "Market name is required.", as today. The aisles
  are checked after it.
- **A stored aisle with both fields cleared** counts as a blank row and is dropped, as today. The
  user emptied it on purpose. Items that used it go to "Other Items".
- **An aisle number stored as a number, or missing** (an imported backup): 5 counts as filled, and a
  missing number as blank. Neither crashes the save.
- **An imported market already has an aisle with a number and no name**: it opens as today, and its
  next save is refused until the aisle is named or removed.
- **A location whose market or aisle was deleted elsewhere**: its label is blank, but its ids are
  set, so an edit of the item keeps it, as today.
- **The markets cannot be read**: labels are blank and the aisle picker is empty. Stored ids are
  kept, and a location with a market and no aisle is stored. The save is not refused.
- **An imported location with an aisle and no market**: dropped, as today. The form cannot make one.
- **Two locations in one market, neither with an aisle**: both are stored, and the item appears once
  in "Other Items".
- **Export and import** keep a location with `aisleId: ''`.

## Open questions / assumptions
Decided by the developer on 2026-12-29, at the characterization Checkpoint: in shopping mode, a
location whose aisle was deleted does not count as having one, so a later valid one decides. Set
aside: only an empty aisle is skipped.

The developer chose this feature because the app discards what the user typed without warning. They
did not state the behavior they want, so these are proposals to confirm at the Checkpoint:

- **A location without an aisle is stored, not refused.** Nothing is lost, a market with no aisles
  is no longer a dead end, and the Quest Brief already puts items with no aisle in "Other Items".
  The cost is that a forgotten aisle gives no warning when saving. Set aside:
  - refuse the save, as for aisles. The user would have to remove the location, or leave the form
    and lose the item, whenever the market has no aisles;
  - refuse only if the market has aisles. That depends on a read that can fail;
  - store it and also show a notice.
- **An aisle without a name is refused, not stored.** Set aside: store it, which would show a blank
  option in the aisle picker and "Aisle 5 - " in shopping mode; or drop it and say so, which still
  loses the number.
- **Rows with nothing in them are dropped without a message**, because nothing is lost and the
  market form starts with one. Set aside: refuse them too.
- **The message is a toast that names the aisle number**, like the form's other errors. Set aside:
  an inline error next to the field, which no form has today.
- **Kept as one feature.** The market and item parts could ship separately, which is a signal to
  split. Both are small and fix the same defect, and one pass fits them. Set aside: two slices,
  `fix-dropped-aisles` and `fix-dropped-locations`.
