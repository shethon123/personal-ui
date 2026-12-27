# Installation and distribution: open issues

A maintained backlog: only unresolved issues are listed, with maintenance notes in a second table. When a fix is verified,
remove its row and update the guides that describe the old behavior. When the last one is resolved, delete this file and its
line under "Known gaps" in `docs/design/system.md`.

First recorded on 2026-12-27, by following `docs/ai-integration.md` in fresh projects (shadcn 4.24.1) and in copies of the
Electron starter, and reproduced with real installs. Numbers are stable, and a removed one is not used again: tests and guides
refer to them.

The work is split in phases. Phase 1 is done: a test with real installs (`npm run test:install`), templates that compile in an
app, `color-scheme`, and a pinned shadcn CLI (row 12). Phase 2 is done: safe installs (rows 1 to 4, 9 to 11, 13 to 16). What an
install protects and what it cannot undo is not an issue but a documented limit: `docs/ai-integration.md`, "What an install
changes". Next: phase 3, one owner for each customized file (7, 8, 17); phase 4, the manifest and the starter (5, 6, 18).

| # | Issue | What happens | Where |
|---|---|---|---|
| 5 | The manifest is incomplete | No setup items, and no primitives that came with an item. No content hash, so an install cannot tell a file the app edited from an outdated one: it stops on both, and leaves the check to the reader | `scripts/ui.mjs`, where `install` writes the manifest |
| 6 | The starter has no manifest | `ui report` says "none recorded" although the starter ships catalog items | `starters/electron` |
| 7 | Our `use-mobile` is not distributed | Items bring shadcn's version. In the starter that stops the first install of `data-table`, and `--overwrite` puts back a file that fails lint; in other apps lint fails from the start | `OWN_HOOKS` in `scripts/build-registry.ts` |
| 8 | Our `tabs` is not distributed | `install tabs` gives shadcn's version, without the contrast fix (4.37:1 on `muted`). No catalog item uses `tabs`, so items are not affected | `CUSTOMIZED_PRIMITIVES` in `scripts/build-registry.ts` |
| 17 | `install scroll-area` breaks a strict build | shadcn's file has an unused import, which our copy leaves out. No catalog item uses it | `CUSTOMIZED_PRIMITIVES` in `scripts/build-registry.ts` |
| 18 | `report` is not accurate, and the starter is behind | `report` lists items whose files were deleted, and counts an app's own files in `src/hooks` as ours. The starter's `command-palette` is older than the catalog's 1.1.0, and so are its `theme-provider.tsx` and `density-provider.tsx`; a comment in `desktop-adapter` differs too. So `install app-providers`, among others, stops there on files nobody edited | `scripts/ui.mjs`, `buildReport`; `starters/electron/src/registry` and `src/components` |
| 19 | `data-chart` asks for a newer `recharts` than apps get | It declares `^3.11.3`, but shadcn's own `chart` pins `recharts@3.8.0`, which wins. The catalog is tested with the newer one | `data-chart` in the registry; shadcn's `chart` |

## Maintenance

Found during this work. Neither affects what an app gets, and neither is part of a phase.

| # | Note | Details | Where |
|---|---|---|---|
| 20 | A flaky browser test | "copy-button: says Copied only after the clipboard took the exact text, without moving, and then goes back" fails now and then: the button is 92 px wide after the click and 92.625 px before it, so the exact comparison of the two boxes fails. It also failed once in 11 runs of the code from before phase 2. The cause is not known; perhaps the font arrives between the two measurements. Until it is, run it again before you suspect your change, and do not loosen the comparison without finding out | `tests/browser/copy-and-filters.test.ts` |
| 21 | The CLI has grown large | Phase 2 took `scripts/ui.mjs` from about 1,000 to about 1,750 lines, most of it for safe installs. It is one file so that `shadcn add @personal-ui/ui-cli` can deliver it without dependencies. A possible later improvement: write it as modules and build the one file from them. Not urgent, and not to be mixed with a fix | `scripts/ui.mjs`, and its copy in the starter |
