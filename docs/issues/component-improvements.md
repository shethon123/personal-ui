# Component improvements: open findings

A maintained backlog of what apps found lacking in existing items. **Recorded, not approved for work:** each needs the owner's
yes before anyone starts. A change to an existing item affects every app that has it, so it also needs a version, a look at
the previews in both themes and densities, and a refresh of the starter where it has the item (`docs/contributing.md`).
Remove a row when its fix is verified. Numbers are not used again.

All come from the app Weather Forecast and the work that followed it, 2026-12-28, and were checked on that day.

| # | Item | Finding | What the app did instead | Idea |
|---|---|---|---|---|
| C1 | `data-chart` | The value axis always includes zero. `max` sets only the upper end (`domain={[0, max]}`), and without it Recharts starts at zero too. Values far from zero, such as temperatures or prices, become a flat line | Built its chart on the `chart` primitive | An optional `domain`, for lines and areas. Bars should keep zero, because their length is read as the amount |
| C2 | `toggle-group` | The selected option is hard to see in dark mode. `toggle.tsx` marks it only with `bg-muted`, which is also the hover colour, and in dark that is close to the surface behind it | Added a tick to the selected option | A stronger selected state from tokens, different from hover. `toggle.tsx` is shadcn's file: changing it makes it ours, with an owner in `scripts/build-registry.ts` and a row in "shadcn files" |
| C3 | `status-indicator` | The dot has a size but may shrink, so it becomes an oval when the label wraps. `items-center` also puts it beside the middle of the text, not the first line | Kept the text short | `shrink-0` on the dot; decide where it stands beside two lines |
| C4 | `data-chart` | Keyboard and assistive tech. Left and Right move the marker, from Recharts, but there is no visible focus (`chart.tsx` hides the outline and nothing replaces it), no name on the `role="application"` element, no Home and End, and no live region was found that says the marked value | Built a labelled marker with these keys in its own hour chart, which stays in the app | An `ariaLabel` prop, our focus ring, Home and End, and the marked value in words. Try with a screen reader |
| C5 | `create-combobox` | **A fault, not a wish:** in every app made from the starter it fails the type check (`create-combobox.tsx`, "Parameter 'next' implicitly has an 'any' type"). The starter's packages come from pnpm's global store, where `cmdk` does not find React's types | Not used there; found while testing `async-search-dialog`, which had the same fault | Write the type: `(next: string) =>`. Then let `tests/install/starter.test.ts` install every item |

C1 and C4 change the same file and are best done together.
