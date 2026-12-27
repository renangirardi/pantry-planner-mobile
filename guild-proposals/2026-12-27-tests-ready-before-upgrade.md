## Proposal: Make the tests ready before an upgrade that changes the test API

**Guild**: Testing/QA
**Context**: Expo SDK 58 needs a test library whose main calls became async. In a trial of both
together, 499 of 863 tests failed, and API changes could not be told from real behavior changes.
**Proposed rule**: When an upgrade also changes the API the tests use, first edit the tests, on the
old platform, into a form that works there and is expected to work on the new one. No assertion
changes and the suite stays green. Upgrade in a separate feature. If no such form exists, say so in
the Brief.
**Evidence**: Pantry Planner, `/quest-forge async-ready-tests`, 2026-12-27. The benefit is not
proven yet: check it when `upgrade-expo-sdk` is forged.
**Generalization test**: any project whose test library is tied to its framework's version can meet
this, whatever the stack: a green suite on the old platform proves the test edits are neutral.
**Status**: open
