## Proposal: `mocks/` waits for the first feature that uses the dependency

**Guild**: Architecture (`guilds/architecture/external-dependencies.md`)
**Context**: The annex expects `mocks/` and `docs/integration-contract.md` as soon as Herald flags
an unbuilt dependency. In an adopted app that already runs without it, `mocks/` would be empty.
**Proposed rule**: When no built feature uses the dependency yet, only the contract's skeleton is
written. `mocks/` is created by the first feature that calls the dependency.
**Evidence**: Pantry Planner adoption, 2026-12-22: the server is needed only by the future
`shared-lists`; the app has no network call.
**Generalization test**: Any project can plan a dependency for a later feature while its current
features run without it, whatever its type or stack.
**Status**: open
