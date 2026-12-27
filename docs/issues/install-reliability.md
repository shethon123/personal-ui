# Installation and distribution: open issues

A maintained backlog: only unresolved issues are listed, with maintenance notes in a second table. When a fix is verified,
remove its row and update the guides that describe the old behavior. When the last one is resolved, delete this file and its
line under "Known gaps" in `docs/design/system.md`.

First recorded on 2026-12-27, by following `docs/ai-integration.md` in fresh projects (shadcn 4.24.1) and in copies of the
Electron starter, and reproduced with real installs. Numbers are stable, and a removed one is not used again: tests and guides
refer to them.

The work was split in four phases, all done. What each had to achieve, and the tests that hold it, is in `docs/roadmap.md`.
What an install protects and what it cannot undo is not an issue but a documented limit: `docs/ai-integration.md`, "What an
install changes".

No issue is open. One maintenance note is, and it is deferred on purpose.

## Maintenance

Found during this work. None affects what an app gets, and none is part of a phase.

| # | Note | Details | Where |
|---|---|---|---|
| 21 | The CLI has grown large. **Deferred** | Phase 2 took `scripts/ui.mjs` from about 1,000 to about 1,750 lines (1,800 after phase 4), most of it for safe installs. It is one file so that `shadcn add @personal-ui/ui-cli` can deliver it without dependencies. A possible later improvement: write it as modules and build the one file from them. Not urgent, and not to be mixed with a fix | `scripts/ui.mjs`, and its copy in the starter |
