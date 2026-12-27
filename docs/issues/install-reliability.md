# Installation and distribution: open issues

A maintained backlog: only unresolved issues are listed. When a fix is verified, remove its row and update the guides that
describe the old behavior. When the last one is resolved, delete this file and its line under "Known gaps" in
`docs/design/system.md`.

First recorded on 2026-12-27, by following `docs/ai-integration.md` in fresh projects (shadcn 4.24.1) and in copies of the
Electron starter.

| # | Issue | What happens | Where |
|---|---|---|---|
| 1 | "Nothing was installed" is not always true | On a first install that stops on a conflict, the theme and `components.json` have already been changed | `scripts/ui.mjs`, `install`: the theme is applied before the preview |
| 2 | Setup items have no overwrite protection | `install app-providers` replaced an edited `theme-provider.tsx` without a word; `--overwrite` is implied, and `calm-theme` replaces an app's own colour tokens | `scripts/ui.mjs`, `SETUP_ITEMS` branch |
| 3 | The dry run is incomplete | It names no files for primitives and setup items, nor for catalog items while `components.json` has no registry entry | `scripts/ui.mjs`, the three `dry-run` branches |
| 4 | A primitive install can be left partial | It stops at shadcn's prompt, after new files may have been written; catalog items are previewed first | `scripts/ui.mjs`, primitives branch |
| 5 | The manifest is incomplete | No setup items, and no primitives that came with an item. No content hash, so an edited file and an outdated one look the same | `scripts/ui.mjs`, `writeFileSync` of the manifest |
| 6 | The starter has no manifest | `ui report` says "none recorded" although the starter ships catalog items | `starters/electron` |
| 7 | Our `use-mobile` is not distributed | Items bring shadcn's version. In the starter that stops the first install of `data-table`, and `--overwrite` puts back a file that fails lint; in other apps lint fails from the start | `OWN_HOOKS` in `scripts/build-registry.ts` |
| 8 | Our `tabs` is not distributed | Apps get shadcn's version, without the contrast fix (4.37:1 on `muted`) | `CUSTOMIZED_PRIMITIVES` in `scripts/build-registry.ts` |
| 9 | False conflicts on unedited primitives | shadcn wrote `"use client"` in `table.tsx` with one item and left it out with the next, so installing `metric-comparison` after `data-table` stopped on a file nobody had edited | `scripts/ui.mjs`, `parseDryRun` and the conflict check |
| 10 | Wrong flag values look like empty results | `--platform`, `--state` and `--category` with an unknown value print "No approved items match"; only `--level` is checked | `scripts/ui.mjs`, `search` |
| 11 | `--registry` without `/r` gives a bare 404 | No hint that the address needs `/r` | `scripts/ui.mjs`, `normalizeRegistry` |
| 12 | shadcn is not pinned for installs | `ui.mjs` runs `shadcn@latest`, while the registry is built with the version in `package-lock.json` | `scripts/ui.mjs`, `defaultRunShadcn` |
