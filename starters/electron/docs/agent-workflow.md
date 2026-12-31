# Agent workflow

This is the long form of `AGENTS.md`. It exists so the short file can stay short.

## Why a CLI instead of reading the registry

An item's source is thousands of tokens. The CLI returns just what a decision needs:

| Step | Command | Measured size (estimate: characters / 4) |
|---|---|---|
| Find | `node scripts/ui.mjs search "words"` | 70 to 110 tokens for 1 to 3 matches |
| Decide how to use it | `node scripts/ui.mjs info <id>` | 580 to 1,150 tokens per item (props, types, example, dependencies) |
| Get it | `node scripts/ui.mjs install <id>` | about 60 tokens of output; the code is copied by the shadcn CLI, not retyped |
| Be sure | `pnpm run preflight <id> [<id>...]` | a real install and type check in a throwaway copy; a few lines, 1 to 6 minutes |
| Report | `node scripts/ui.mjs report --only src/features/<name>` | about 270 tokens |

Later, `node scripts/ui.mjs updates` lists installed items with a newer version (it changes nothing), and
`update <ids> --dry-run` shows what an update would do. It never silently overwrites a file the app edited.

For scale, the source of `data-view-01` alone is about 4,200 tokens and `dashboard-01` about 11,000. These are
estimates of text size, not billed usage; measure real usage before claiming savings.

Add `--stats` to any command to print a rough token estimate (characters / 4; an estimate, not billed usage).

## Choosing a layout

Components come from searching; a layout comes from the work. `node scripts/ui.mjs patterns` (about 260 tokens) lists starting
points for whole screens. `patterns <id>` separates the behavior to keep (focus, saving, errors) from what is free
(navigation, arrangement, sizes). Mix them, change them, or design a custom layout from catalog components: the owner's apps
share a design language, not a floor plan. How to compose the screen, whichever layout it has: `design-guide.md` beside this file.

## Searching well

- Describe the UI, not the app: "searchable table with filters", "split pane with a details panel", "confirm before
  deleting". Two to five words work best.
- If the first search misses, try the other common name ("dialog" for "modal", "log" for "console") and then
  `categories`. Search is keyword-based with a small synonym table, so paraphrases with no shared words can miss.
- Search without a level first: the best match can be a primitive or a layout. `--level` (primitive, composite, layout,
  template), `--category`, `--state` (loading, empty, error...) and `--platform` narrow results when there are too many.
  `--json` gives machine-readable output. Components rank above templates when they match equally; a broad query can still
  put a template first, so read past it when you want a single component.
- Look at what is installed first (the names in `src/registry` and `src/components/ui`);
  `node scripts/ui.mjs report` lists it too.
- Search shows approved items and names experimental ones that also match. Add `--include-experimental` when no approved item
  suits, and say so in the plan and the report.
- A miss is information: if no item fits, say so in the report rather than building a parallel version.

## Checking a screen

Open it (`pnpm run web`, or the real app for native features) and check in proportion to the change:

| Change | Check |
|---|---|
| Wording, an icon, spacing in one place | that place |
| A component | also each state it has (populated, loading, empty, error, disabled), compact and comfortable density, a narrow width, long content, keyboard and focus |
| A screen or a flow | also what stands out first and whether that is the main action or fact, alignment, resizing the window, scrolling, and the main task from start to finish, with the mouse and with the keyboard alone |

`pnpm run review` measures part of this (contrast, cut-off text, keyboard) for the screens listed in the app's
`screens.json`; it does not judge whether the screen serves the task. It measures the contrast of text at rest, not of the lines
and fills that show a control or its state, nor of hover: catalog components are tested for those, your own parts are for you to
look at. Whatever you could not check goes under "Not
checked" in the report. Never report a check as passed that you did not run.

### How much to look

Measuring costs no judgement, so `review` may cover every view. The budget is for pictures an agent opens or captures:

| Change | Pictures |
|---|---|
| Logic only | 0 to 2 |
| Minor UI | 2 to 4 |
| A workflow | 4 to 8 |
| A major feature | 6 to 12 |
| A major layout | 12 to 20 |
| A release | 20 to 30 |

These are guides: go over when the risk calls for it, and say why. Look in a second theme only when colour or state styling
changed (new UI counts), and at another size only when layout or responsive behavior did. A change to something many screens
share justifies wider coverage.

- One agent looks at pictures. Implementers run targeted tests and read `out/review/report.md`.
- Prefer an assertion to a picture: in `screens.json`, `inView` checks that text is on screen, and `hover` and `focus`
  steps reach states a click does not.
- Reuse pictures that are still valid. After a fix, recapture only what it affects (`--only`, `--views`), and compare with an
  earlier set (`--baseline <folder>`) to read only new and changed ones. That folder is outside the run's `--out` (by default
  `out/review`): copy `out/review` elsewhere first.
- Review the code more closely, and check the fix again, where a change writes or deletes data, adds IPC or runs background
  jobs.
- `package` and `test:packaged` when `electron/`, packaging or dependencies changed, and before the app is called done.
- Never remove, skip or weaken an existing test to save time.

## Output contract

Finish every task with this report:

```
## Plan
- Layout: <the pattern you started from and what you changed, or "custom", and why it suits the workflow>
- <registry id>: <why it fits>      (one line per item; say if any is experimental, and why no approved item suited)
- Not covered by the registry: <what you had to write>

## Installed
<ids, from the install output; mark the experimental ones>

## New code
<files and line counts, from: node scripts/ui.mjs report --only src/features/<feature>>

## Reuse
<for a whole app: the table from `pnpm run reuse`, with its unused files on a line of their own. `ui.mjs report` counts every
installed file, used or not, so do not quote its share>

## Deviations
<anything that departs from the design system or an item's intended use, and why; "none" if none>

## Tests
<commands run and results: typecheck, lint, unit, e2e; pictures looked at, in which views, and why if over the budget>

## Not checked
<what you could not check, and why; "none" if none>

## Catalog candidates
<new reusable UI you had to write because search found nothing: path, one line on why it is general, and the searches
you ran; "none" if none. Do not add it to the catalog yourself; the owner decides.
In an app with a PLAN.md, also list them there under "Catalog gaps">
```

## Worked example

Request: "Create a CSV explorer page. The user picks a file; show it in a searchable, sortable table with a row
count. Handle malformed files and empty data."

1. Needs: file picker (host), table with search and sort, a summary number, empty state, error state. The starter already has
   `desktop-adapter`, `empty-state` and `error-panel`.
2. `search "searchable sortable table"` finds `data-table` and `filter-bar`; `filter-bar` also shows the row count. (The
   template `data-view-01` ranks first because it contains all the parts; take it only if you want the whole screen.)
3. `info data-table`, `info filter-bar` and `info desktop-adapter` for the props and examples.
4. `install data-table filter-bar` (dependencies such as `menu-actions` come with them), or save the picks as a collection in
   the catalog and `install --manifest <file>`. If it stops because files differ: `README.md`, "Update the design system".
5. Write `src/features/csv-explorer/`: a CSV parser (pure function with tests) and a page that calls
   `useDesktop().openFile()`, parses, and passes rows and column definitions to `DataTable`, with `FilterBar` above it,
   `ErrorPanel` for malformed input and `EmptyState` for no rows.
6. Typecheck, lint, unit-test the parser, run the page in `pnpm run web` with a good file, a malformed file and an empty file.
