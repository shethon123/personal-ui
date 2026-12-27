# Installation and distribution: open issues

A maintained backlog: only unresolved issues are listed, with maintenance notes in a second table. When a fix is verified,
remove its row and update the guides that describe the old behavior. When the last one is resolved, delete this file and its
line under "Known gaps" in `docs/design/system.md`.

First recorded on 2026-12-27, by following `docs/ai-integration.md` in fresh projects (shadcn 4.24.1) and in copies of the
Electron starter, and reproduced with real installs. Numbers are stable, and a removed one is not used again: tests and guides
refer to them.

The work was split in four phases, all done. What each had to achieve, and the tests that hold it, is in `docs/roadmap.md`.
What an install protects and what it cannot undo is not an issue but a documented limit: `docs/ai-integration.md`, "What an
install changes". Next: row 22, then 19 and 20.

| # | Issue | What happens | Where |
|---|---|---|---|
| 19 | `data-chart` asks for a newer `recharts` than apps get | It declares `^3.11.3`, but shadcn's own `chart` pins `recharts@3.8.0`, which wins. The catalog is tested with the newer one | `data-chart` in the registry; shadcn's `chart` |

## Maintenance

Found during this work. None affects what an app gets, and none is part of a phase.

| # | Note | Details | Where |
|---|---|---|---|
| 20 | A flaky browser test | "copy-button: says Copied only after the clipboard took the exact text, without moving, and then goes back" fails now and then: the button is 92 px wide after the click and 92.625 px before it, so the exact comparison of the two boxes fails. It also failed once in 11 runs of the code from before phase 2. The cause is not known; perhaps the font arrives between the two measurements. More likely on a busy machine, where the other copy-button tests can also run out of time: do not run it beside `test:install`. Until it is, run it again before you suspect your change, and do not loosen the comparison without finding out | `tests/browser/copy-and-filters.test.ts` |
| 21 | The CLI has grown large | Phase 2 took `scripts/ui.mjs` from about 1,000 to about 1,750 lines (1,800 after phase 4), most of it for safe installs. It is one file so that `shadcn add @personal-ui/ui-cli` can deliver it without dependencies. A possible later improvement: write it as modules and build the one file from them. Not urgent, and not to be mixed with a fix | `scripts/ui.mjs`, and its copy in the starter |
| 22 | Seven catalog pages are empty. **Next** | `#/catalog/items/` of chart, context-menu, dropdown-menu, scroll-area, skeleton, sonner and table: `controlsFor` reads `item.api`, which primitives do not have, when their story lists no controls. Older than phase 2. The browser tests do not open these pages | `src/catalog/app/ComponentStage.tsx` |
