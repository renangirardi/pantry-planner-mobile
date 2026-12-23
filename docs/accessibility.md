# Accessibility

Baseline: WCAG AA, as the UX/Frontend Guild defines it (`guilds/ux-frontend.md`).
**The app does not meet it, and no conformance is claimed.** The work is planned as
**accessibility-baseline** in the [backlog](feature-backlog.md), before the Play Store release.

## Known gaps

As of 2026-12-22, from reading the code; nothing was measured on a device.

- **Almost no accessibility properties.** Only the unsaved notice of shopping mode sets any
  (`components/ShopModeSave/UnsavedNotice/`, 2026-12-23), so icon-only
  buttons have no name, inputs are not linked to their labels, and checked or busy states
  are not announced. React Native announces disabled buttons by itself.
- **Contrast below 4.5:1**, computed from the Tailwind default colors:

  | Text on background | Ratio |
  |---|---|
  | white on `yellow-600` | 2.94 |
  | white on `green-600` | 3.30 |
  | white on `orange-600` | 3.56 |
  | white on `teal-600` | 3.74 |
  | `zinc-500` on `zinc-900` | 3.67 |
  | `zinc-600` on `zinc-900` | 2.29 |

- **Touch targets under 48 px**, for example the close, back and remove icon buttons (icon plus
  `p-2` padding, estimated from the code).

## Automated audit

No tool gives a score for a native app (`guilds/stack/ui.md`), so there is no score history.

| Date | Score | Screens covered | Screens not audited |
|---|---|---|---|
| none | none | none | all |

## Manual checks

TalkBack and the largest system font size have never been tried.

| Date | What was tested | Tool | Outcome |
|---|---|---|---|
| none | | | |
