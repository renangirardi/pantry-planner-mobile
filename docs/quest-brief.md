# Quest Brief

Adopted project: the code existed before this Brief, and what exists today is v1.

## Title

Pantry Planner

## Type

mobile

Single-user today. Shared shopping lists must exist before the Play Store release.

## Problem / motivation

Supermarket trips take longer than they need to when the shopping list ignores the store's layout.
Pantry Planner puts the items of a list in the order they appear along the aisles of the chosen
market. It is first for the developer's own use, with a public Play Store release planned later.

## Scope

An Android app for planning and doing supermarket shopping:

- Record items, categories, and markets with their aisles.
- Build shopping lists and follow them at the market in aisle order.
- Keep the user's data safe through backup and restore.
- Later: track stock at home, use the app in Portuguese or English, and share a list with
  invited people.
- Release on the Play Store once list sharing is ready.

Constraints:

- Android, distributed through the Play Store.
- The app keeps working without internet at the market; shared data syncs later.
- An account is needed only to share a list. Individual use stays without login.
- Existing stack: Expo 54, React Native, TypeScript, NativeWind, Expo Router.

Dependency not yet built: shared lists need a server and a way to identify users. Neither exists;
all data is stored on the device today. The technology is not chosen here: that is Loremaster's
decision, and this is the starting point for `docs/integration-contract.md`.

## Out of scope

Firm non-goals, stated by the developer:

- Online ordering, payment, delivery, or integration with supermarkets.
- Social features beyond sharing a list with invited people, such as public profiles or chat.

Maybe later. Not planned or approved, and not ruled out:

- Prices, totals, and comparison between markets.
- Recipes or meal planning.
- Barcode scanning.
- Market aisle maps shared publicly between users.
- Ads, a subscription, or a paid version.
- iOS or web version.

## Acceptance criteria

Approved by the developer. They describe the target, not the current state.

1. In shopping mode, items appear in the aisle order of the chosen market.
2. Checked items stay checked after closing and reopening the app.
3. A backup restored on another device recovers all data, including categories.
4. The whole interface is available in Portuguese and English.
5. Before the Play Store release, two people can see and use the same list.

## Open questions / assumptions

Type: no conflict. `.guildhall-lock.json` says `mobile`, matching the code and the developer.

Known gaps against the criteria, found by reading the code and not by running the app. Each has a
`planned` fix in `docs/feature-backlog.md`:

- Criterion 1: aisle numbers that are not plain numbers, such as "A1", are not ordered.
- Criterion 2: check-offs can be lost after using the Add window in shopping mode.
- Criterion 3: with no items stored, the next launch writes the starter categories over restored
  ones (**fix-reseed-overwrite**).

Assumptions, for the developer to correct:

- Criterion 4 is treated as required. The developer first said "if possible", then approved it.
- The stack comes from the code. It was shown to the developer and not corrected.
- Items with no aisle in the chosen market stay in a final "Other Items" group, as today.

Questions to settle when the feature is forged:

- Sharing: can invited people edit the list or only check items off? What happens when two people
  change the same list while offline? Do guests see the owner's items, markets and aisles?
- Sharing is probably too large for one Artificer pass and may need slicing.
- Language: does the app follow the phone's language, offer a setting, or both? Are the starter
  items and categories translated too?

Leftovers not yet discussed with the developer, with no backlog entry:

- `expo-secure-store` is installed and configured but unused.
- `Category.number` is declared in `interfaces/Category.ts`, but no use of it was found.
