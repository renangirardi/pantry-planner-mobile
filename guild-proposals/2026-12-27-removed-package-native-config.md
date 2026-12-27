## Proposal: Check what a removed package was configuring

**Guild**: Architecture
**Context**: `expo-secure-store` was unused in the code, but its config plugin also set the Android
backup rules. Removing it would have put the user's records in the Google backup, with no test or
visible change.
**Proposed rule**: Before removing a package that has a build plugin or native code, compare the
generated native project with and without it. Report every difference as a decision, even when no
code imports the package.
**Evidence**: Pantry Planner, `/quest-forge upgrade-expo-sdk`, 2026-12-27.
**Generalization test**: any project whose packages can change the build output meets this: mobile
plugins, bundler plugins, framework modules.
**Status**: open
