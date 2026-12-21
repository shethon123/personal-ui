# Design system: Calm v1

Status: draft, awaiting owner approval. Screenshots of every reference screen are in this folder.

## 1. Direction

A quiet desktop-app look: a cool-grey canvas, white rounded panels with hairline borders and almost no
shadow, one blue accent, and flat status colours. Shapes are simple; there are no gradients, glass or
decorative effects. Light and dark share one structure.

| Area | Decision |
|---|---|
| Colour | Neutral surfaces, one accent (`--primary`), semantic `success`, `warning`, `info`, `destructive` |
| Type | Geist Variable. 14px for controls and body, headings 16 to 18px. Monospace is the system stack |
| Spacing | 4px grid (`--spacing`), two densities (section 3) |
| Geometry | 8px control radius (`--radius: 0.5rem`); cards and panels derive larger radii; hairline borders |
| Navigation | One active treatment per sidebar, lucide icons, fixed sidebar widths (section 4) |
| Behavior | Section 5 |

## 2. Tokens (`src/index.css`)

Components use semantic Tailwind names only. Values (light, oklch):

| Token | Use | Light |
|---|---|---|
| `background` | App canvas, sidebar | `0.952 0.01 258` |
| `card` / `popover` | Panels, menus | white |
| `foreground` / `muted-foreground` | Text, secondary text | `0.205 0.02 262` / `0.5 0.02 260` |
| `primary` | The accent: primary buttons, active nav, focus | `0.55 0.2 262` |
| `muted` / `secondary` | Neutral fills, tracks, skeletons | `0.925 0.01 258` |
| `accent` | Hover and selected tint | `0.94 0.02 262` |
| `border` / `input` / `ring` | Lines, field borders, focus | |
| `success` `warning` `info` `destructive` | Status. Use at `/10` to `/15` for tinted tiles, solid for dots | |
| `chart-1..5` | Data series, and tint tiles for categories. `chart-1` is the accent | |
| `sidebar-*` | Sidebar surface and its active chip | |

Rules: never put raw colours in components; any fill that sits directly on the canvas must stay visible
(`muted` is deliberately darker than `background`); verify contrast in both themes. Dark values live in `.dark`.

## 3. Density

`html[data-density="comfortable|compact"]` sets `--spacing` (0.25rem or 0.21875rem). Every Tailwind height,
padding and gap derives from it, so the whole UI retunes with no per-component code.

| Measure | Comfortable | Compact |
|---|---|---|
| Control height (`h-8`) | 32px | 28px |
| Table row | 49px | 43px |
| Header | 48px | 42px |
| Sidebar width | 18rem (fixed) | 18rem (fixed) |
| Text | 14px | 14px |

Rules: size with spacing utilities, not `h-[32px]`; do not scale text or the root font size; fixed-width
things (sidebar, icon rail) use rem. `DensityProvider` stores the choice (`localStorage` key `density`);
an inline script in `index.html` applies it before first paint. Switch with `DensityToggle` or the palette.
Comfortable is the default.

## 4. Navigation

- One active-state treatment, set with `isActive` on the sidebar button. Default sidebar: white chip.
  `spacious` sidebar: primary tint with accent-coloured text and a 20px icon.
- Widths: icon rail 3rem; default sidebar 16rem (`SidebarLayout`); spacious 18rem (`DashboardLayout`);
  mobile sheet 18rem. Do not invent other widths.
- Icons: lucide only, 16px (20px in the spacious sidebar).
- Collapsed to the icon rail, labels stay in the DOM (visually hidden) and a tooltip names each icon.
- Breadcrumbs show the path; the last item is the current page and is not a link.

## 5. Interaction rules

**Keyboard**
- Every interactive element is reachable with Tab and shows a visible focus ring
  (`focus-visible:ring-3 ring-ring/50`). Never remove an outline without replacing it.
- Escape closes the topmost overlay (dialog, menu, palette). Enter or Space activates. Arrow keys move
  inside groups: toggle groups, radio groups, menus, the pane resize handle, sliders.
- Global shortcuts: Ctrl or Cmd + K opens the command palette; Ctrl or Cmd + B toggles the sidebar. New
  shortcuts use Ctrl/Cmd, must not clash with these or the browser, are listed here, and have a palette entry.
  Register shortcuts once, at document level, in the capture phase.
- The palette lists navigation and preferences (theme, density). Add new global actions to it.

**States** (use the shared components; do not hand-roll)
- Loading: skeletons shaped like the content, with `aria-busy`. Controls that trigger work keep their label.
  Never a spinner alone for a content area.
- Empty: `EmptyState` with a title, one line on why, and one action where there is one. Filtered-to-nothing
  says "No matches" and offers "Clear filters".
- Error: `ErrorPanel` inline (`role="alert"`), plain language, with Retry when retrying can help. A failure
  that blocks content is never only a toast.
- Field errors: `FieldError` under the field, with `aria-invalid` on the control. Validate on submit, then
  live. Clamp numeric input on blur, not while typing.
- Confirmation: destructive or hard-to-reverse actions go through `ConfirmDialog`: the title names the thing
  ("Delete 'Quarterly plan'?"), the button names the action ("Delete"), destructive styling, and focus starts on
  Cancel. Do not confirm harmless actions.
- Brief feedback: one short sonner toast, only when the result is not already visible.

**Responsive**
- Split panes stack below the mobile breakpoint; tables scroll horizontally; toolbars wrap, with filters taking
  the full row on narrow widths; the sidebar becomes a sheet on mobile.

## 6. Component contract

Typed props for data, labels, actions and state; no hardcoded app names, demo data or business logic;
loading, error, empty and disabled states where relevant; composition and a few purposeful variants over many
near-identical files; native functionality through callbacks or injected adapters, never by importing Electron
or Node. Persistence (layout sizes, preferences) is injected, not done inside a component.

## 7. Inventory

All items are `experimental`. Only the owner promotes an item to `approved`.

| Item | Where | Preview |
|---|---|---|
| dashboard-01 (adapted from shadcn) | `src/registry/blocks/dashboard-01` | `#dashboard-01`, `#reference-dashboard`, `#reference-dashboard-collapsed` |
| sidebar-07 (adapted from shadcn) | `src/registry/blocks/sidebar-07` | `#sidebar-07` |
| workspace-split-01 (original) | `src/registry/layouts/workspace-split-01` | `#workspace-split-01` |
| feedback-01 (original) | `src/registry/blocks/feedback-01` | `#feedback-01` |
| data-view-01 (original) | `src/registry/blocks/data-view-01` | `#data-view-01` |
| forms-01 (original) | `src/registry/blocks/forms-01` | `#forms-01` |
| desktop-01 (original) | `src/registry/blocks/desktop-01` | `#desktop-01` |

Dependencies between items: `sidebar-07` uses `dashboard-01` (`NavUser`, `NavDocuments`); `data-view-01` uses
`dashboard-01` (`DataTable`) and `feedback-01`; `desktop-01` uses `feedback-01`. Provenance for imported items is in `licenses/THIRD_PARTY.md`.

## 8. Registry and catalog

The catalog app is the default screen (`/`, or `#/catalog`): Overview, Gallery (search, status chips, category
and platform filters), item pages (live preview in a frame with variant, light or dark, density and window
width controls; Overview, API, Files and Install tabs) and Health. The sidebar lists categories. Ctrl or Cmd + K
jumps to any page or item.

**Source of truth.** Each item's `meta.json` holds descriptive fields only (id, title, category, summary, tags,
platforms, status, version, source, license, previews, exports). `scripts/build-registry.ts` derives the rest from
the source: npm dependencies (with the versions in `package.json`), shadcn primitives from `@/components/ui/*`
imports, dependencies on other items from `@/registry/*` imports, public props from the `*Props` types, file lists
and line counts, and the "added" date from git.

**Outputs.** `registry.json` (shadcn schema, validated by `shadcn registry validate`), `public/r/*.json` (from
`shadcn build`, git-ignored) and `src/catalog/registry-index.generated.json` (the compact index and health report).
Customised primitives (currently `slider`) ship inside the items that use them, so consumers get our version.
Files install to the same `src/registry/...` paths, so imports between items need no rewriting.

**Health checks** (a failure stops `npm run dev` and `npm run build`): metadata complete and valid, unique ids,
id matches folder, preview routes registered, exports exist, imports resolve, items only import primitives,
hooks, utils and other items (and other items by file, never by bare folder: the shadcn CLI rewrites
`@/registry/blocks/<item>` into a path that does not exist), no Electron or Node imports, no import cycles, provenance recorded for imported
items. Hardcoded colours and the missing test suite are warnings.

**Installing into another project** (verified in a clean `shadcn init -t vite -b base -p nova` app):

1. Add to `components.json` (the style must be `base-nova`):
   `"registries": { "@personal-ui": "http://localhost:5173/r/{name}.json" }`. Point it at wherever `public/r` is
   hosted; items reference each other by `@personal-ui/<id>`, so the host can change without a rebuild.
2. Apply the theme once: `npx shadcn@latest add @personal-ui/calm-theme --overwrite`. Without `--overwrite`
   the CLI only adds new tokens (success, warning, info) and keeps the project's existing colours.
3. Optional providers: `npx shadcn@latest add @personal-ui/app-providers --overwrite` replaces the template's
   `theme-provider.tsx` and adds density. Copy the pre-paint script from this project's `index.html`.
4. Install items: `npx shadcn@latest add @personal-ui/<id>`. Dependencies resolve automatically.

Heads-up: `forms-01` replaces `src/components/ui/slider.tsx` with our accessible version; wrap the app in
`TooltipProvider` when installing anything that uses the sidebar.

## 9. Desktop starter (`starters/electron`)

A standalone Electron + React project that new desktop apps start from. Its renderer is a normal shadcn/Vite app
whose design system was installed from this registry (`theme`, `app-providers`, `desktop-01`, `workspace-split-01`,
and what they depend on); its Electron side is built once and tested. Read `starters/electron/README.md` for
commands, the security model table, and how to add a native capability.

- **Layers:** `electron/shared` (zod-validated IPC contracts), `electron/main` (windows, menu, dialogs, settings,
  logging, handlers), `electron/preload` (the fixed `window.desktop` API), `src/` (renderer).
- **The boundary:** renderer code never imports Electron or Node. It uses the `DesktopAdapter` from `desktop-01`;
  `src/desktop/electron-adapter.ts` is the one file that touches `window.desktop`. In a plain browser the item's
  browser adapter is used, so every desktop screen also runs on the web.
- **Hardening:** context isolation, sandbox, no Node integration, strict CSP, renderer served from `app://` (not
  `file://`), validated and sender-checked IPC, opaque file ids instead of paths, denied permissions and new windows,
  https-only external links, and Electron fuses (no run-as-node, no inspector, asar only, no file-protocol privileges).
- **Verified by:** 58 unit tests (main-process logic, including a fuzzed path guard), 26 integration tests that drive
  the real app, and 8 smoke tests against the packaged binary. See the README for what each rule is tested by.

## 10. Agent workflow (`scripts/ui.mjs`)

Agents get UI from the registry instead of generating it. One dependency-free CLI does the retrieval and install, and
ships through the registry itself (`shadcn add @personal-ui/ui-cli`), so any project, including the starter, has it.

| Command | What it does | Measured output (estimate: chars / 4) |
|---|---|---|
| `categories` | categories with item ids | about 45 tokens |
| `search "<words>"` | top matches; approved only unless `--include-experimental`; says what it holds back | 70 to 110 tokens |
| `info <id>` | import path, typed props, exported types, dependencies, type-checked example | 580 to 1,150 tokens |
| `install <id...>` | theme once, registry in `components.json`, preview, install, verify, manifest | about 60 tokens |
| `report [--only <dir>]` | registry items installed; lines reused vs written; items a feature imports | about 270 tokens |

For scale, reading one item's source costs about 4,200 tokens (`data-view-01`) to 11,000 (`dashboard-01`).

**Install is safe by construction.** It previews with `shadcn add --dry-run` and refuses before writing anything if
existing files would be overwritten (the shadcn CLI otherwise writes new files, then stops at a prompt and still exits 0,
leaving a half install). After installing it checks that every file the item declares exists, and only then writes the
manifest. Unapproved items, and approved items that depend on unapproved ones, are refused.

**Data it reads** (built by `npm run registry:build`, served next to the items): `r/index.json` (the search index, about
5 KB for the whole catalog) and `r/docs/<id>.json` (props, types, example, files). Props and types come from the
TypeScript types; the example is each item's `example.tsx`.

**Search quality** is measured, not assumed (`tests/cli/search-quality.test.ts`, run by `npm test`): keyword ranking
with a synonym table, rarer-word weighting, and a rule that most of the query's words must match.

| Query set | Result |
|---|---|
| Tuning (written while building; 28 queries) | 28 / 28 |
| Held-out v1 / v2 / v3 (seen during tuning or used to find a bug) | 11 / 11, 13 / 14, 13 / 13 |
| Held-out v4 (written before the last fixes; the current clean estimate) | 9 / 12 (75%) |
| Things the catalog does not have (video player, kanban, ...) | return nothing |

The clean number is small-sample and the misses are real: paraphrases with no shared words ("adjust the width"),
"try again" not linked to "retry". When search misses, add the everyday word to `SYNONYMS` in `scripts/ui.mjs` or a
`keyword` to the item, then write a new held-out set to measure the change. The scores are a ratchet in the tests.

**Demonstrated.** A CSV explorer page was built in a copy of the starter using only `AGENTS.md` and the CLI: 213 lines
of feature code (including a parser with 18 tests) composing `data-view-01`, `desktop-01` and `feedback-01`; 76 unit
and 30 real-Electron tests pass, including every starter security test. This was run by the same agent that wrote the
tooling, so it validates the mechanics and the information supplied, not how a fresh agent behaves. Running a blind
trial and measuring tokens against a no-catalog baseline is Phase 7.

## 11. Adding or changing an item

1. Search the inventory first. Extend an existing item if the need is small.
2. Put it under `src/registry/blocks|layouts/<id>/` with an `index.ts` and a `meta.json` (`status: experimental`).
   Run `npm run registry:build`; it must pass.
3. Add a preview in `src/catalog/previews/` with deterministic mock data in `src/catalog/mock/`, and a route in
   `src/App.tsx`.
4. Imported code: stage it in a disposable copy, review the diff, rewrite it to the component contract, and add
   an entry to `licenses/THIRD_PARTY.md`.
5. Acceptance: renders alone and in a reference layout; light and dark; keyboard and focus; both densities;
   narrow width; no hardcoded data, missing dependencies or console errors; source, license, version and API recorded.

## 12. Known gaps

- Not built yet: pilot apps and token measurements (Phase 7), and an MCP server (the playbook says to add one only if
  the CLI proves insufficient). Catalog cards use icons, not screenshot thumbnails.
- No item is `approved`, so search shows nothing by default. Approving items is the owner's decision.
- Search is keyword-based. Held-out accuracy is 75% on a 12-query set, so agents must be ready to try other words.
- `data-view-01` depends on `dashboard-01` only for `DataTable`; installing it pulls in the dashboard shell, `recharts`
  and `dnd-kit`. In the CSV demo the renderer bundle grew from 1,063 KB to 1,667 KB. Extracting the table into its own
  item would remove the unused shell and `recharts` from the install.
- The CLI needs Node 20+ and network access to run the shadcn CLI.
- The desktop starter is verified on Linux only. No code signing, notarization, installers or auto-update yet.
- The registry is served from the dev server on localhost. Hosting it elsewhere, with access control, is untested.
- The install flow is verified by hand in a clean project; it is not part of an automated test.
- There is no automated test suite in the repo; UI is verified by hand in a browser.
- `npm run lint` reports a few `react-refresh` and `set-state-in-effect` errors in shadcn-generated files
  (`badge`, `button`, `sidebar`, `tabs`, `toggle`, `use-mobile`).
- The production bundle is large (about 1.1 MB) because of recharts and dnd-kit; split it when it matters.

## Component levels and ID compatibility

Reusable UI is organised in four levels: **primitive** (shadcn/ui elements in `src/components/ui`, catalogued by
`src/registry/primitives.json`, never copied into the registry), **composite** (`src/registry/components/<id>/`, one
registry item per component), **layout** (`src/registry/layouts/`) and **template** (`src/registry/blocks/`, complete
examples). Templates compose components; a template must not require another template (checked by
`tests/registry/metadata.test.ts`).

Compatibility: no registry ID was removed. `dashboard-01`, `data-view-01`, `forms-01`, `feedback-01`, `desktop-01`,
`sidebar-07` and `workspace-split-01` still install and still export the same names from their barrels; their
components now live in the component items they require (for example `data-view-01` requires `data-table`,
`filter-bar`, `metric-strip`, `empty-state`, `error-panel`). Existing import paths of the form
`@/registry/blocks/<block>/<file>` for moved files became `@/registry/components/<id>/<file>`; bare block barrels are
unchanged. Prefer installing the single component you need.
