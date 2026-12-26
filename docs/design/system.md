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
| `primary` | The accent: primary buttons, active nav, focus | `0.54 0.2 262` |
| `muted` / `secondary` | Neutral fills, tracks, skeletons | `0.925 0.01 258` |
| `accent` | Hover and selected tint | `0.94 0.02 262` |
| `border` / `input` / `ring` | Lines, field borders, focus | |
| `success` `warning` `info` `destructive` | Status. Use at `/10` to `/15` for tinted tiles, solid for dots. In light, `success`, `info` and `destructive` are dark enough to be text on their own `/10` tint (4.5:1); `warning` is not, so pair it with `warning-foreground` | |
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
  Register shortcuts once, at document level, in the capture phase. They wait while a dialog, sheet or drawer is open
  (`useModalGuard`), except to close their own.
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
- `master-detail-01` shows one pane at a time below 640px of its own width; `workspace-split-01` stacks its panes below the mobile breakpoint of the window; tables scroll horizontally, or give columns a `priority` so they move under the first one; toolbars wrap, with filters taking
  the full row on narrow widths; the sidebar becomes a sheet on mobile.

**Layout**
- These rules, the tokens and the components are what apps share. The arrangement of a screen is not: see
  `docs/design/patterns.md` for the starting points and for what each app decides itself.

## 6. Component contract

Typed props for data, labels, actions and state; no hardcoded app names, demo data or business logic;
loading, error, empty and disabled states where relevant; composition and a few purposeful variants over many
near-identical files; native functionality through callbacks or injected adapters, never by importing Electron
or Node. Persistence (layout sizes, preferences) is injected, not done inside a component.

## 7. Inventory

New registry items are `experimental`. Only the owner promotes an item to `approved`. On 2026-12-22 the owner approved `app-frame-01`, `workspace-frame-01` and `command-stage-01`. On 2026-12-20 the owner approved the 22 original composites and `workspace-split-01`; on the same date the owner also approved the eight components a fresh agent used in the run-browser trial (`app-toolbar`, `data-chart`, `filter-chips`, `key-value-list`, `master-detail-01`, `path-input`, `sort-selector`, `status-indicator`). The owner then also approved `tree-view` and all six templates. The rest of what was added since the original 60 remains experimental until it has been used in a real app. The 37 shadcn/ui primitives are
`approved` (they are upstream code) and are catalogued in `src/registry/primitives.json`.

| Level | What | Where |
|---|---|---|
| Primitive | every file in `src/components/ui` (shadcn/ui, upstream code) | `src/components/ui`, metadata in `src/registry/primitives.json` |
| Composite | independently reusable components built from primitives | `src/registry/components/<id>` |
| Layout | structural shells and panes (`workspace-split-01`, `master-detail-01`, `app-frame-01`, `workspace-frame-01`, `command-stage-01`) | `src/registry/layouts/<id>` |
| Template | complete example apps (`dashboard-01`, `sidebar-07` adapted from shadcn; `data-view-01`, `feedback-01`, `forms-01`, `desktop-01` original) | `src/registry/blocks/<id>`; previews are hash routes in `src/catalog/routes.ts` |

Counts and lists are not repeated here, so they cannot go stale: `npm run ui -- categories` prints every item by
purpose with counts per level, and the catalog sidebar shows the same.

Templates compose components and never require each other (`tests/registry/metadata.test.ts`). For example
`data-view-01` requires `data-table`, `filter-bar`, `metric-strip`, `empty-state` and `error-panel`; `sidebar-07`
requires `team-switcher`, `nav-collapsible`, `nav-documents` and `nav-user`. Provenance for imported items is in
`licenses/THIRD_PARTY.md`.

## 8. Registry and catalog

The catalog app is the default screen (`/`, or `#/catalog`). It is organised around components, not pages:

- **Overview** and **Health** (every check the build runs).
- **Components** (primitives, composites, layouts): a searchable gallery with filters for level, category, state,
  status and platform, and a sidebar of collapsible category groups with counts (defined once in `src/registry/categories.json`: Foundations, Components, Application Components, Composition) plus the level links. Category (what it is for) is separate from level (how it is built). The Foundations pages (`#/catalog/foundations/<id>`: colors, typography, spacing and density, borders and shadows, iconography, interaction states) read live values from the CSS, so they cannot drift from the tokens.
- **Layout lab** (`#/catalog/lab`): layouts under review, in `src/catalog/lab/`. Drafts are not registry items, so search and
  install never see them. Pick a layout and preset in its toolbar; the inspector adjusts the preset. Once the owner approves a draft it moves to `src/registry/layouts/<id>` by the usual steps
  and stays in the lab as a registered layout (`app-frame-01`, `workspace-frame-01` and `command-stage-01` so far).
- **Patterns** (`#/catalog/patterns`): recipes for whole screens (`src/registry/patterns/<id>`), each with its behavior, what
  is free to change and a live example. They are not items: no level, status or install, and not in search.
- **Templates**: the complete example apps, kept apart, each with a live full-page preview.
- **Component page**: a live preview in a frame, with a state switcher (the states from the component's metadata),
  light, dark or both side by side, comfortable, compact or both, full or narrow width, and a Properties panel that
  edits the preview. Tabs: Overview (purpose, scenarios, states, version, approval status, what it is built from and
  what uses it), Usage (the type-checked example), API (typed props), Source (the real files) and Install (shadcn
  and CLI commands).
- **Collection** (top bar) and **Collections**: add components, save named sets, export or import a manifest
  (`personal-ui/collection@1`, read by `ui install --manifest`). Saved collections live in the browser.
- Ctrl or Cmd + K jumps to any page, component or template.

**Previews come from stories** (`src/catalog/stories/`): one `story("<id>", { render, base, controls, states })` per
component and primitive. A preview is its own hash route, `#preview/<id>?state=&theme=&density=&p=<json>`, rendered
in an iframe by `src/catalog/preview/`. Controls for registry components are derived from the typed props
(booleans, strings, numbers and string-literal unions); stories list controls explicitly where a component has no
`*Props` (primitives). The registry build fails when a component or primitive has no story, so every component has a preview and
new ones cannot ship without one.

**Source of truth.** Each item's `meta.json` holds descriptive fields only (id, title, category, summary, tags,
platforms, status, version, source, license, exports, and for catalog use `level`, `purpose`, `scenarios`, `states`;
templates and layouts also name their full-page `previews` route). `scripts/build-registry.ts` derives the rest from
the source: npm dependencies (with the versions in `package.json`), shadcn primitives from `@/components/ui/*`
imports, dependencies on other items from `@/registry/*` imports, public props from the `*Props` types, file lists
and line counts, and the "added" date from git.

**Outputs.** `registry.json` (shadcn schema, validated by `shadcn registry validate`), `public/r/*.json` (from
`shadcn build`, git-ignored) and `src/catalog/registry-index.generated.json` (the compact index and health report).
Primitives are catalogued in the index but are not emitted as registry items, so their source is not duplicated.
Customised primitives (currently `slider` and `command`) ship inside the items that use them, along with the packages and
primitives they import, so consumers get our version.
Files install to the same `src/registry/...` paths, so imports between items need no rewriting.

**Health checks** (a failure stops `npm run build`, and is printed by `npm run dev`): metadata complete and valid, unique ids,
id matches folder, level valid for its folder, preview routes registered, a story for every component and primitive,
every `src/components/ui` file catalogued, exports exist, imports resolve, items only import primitives,
hooks, utils and other items (and other items by file, never by bare folder: the shadcn CLI rewrites
`@/registry/blocks/<item>` into a path that does not exist), no Electron or Node imports, no import cycles, provenance recorded for imported
items. Hardcoded colours, the missing test suite, and a composite or template without `purpose`, `scenarios` or `states` are
warnings.

**Installing into another project** (verified in a clean `shadcn init -t vite -b base -p nova` app):

1. Add to `components.json` (the style must be `base-nova`):
   `"registries": { "@personal-ui": "http://localhost:5173/r/{name}.json" }`. Point it at wherever `public/r` is
   hosted; items reference each other by `@personal-ui/<id>`, so the host can change without a rebuild.
2. Apply the theme once: `npx shadcn@latest add @personal-ui/calm-theme --overwrite`. Without `--overwrite`
   the CLI only adds new tokens (success, warning, info) and keeps the project's existing colours.
3. Optional providers: `npx shadcn@latest add @personal-ui/app-providers --overwrite` replaces the template's
   `theme-provider.tsx` and adds density. Copy the pre-paint script from this project's `index.html`.
4. Install items: `npx shadcn@latest add @personal-ui/<id>`. Dependencies resolve automatically.

Verified on 2026-12-20: the 22 components and layout added in Phases 2 and 3 (`app-toolbar` through `master-detail-01`)
installed with `ui install` into a clean `shadcn init -t vite -b base -p nova` app, passed its `npm run build`, and
rendered together in a browser with no console errors. The check is manual; it needs network access and a local server
for `public/r`.

Heads-up: before 2026-12-21 the theme item wrote the density rules without the `--` prefix (`spacing:` instead of
`--spacing:`), so compact density did nothing in apps installed from the registry. If an app was installed earlier,
run `ui install calm-theme` again and delete the two leftover `spacing: ...;` lines in its stylesheet (they are
harmless but invalid; the shadcn CLI merges rather than replaces).

Heads-up: shadcn's own `scroll-area.tsx` has an unused `React` import that fails a fresh Vite project's strict build
(this repo patches its copy; see `licenses/THIRD_PARTY.md`). Registry items therefore avoid `ScrollArea`; use a div with
`overflow-auto`. Other known upstream-file issues are listed under "Working with shadcn" in `AGENTS.md`.

Heads-up: `forms-01` replaces `src/components/ui/slider.tsx` with our accessible version; wrap the app in
`TooltipProvider` when installing anything that uses the sidebar.

## 9. Desktop starter (`starters/electron`)

A standalone Electron + React project that new desktop apps start from. Its renderer is a normal shadcn/Vite app
whose design system was installed from this registry (`theme`, `app-providers`, the `desktop-adapter`, `status-bar`, `log-panel`, `command-palette`, `empty-state` and `error-panel` components, `workspace-split-01`,
and what they depend on); its Electron side is built once and tested. Read `starters/electron/README.md` for
commands, the security model table, and how to add a native capability.

- **Layers:** `electron/shared` (zod-validated IPC contracts), `electron/main` (windows, menu, dialogs, settings,
  logging, handlers), `electron/preload` (the fixed `window.desktop` API), `src/` (renderer).
- **The boundary:** renderer code never imports Electron or Node. It uses the `DesktopAdapter` from the `desktop-adapter` component;
  `src/desktop/electron-adapter.ts` is the one file that touches `window.desktop`. In a plain browser the item's
  browser adapter is used, so every desktop screen also runs on the web.
- **Hardening:** context isolation, sandbox, no Node integration, strict CSP, renderer served from `app://` (not
  `file://`), validated and sender-checked IPC, opaque file ids instead of paths, denied permissions and new windows,
  https-only external links, and Electron fuses (no run-as-node, no inspector, asar only, no file-protocol privileges).
- **Verified by:** 74 unit tests (main-process logic, including a fuzzed path guard), 29 integration tests that drive
  the real app, and 8 smoke tests against the packaged binary. See the README for what each rule is tested by.

## 10. Agent workflow (`scripts/ui.mjs`)

Agents get UI from the registry instead of generating it. One dependency-free CLI does the retrieval and install, and
ships through the registry itself (`shadcn add @personal-ui/ui-cli`), so any project, including the starter, has it.

| Command | What it does | Measured output (estimate: chars / 4) |
|---|---|---|
| `patterns [<id>]` | starting points for whole screens, by workflow; with an id its behavior, freedom and example | about 130 tokens per pattern; one with its example 1,900, without it 600 |
| `categories` | categories with ids, plus counts by level | small |
| `search "<words>"` | top matches across primitives, composites, layouts and templates; `--level`, `--category`, `--state`, `--platform`; approved only unless `--include-experimental`; says what it holds back | 70 to 110 tokens |
| `info <id>` | level, purpose, scenarios, states, import path, typed props, exported types, dependencies, type-checked example | 580 to 1,150 tokens |
| `install <id...>` / `install --manifest <file>` | primitives through plain shadcn; components through the registry (theme once, registry in `components.json`, preview, install, verify, record) | about 60 tokens |
| `manifest create <id...>` / `manifest check <file>` | write or validate a collection (`personal-ui/collection@1`) | small |
| `report [--only <dir>]` | registry items installed; lines reused vs written; items a feature imports | about 270 tokens |

For scale, reading one template's source costs about 4,200 tokens (`data-view-01`) to 11,000 (`dashboard-01`). Search
is component-level: it ranks composites and layouts above the primitives they are built from, and both above templates
on equal matches, so an agent can find one component without reading a template. A broad query can still put a template
first (it contains all the parts); add `--level composite` for a single component.

**Install is safe by construction.** It previews with `shadcn add --dry-run` and refuses before writing anything if
existing files would be overwritten (the shadcn CLI otherwise writes new files, then stops at a prompt and still exits 0,
leaving a half install). After installing it checks that every file the item declares exists, and only then writes the
manifest. Unapproved items, and approved items that depend on unapproved ones, are refused.

**Data it reads** (built by `npm run registry:build`, served next to the items): `r/index.json` (the search index, about
5 KB for the whole catalog), `r/patterns.json` and `r/docs/<id>.json` (props, types, example, files). Props and types
come from the TypeScript types; the example is each item's `example.tsx`.

**Search quality** is measured, not assumed (`tests/cli/search-quality.test.ts`, run by `npm test`): keyword ranking
with a synonym table, rarer-word weighting, and a rule that most of the query's words must match.

| Query set | Result |
|---|---|
| Tuning (written while building; 28 queries) | 28 / 28 |
| Held-out v1 / v2 / v3 (seen during tuning or used to find a bug) | 11 / 11, 13 / 14, 13 / 13 |
| Held-out v4 (template-level queries; written before an earlier round of fixes) | 11 / 12 |
| Held-out v5 (24 component-level queries, written before the first run against the component index; the current clean estimate) | 23 / 24 (96%) |
| Things the catalog does not have (video player, kanban, ...) | return nothing |

The clean number is small-sample and the misses are real: paraphrases with no shared words, and queries where a template
and its component both fit ("workspace picker in the sidebar header" returns `sidebar-07` above `team-switcher`).
A query written for a template also counts as answered by any component that template is built from. When search misses, add the everyday word to `SYNONYMS` in `scripts/ui.mjs` or a
`keyword` to the item, then write a new held-out set to measure the change. The scores are a ratchet in the tests.

**Demonstrated.** A CSV explorer page was built in a copy of the starter using only `AGENTS.md` and the CLI: 213 lines
of feature code (including a parser with 18 tests) composing `data-view-01`, `desktop-01` and `feedback-01`; 76 unit
and 30 real-Electron tests pass, including every starter security test. This was run by the same agent that wrote the
tooling, so it validates the mechanics and the information supplied, not how a fresh agent behaves. Running a blind
trial and measuring tokens against a no-catalog baseline is Phase 7.

**Fresh-agent trial (2026-12-20).** A separate agent, given only `docs/ai-integration.md`, built a run-browser app
(searchable, sortable list with filters, detail pane, chart, logs, two-run comparison, delete confirmation) in a new
Vite project. It reused 13 catalog components and 8 primitives, wrote its own list rows, a compare table and the app
shell, and the build, type-check and browser checks passed. It found real problems, now fixed: long descriptive queries
returned nothing (search now ignores words found nowhere in the catalog); `app-providers` and `calm-theme` were
unknown to the CLI and `sonner` could not be installed (both are now installable setup items, and `app-providers`
ships the themed Toaster); overwrite errors did not say what to re-run; the guide did not say to search with
`--include-experimental`. Its one component gap became `metric-comparison`. A "list row with checkbox, title and meta"
is a candidate but has been needed once; add it when a second app needs it. This is one small trial, not a measurement
of token savings.

## 11. Adding or changing an item

The full workflow (ten steps, from finding the gap to owner approval) is `docs/contributing.md`. In short: search first,
extend before adding, register under a category from `src/registry/categories.json`, add a story and a search query,
pass `npm run build`, prove the install in a clean Vite app, and leave `status` as `experimental` for the owner.

## 12. Known gaps

- Not built yet: pilot apps and token measurements, and an MCP server (add one only if the CLI proves insufficient).
  Catalog cards use icons, not screenshot thumbnails.
- Fourteen components added in Phases 2 and 3 are still `experimental`, so default search omits them; agents need
  `--include-experimental` (the search output names the held-back matches). Approving them is the owner's decision.
- Search is keyword-based. Agents must be ready to try other words or `--level composite`.
- Template previews are full-page frames without property controls; only components and primitives have controls.
- Primitive stories are small hand-written demos, not exhaustive variant galleries.
- A collection's `config` (properties chosen in the catalog) is recorded in the manifest but not applied by
  `ui install`; saved collections live in the browser's storage, not in the repo.
- The Electron starter's `app-providers` copy (theme and density) predates the preview-pinning props
  (`forcedTheme`, `forcedDensity`); they are only used by the catalog, so it was left as is.
- The CLI needs Node 20+ and network access to run the shadcn CLI.
- The desktop starter is verified on Linux only. No code signing, notarization, installers or auto-update yet.
- The registry is served from the dev server on localhost. Hosting it elsewhere, with access control, is untested.
- The install flow is covered by tests against a stubbed shadcn CLI and verified by hand in a clean project; it is not
  part of an automated test against the real one.
- UI is verified by hand in a browser; `npm test` covers the registry tooling and the catalog's pure logic.
  `npm run test:browser` repeats, in headless Chromium, the behaviours that broke before (`tests/browser/`); it needs
  `pnpm install` in `starters/electron` and `npx playwright-core install chromium-headless-shell`.
  `npm run qa:previews` (dev server running) automates crashes, console errors and overflow across every preview; there is no
  screenshot-diff visual regression of the catalog yet.
- Apps are checked by `starters/electron/scripts/review.mjs` (`pnpm run review` there). It serves the app's browser version on
  sample data with a fixed clock, opens each screen in `tests/screens.json` in each view, and measures layout, keyboard and,
  with axe-core, WCAG A and AA. A picture counts as changed only when people could see the difference. How usable a screen
  is stays out of it: the `usability-review` skill judges that from the pictures. `tests/browser/review.test.ts` plants one
  fault per check.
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
