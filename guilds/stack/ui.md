# Stack profile — UI

> Written at adoption, 2026-12-22, from the installed tools.

## Styling
- NativeWind classes through `className`. Dark theme only
  (`userInterfaceStyle: dark`), portrait only.
- Tailwind reads class names only from `app/` and `components/`
  (`tailwind.config.js`). A class used only in another folder has no effect.
- Never build a class name from parts: Tailwind finds whole names only.
- The Tailwind theme is empty, so there are no tokens of the project's own.
  Area colors are in `AREA_THEMES`, defined three times today.

## Font
The system font of the device. No custom font is loaded.

## Accessibility tools
- Lint rules for React Native accessibility: missing.
- Automated audit score: no tool for a native app, so CI step 11 does not
  apply. That leaves component tests (none yet) and a check by hand.
- Findings and checks: `docs/accessibility.md`.
- By hand on Android: TalkBack, plus the largest system font size.

## Native controls and the UX/Frontend Guild
- Only `components/ShopModeSave/UnsavedNotice/` sets `accessibility*`
  properties today.
- An icon-only `Pressable` needs `accessibilityLabel` and
  `accessibilityRole="button"`.
- A `TextInput` needs `accessibilityLabel`: a `Text` above it is not linked
  to it the way an HTML label is.
- A control that is checked, selected, disabled or busy says so with
  `accessibilityState`.
- A native `Modal` covers the app's `Toast`. A modal that shows messages
  renders its own, as `ContextualShortcutModal` does.
- A native `Modal` needs `onRequestClose` for Android's back button.
