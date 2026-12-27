# Installation and distribution: open issues

A maintained backlog: only unresolved issues are listed. When a fix is verified, remove its row and update the guides that
describe the old behavior. When the last one is resolved, delete this file and its line under "Known gaps" in
`docs/design/system.md`.

First recorded on 2026-12-27, by following `docs/ai-integration.md` in fresh projects (shadcn 4.24.1) and in copies of the
Electron starter. Every row was then reproduced with real installs in npm, pnpm and starter apps, which corrected rows 1, 4, 8, 9
and 11 and added rows 13 to 18. Numbers are stable: tests and guides refer to them.

The work is split in phases. Phase 1 is done: a test with real installs (`npm run test:install`), templates that compile in an
app, `color-scheme`, and a pinned shadcn CLI (row 12). Next: phase 2, safe installs (1 to 4, 9 to 11, 13 to 16); phase 3, one
owner for each customized file (7, 8, 17); phase 4, the manifest and the starter (5, 6, 18). A failed install is to be measured
against the app as it was before, not against a clean git tree.

| # | Issue | What happens | Where |
|---|---|---|---|
| 1 | "Nothing was installed" is not always true | On a first install that stops on a conflict, or whose npm packages cannot be installed, the theme and `components.json` have already been changed, and nothing says so | `scripts/ui.mjs`, `install`: the theme is applied before the preview |
| 2 | Setup items have no overwrite protection | `install app-providers` replaced an edited `theme-provider.tsx` without a word; `--overwrite` is implied, and `calm-theme` replaces an app's own colour tokens | `scripts/ui.mjs`, `SETUP_ITEMS` branch |
| 3 | The dry run is incomplete | It names no files for primitives and setup items, nor for catalog items while `components.json` has no registry entry | `scripts/ui.mjs`, the three `dry-run` branches |
| 4 | A primitive install can be left partial | It stops at shadcn's prompt, after new files may have been written: `install card button` with an edited `button` leaves `card` behind. Catalog items are previewed first | `scripts/ui.mjs`, primitives branch |
| 5 | The manifest is incomplete | No setup items, and no primitives that came with an item. No content hash, so an edited file and an outdated one look the same | `scripts/ui.mjs`, `writeFileSync` of the manifest |
| 6 | The starter has no manifest | `ui report` says "none recorded" although the starter ships catalog items | `starters/electron` |
| 7 | Our `use-mobile` is not distributed | Items bring shadcn's version. In the starter that stops the first install of `data-table`, and `--overwrite` puts back a file that fails lint; in other apps lint fails from the start | `OWN_HOOKS` in `scripts/build-registry.ts` |
| 8 | Our `tabs` is not distributed | `install tabs` gives shadcn's version, without the contrast fix (4.37:1 on `muted`). No catalog item uses `tabs`, so items are not affected | `CUSTOMIZED_PRIMITIVES` in `scripts/build-registry.ts` |
| 9 | False conflicts on unedited primitives | A bug in shadcn (a shared regular expression that remembers its position) keeps the `"use client"` line in every second file that has one. So a file's content depends on what is installed with it, and `metric-comparison` after `data-table` stops on a `table.tsx` nobody edited | `scripts/ui.mjs`, `parseDryRun` and the conflict check |
| 10 | Wrong flag values look like empty results | `--platform`, `--state` and `--category` with an unknown value print "No approved items match"; only `--level` is checked | `scripts/ui.mjs`, `search` |
| 11 | `--registry` without `/r` gives a puzzling error | The dev server answers any address with its web page, so the error is `Unexpected token '<'`; another server gives a bare 404. No hint that the address needs `/r` | `scripts/ui.mjs`, `normalizeRegistry` and `loadJson` |
| 13 | Any install can replace an app's own colours | Calm is recognised by its blue accent. In an app that changed the accent for light and dark, `install empty-state` put Calm's colours back without `--overwrite`, and called it the first install. Until fixed, pass `--skip-theme` there | `scripts/ui.mjs`, `themeApplied` |
| 14 | Unknown flags are ignored | `install app-providers --dryrun` (a typo) did a real install, and replaced files | `scripts/ui.mjs`, `parseArgs` and `run` |
| 15 | Mixed installs are applied step by step | `install app-providers dta-table` replaced the providers and then failed on the misspelled id; a primitive is kept when an item beside it is refused | `scripts/ui.mjs`, `install`: setup items, primitives and items are three separate branches |
| 16 | A damaged manifest counts as an empty one | With a syntax error in `personal-ui.manifest.json`, `report` says "none recorded", and the next install overwrites the file | `scripts/ui.mjs`, `readManifest` |
| 17 | `install scroll-area` breaks a strict build | shadcn's file has an unused import, which our copy leaves out. No catalog item uses it | `CUSTOMIZED_PRIMITIVES` in `scripts/build-registry.ts` |
| 18 | `report` is not accurate, and the starter is behind | It lists items whose files were deleted, and counts an app's own files in `src/hooks` as ours. The starter's `command-palette` is older than the catalog's 1.1.0 | `scripts/ui.mjs`, `buildReport`; `starters/electron/src/registry` |
