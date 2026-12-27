## Proposal: A test that already passes before a fix is shown to fail by a temporary break

**Guild**: Testing/QA
**Context**: In fix-overlapping-picker-loads, several criteria and edge cases already held with the
old code, so running their tests against it proved nothing. Each was proven by breaking the new
code on purpose (a stricter rule, a shared rule, a missing condition), seeing the test fail, and
restoring the source. Some tests were guarded twice and needed both guards removed.
**Proposed rule**: A new test that passes against the code from before the change is seen failing
once against a targeted temporary break of the code it protects. The source is restored exactly,
and the report names the break.
**Evidence**: Pantry Planner, 2026-12-27.
**Generalization test**: Any project whose bug fix must preserve behavior that already worked has
tests that pass before and after, and a test never seen failing may assert nothing.
**Status**: open
