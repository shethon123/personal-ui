# Agent workflow

This is the long form of `AGENTS.md`. It exists so the short file can stay short.

## Why a CLI instead of reading the registry

An item's source is thousands of tokens. The CLI returns just what a decision needs:

| Step | Command | Measured size (estimate: characters / 4) |
|---|---|---|
| Find | `node scripts/ui.mjs search "words"` | 70 to 110 tokens for 1 to 3 matches |
| Decide how to use it | `node scripts/ui.mjs info <id>` | 580 to 1,150 tokens per item (props, types, example, dependencies) |
| Get it | `node scripts/ui.mjs install <id>` | about 60 tokens of output; the code is copied by the shadcn CLI, not retyped |
| Report | `node scripts/ui.mjs report --only src/features/<name>` | about 270 tokens |

For scale, the source of `data-view-01` alone is about 4,200 tokens and `dashboard-01` about 11,000. These are
estimates of text size, not billed usage; measure real usage before claiming savings.

Add `--stats` to any command to print a rough token estimate (characters / 4; an estimate, not billed usage).

## Choosing a layout

Components come from searching; a layout comes from the work. `node scripts/ui.mjs patterns` (about 260 tokens) lists starting
points for whole screens. `patterns <id>` separates the behavior to keep (focus, saving, errors) from what is free
(navigation, arrangement, sizes). Mix them, change them, or design a custom layout from catalog components: the owner's apps
share a design language, not a floor plan.

## Searching well

- Describe the UI, not the app: "searchable table with filters", "split pane with a details panel", "confirm before
  deleting". Two to five words work best.
- If the first search misses, try the other common name ("dialog" for "modal", "log" for "console") and then
  `categories`. Search is keyword-based with a small synonym table, so paraphrases with no shared words can miss.
- `--level` (primitive, composite, layout, template), `--category`, `--state` (loading, empty, error...) and `--platform` narrow
  results. `--json` gives machine-readable output. Components rank above templates when they match equally; a broad
  query can still put a template first, so add `--level composite` when you want a single component.
- A miss is information: if no item fits, say so in the report rather than building a parallel version.

## Output contract

Finish every task with this report:

```
## Plan
- Layout: <the pattern you started from and what you changed, or "custom", and why it suits the workflow>
- <registry id>: <why it fits>      (one line per item; say if any is experimental and why that is allowed)
- Not covered by the registry: <what you had to write>

## Installed
<ids, from the install output>

## New code
<files and line counts, from: node scripts/ui.mjs report --only src/features/<feature>>

## Deviations
<anything that departs from the design system or an item's intended use, and why; "none" if none>

## Tests
<commands run and results: typecheck, unit, e2e; what you looked at in the browser>

## Catalog candidates
<new reusable UI you had to write because search found nothing: path, one line on why it is general, and the searches
you ran; "none" if none. Do not add it to the catalog yourself; the owner decides (see docs/contributing.md)>
```

## Worked example

Request: "Create a CSV explorer page. The user picks a file; show it in a searchable, sortable table with a row
count. Handle malformed files and empty data."

1. Needs: file picker (host), table with search and sort, a summary number, empty state, error state.
2. `search "searchable sortable table" --level composite` finds `data-table` and `filter-bar`; `search "open file
   dialog"` finds `desktop-adapter`; `search "empty state error retry" --level composite` finds `empty-state` and
   `error-panel`. (Without `--level`, the `data-view-01` template ranks first for this query because it contains all
   of those parts; take it only if you want the whole screen.)
3. `info data-table`, `info filter-bar` and `info desktop-adapter` for the props and examples.
4. `install data-table filter-bar desktop-adapter empty-state error-panel` (dependencies such as `menu-actions`
   come with them), or save the picks as a collection in the catalog and `install --manifest <file>`.
5. Write `src/features/csv-explorer/`: a CSV parser (pure function with tests) and a page that calls
   `useDesktop().openFile()`, parses, and passes rows and column definitions to `DataView`, showing `ErrorPanel` for
   malformed input and `DataView`'s empty state for no rows.
6. Typecheck, unit-test the parser, run the page in `pnpm run web` with a good file, a malformed file and an empty file.
