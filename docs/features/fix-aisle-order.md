# Feature Brief: fix-aisle-order

## Title
Shopping mode puts aisles such as "A1" and "10A" in their natural order

## Context
The Quest Brief's first criterion is that items appear in the aisle order of the chosen market. The
market form accepts any text as an aisle number, but shopping mode orders only plain numbers.

Likely module: `utils/shopping-helpers.ts` only.

Why it happens (found by reading the code, not reproduced): `groupItemsForShopping` sorts by
`Number(aisle.number) || 0`. "A1", "10A" and a blank number all count as 0, so they come before
aisle 1, in the order their first items appear in the pantry.

## Scope
In shopping mode, for a list with a market, the sections follow this order:

1. **Aisles that start with a number**, by that number: 2, 10, 11. With the same number, the one
   with nothing after it comes first, then the rest in natural order: 10, 10A, 10B, 11.
2. **Aisles that start with anything else**, in natural order, where digits inside the text count as
   numbers: A1, A2, A10, B1.
3. **Aisles with a blank number**: empty, only spaces, or missing.
4. **"Other Items"**, always last.

How a number is read, for ordering only:

| Case | Rule | Example |
|---|---|---|
| Upper and lower case | the same | "a2" is between "A1" and "A10" |
| Spaces around it | ignored | " 3 " is 3 |
| Spaces after the number or letter | ignored | "10 A" is "10A", "A 1" is "A1" |
| Leading zeros | ignored | "02" is 2, "A01" is "A1" |
| Decimals with a point, negatives | by value, as today | -1, 0, 1.25, 1.5, 2 |

**Ties**: aisles that count as the same number ("7" and "7", "A1" and "a1", "2" and "02") stay
separate sections. As today, the one whose item comes first in the pantry order goes first.

Section titles keep showing the number as it was typed. Nothing stored changes, so existing markets
are fixed without being edited. Which aisle an item belongs to stays as **fix-dropped-rows** left
it, and so does the order of the items inside a section.

`docs/architecture.md`, "Other entries", drops its **fix-aisle-order** risk in the same change.

## Out of scope
- **The aisle lists of the market form and the item form.** `services/market-service.ts` already
  sorts them in natural order, so "A1", "A2", "A10" are right there. That order is also the one
  written back on the next save, so changing it would rewrite stored data.
- Restricting or correcting what can be typed as an aisle number, and warning about repeated ones.
- Letting the user choose the order by hand, or walk the market from the last aisle to the first.
- The section title of an aisle with a blank number, "Aisle  - Bakery" (see "Open questions").
- Lists without a market: they stay grouped by category, in alphabetical order.
- **localization**: owns translating the "Aisle" and "Other Items" titles.
- **fix-blank-names**: owns names made only of spaces.

## Acceptance criteria
Each criterion uses one market and a list with one item in each aisle, unless it says otherwise.
The item names must not already be in the expected order, or the test could pass by accident.

1. **Mixed numbers follow the natural order.** Aisles numbered "B1", "10A", "A10", "2", "A1", "11",
   "A2" and "10" appear as 2, 10, 10A, 11, A1, A2, A10, B1. The shopping mode screen shows its
   section titles in that order.
2. **Plain numbers keep today's order.** "10", "2", "1.5", "0", "1.25" and "-1" appear as -1, 0,
   1.25, 1.5, 2, 10.
3. **Case, spaces and leading zeros do not matter.** "A10", "a2" and " A1 " appear as " A1 ", "a2",
   "A10". "10", "02" and " 3 " appear as "02", " 3 ", "10". "11", "10 A" and "10" appear as "10",
   "10 A", "11". Each title shows the number as stored.
4. **Blank numbers come after the other aisles.** Aisles numbered "", "A1", "  " and "3", and an
   item with no aisle, appear as: 3, A1, the two blank ones, "Other Items".
5. **"Other Items" is last, whatever the numbers.** With aisles "10000" and "Z99" and an item with
   no aisle, the order is 10000, Z99, "Other Items".
6. **Ties stay separate and keep today's order.** Two aisles numbered "7", Dairy and Bakery, are two
   sections, each with its own items. Dairy is first when its item comes first in the items passed
   in, and Bakery is first when its item does. The same holds for "A1" and "a1".

**Existing tests that change: none.** No test asserts `aisleNumber` or the order of two aisles in
shopping mode. `services/record-services.test.ts:138` asserts the order the service returns, which
is out of scope. If an existing test fails, the code is wrong, not the test.

### Existing code and its tests
- **Covered**: which aisle an item belongs to (`utils/shopping-helpers.test.ts`); the titles
  "Aisle 7 - Dairy" and "Other Items" are shown, and a list with no market is grouped by category
  (`app/shop-now-screen.test.tsx`).
- **Not covered, to characterize first**: criterion 2; criterion 6 for "7" and "7"; "Other Items"
  after an aisle numbered "10000"; items sorted by name inside a section; categories in
  alphabetical order with "Other Items" last.
- **Not covered, and not to be pinned**: lettered and blank numbers counting as 0. This is the
  defect, so criteria 1, 3 and 4 are its first tests, seen failing before the fix.

## Edge cases
- **A number stored as a number, or as null or missing** (an imported backup): 5 is the same as "5",
  and null or missing is blank. Neither crashes.
- **Ranges and commas**: "10-12" and "10,5" start with 10, so they go after "10" and before "11".
- **Two numbers with a space between them**: "10 5" starts with 10, so it goes after "10" and before
  "11". It is not 105. Added at the Warden Checkpoint, 2026-12-29. After a letter the space is
  still ignored, so "A10 5" is read as "A105": accepted by the developer the same day.
- **A leading plus sign**: "+3" is 3, as today. Added at the Warden Checkpoint, 2026-12-29.
- **Text such as "1E3"** is 1 followed by "E3". Today it counts as 1000.
- **Text that starts with a symbol or a word**, such as "#5" or "Aisle 5", goes with the lettered
  aisles. Only that it comes after the numbers and before the blank ones is promised.
- **Aisles with no item from the list** have no section, as today.
- **`ShoppingSection.aisleNumber`** is read only by the sort itself. "Other Items" is last because
  it is added after sorting, not because of its 9999. The field may be changed or removed.
- **On the phone**, text comparison comes from Android, not from Node as in the tests. The service
  already relies on the same comparison. Check criterion 1 once on a device or emulator.

## Open questions / assumptions
Proposals to confirm at the Checkpoint:

- **Numbered aisles come before lettered ones.** It matches the form lists. Set aside: lettered
  first, which is what happens today, by accident.
- **"10A" goes between "10" and "11"**, not with the lettered aisles, because it is probably next to
  aisle 10. Set aside: all plain numbers first, then "10A".
- **Aisles with a blank number go after the others, before "Other Items"**, because their place is
  unknown. This changes what happens today: they come first, before aisle 1. The form lists still
  show them first. Set aside: keep them first.
- **Ties keep today's order.** The cost is that adding an item to the list can swap two aisles with
  the same number. Set aside: order them by aisle name, which is steadier but changes the order of
  some markets that use only plain numbers.
- **The title of an aisle with a blank number is left as it is**, "Aisle  - Bakery", or
  "Aisle null - Bakery" for an imported null. No backlog entry covers it. Recommended: add one.
  Set aside: show only the aisle name, in this feature.
- **The Quest Brief's "Known gap" about criterion 1** stops being true with this feature.
  Recommended: remove it when the feature is done. The Quest Brief was not edited here.
