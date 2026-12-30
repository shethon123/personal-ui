# Component improvements: open findings

A maintained backlog of what apps found lacking in existing items. **Recorded, not approved for work:** each needs the owner's
yes before anyone starts. A change to an existing item affects every app that has it, so it also needs a version, a look at
the previews in both themes and densities, and a refresh of the starter where it has the item (`docs/contributing.md`).
Remove a row when its fix is verified. Numbers are not used again.

The work from building Music Tagger was approved and done on 2026-12-29: decisions and results are in
`PERSONAL_UI_IMPROVEMENT_PLAN.md` at the repository root, the report it came from in `docs/issues/music-tagger-feedback.md`.
C3 is fixed. C7 to C10 are what that work found and left open.

The rows below all come from the app Weather Forecast and the work that followed it, 2026-12-28, and were checked on that day. C5 and C6,
type faults in `create-combobox` and `command-stage-01`, are fixed.

| # | Item | Finding | What the app did instead | Idea |
|---|---|---|---|---|
| C1 | `data-chart` | The value axis always includes zero. `max` sets only the upper end (`domain={[0, max]}`), and without it Recharts starts at zero too. Values far from zero, such as temperatures or prices, become a flat line | Built its chart on the `chart` primitive | An optional `domain`, for lines and areas. Bars should keep zero, because their length is read as the amount |
| C2 | `toggle-group` | The selected option is hard to see in dark mode. `toggle.tsx` marks it only with `bg-muted`, which is also the hover colour, and in dark that is close to the surface behind it | Added a tick to the selected option | A stronger selected state from tokens, different from hover. `toggle.tsx` is shadcn's file: changing it makes it ours, with an owner in `scripts/build-registry.ts` and a row in "shadcn files" |
| C4 | `data-chart` | Keyboard and assistive tech. Left and Right move the marker, from Recharts, but there is no visible focus (`chart.tsx` hides the outline and nothing replaces it), no name on the `role="application"` element, no Home and End, and no live region was found that says the marked value | Built a labelled marker with these keys in its own hour chart, which stays in the app | An `ariaLabel` prop, our focus ring, Home and End, and the marked value in words. Try with a screen reader |
| C7 | `data-view-01` | With no matches it unmounts `DataTable`, so ticks are lost and `onSelectionChange` is not told. Read from source, not reproduced | - | Keep the table mounted and give it the empty state |
| C8 | `audio-player` | A `play()` still pending when `src` changes may reject afterwards and show the error on the new source. Read from source, not reproduced | - | Ignore a rejection that belongs to an earlier source, before approval |
| C9 | `button` | The focus ring of a focusable disabled button is dimmed with the button and looks faint. Seen in the visual review; contrast not measured | - | Measure it; dim the content instead of the whole button if it fails |
| C10 | `async-search-dialog` browser test | "keeps the known entries usable after a failure" failed once in 5 full runs on 2026-12-30: the dialog stayed open after ArrowDown and Enter. Not reproduced in 75 runs at up to 20 times CPU throttling, focus was on the field each time. Cause unknown; the component was not changed | - | If it fails again, record the focused element and the selected option at the failure |

C1 and C4 change the same file and are best done together.
