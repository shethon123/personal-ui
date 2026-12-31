# Component improvements: open findings

A maintained backlog of what apps found lacking in existing items. **Recorded, not approved for work:** each needs the owner's
yes before anyone starts. A change to an existing item affects every app that has it, so it also needs a version, a look at
the previews in both themes and densities, and a refresh of the starter where it has the item (`docs/contributing.md`).
Remove a row when its fix is verified. Numbers are not used again.

The work from building Music Tagger was approved and done on 2026-12-29: decisions and results are in
`PERSONAL_UI_IMPROVEMENT_PLAN.md` at the repository root, the report it came from in `docs/issues/music-tagger-feedback.md`.
C3 is fixed. C7 to C9 are what that work found and left open. C10, a browser test that failed once, was the test and is fixed: it
pressed keys before the opened dialog had taken the focus. C11 and C12 come from the check before the merge, 2026-12-30.

C2, the selected toggle, is fixed (2026-12-31). C13 to C19 come from the design audit of 2026-12-31: seen in the browser and measured, and
left for the owner to decide.

C1 and C4 come from the app Weather Forecast and the work that followed it, 2026-12-28, and were checked on that day. C5 and C6,
type faults in `create-combobox` and `command-stage-01`, are fixed.

| # | Item | Finding | What the app did instead | Idea |
|---|---|---|---|---|
| C1 | `data-chart` | The value axis always includes zero. `max` sets only the upper end (`domain={[0, max]}`), and without it Recharts starts at zero too. Values far from zero, such as temperatures or prices, become a flat line | Built its chart on the `chart` primitive | An optional `domain`, for lines and areas. Bars should keep zero, because their length is read as the amount |
| C4 | `data-chart` | Keyboard and assistive tech. Left and Right move the marker, from Recharts, but there is no visible focus (`chart.tsx` hides the outline and nothing replaces it), no name on the `role="application"` element, no Home and End, and no live region was found that says the marked value | Built a labelled marker with these keys in its own hour chart, which stays in the app | An `ariaLabel` prop, our focus ring, Home and End, and the marked value in words. Try with a screen reader |
| C7 | `data-view-01` | With no matches it unmounts `DataTable`, so ticks are lost and `onSelectionChange` is not told. Read from source, not reproduced | - | Keep the table mounted and give it the empty state |
| C8 | `audio-player` | A `play()` still pending when `src` changes may reject afterwards and show the error on the new source. Read from source, not reproduced | - | Ignore a rejection that belongs to an earlier source, before approval |
| C9 | `button` | The focus ring of a focusable disabled button is dimmed with the button and looks faint. Seen in the visual review; contrast not measured | - | Measure it; dim the content instead of the whole button if it fails |
| C11 | `ui install`, `ui update` | After an install that failed past the package step and was undone, `node_modules` can hold the newer package. A rerun without the package manager's own install then reports success while `package.json` and the lockfile keep the old version. Reproduced; older than `update` | Run `pnpm install` or `npm install` first, as the failure message says | In `isInstalled` (`scripts/ui.mjs`, both copies), also compare the range in `package.json` with the one the item asks for |
| C12 | `ui updates` | When one installed item gains an experimental dependency, plain `updates` fails for every item, with a message that starts with "Installing". Reproduced | `updates --include-experimental` | Report that item and go on with the others |
| C13 | `button`, `tabs` | On a white panel in light, an `outline` button at rest is grey (`bg-background`, 1.15:1 against the panel), close to its own hover (1.24) and to `secondary` (1.25). An active tab is as grey as its list (1.08), and only its shadow shows it | - | In light, `bg-card` for both. No token changes, dark stays as it is |
| C14 | `input`, `textarea`, `select`, `input-group`, `tag-input`, `toggle` | On the bare canvas in light a field has the colour of the canvas; its outline is 1.2:1 there and 1.4:1 on a panel (1.5 in dark), below 3:1. The `task-focused` example gives its fields `bg-card` with `className`, which our rules forbid | Put forms on a panel | `bg-card` in light, for all or none. Darker outlines need a much darker `--input`, which changes the look of every app: a decision of its own |
| C15 | `settings-section` | Its two columns follow the window (`md:`), so in a pane of 320px in a wide window the title overlaps the fields. Fine from 640px | - | Follow its own width: `@container`, with the grid on an inner element |
| C16 | `data-table` | The footer and toolbar follow the window (`lg:`, `sm:`), so in a pane under about 460px of a wide window the pager runs past the edge | - | `@container/table`. A narrow table in a wide window then loses rows-per-page and the selected count, as in a narrow window |
| C17 | `section-cards` | Its columns need a parent named `@container/main`, which only `dashboard-01` has: elsewhere it stays one column at any width | - | A container of its own. Apps outside the dashboard then go from one column to several |
| C18 | `data-chart` | With five series in a card of about 380px the legend runs past both edges. Series 1 and 3 (blue, violet) can look the same to people with red-green colour blindness, and in a line chart they cross. The legend probably sorts by key, not in the order given (read from source) | - | As in `chart-area-interactive` 1.1.0: a legend that wraps, in the order given, and a dash pattern from the third series |
| C19 | `toggle`, `button` | In Windows high contrast (`forced-colors`) the browser drops tints and shadows, so a selected toggle looks like the others. It was so before 2026-12-31 too | - | One `forced-colors:` class on the pressed state |

C1, C4 and C18 change the same file and are best done together.
