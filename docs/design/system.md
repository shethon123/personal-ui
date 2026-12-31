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
| `card` / `popover` | Panels, menus. In light `card` also fills text fields, outline buttons and the active tab, so they look the same on the canvas and on a panel | white |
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
things (sidebar, icon rail) use rem. Fixed px is for hairlines and for content with a size of its own, such as a chart's plot
or an image. `DensityProvider` stores the choice (`localStorage` key `density`);
an inline script in `index.html` applies it before first paint. Switch with `DensityToggle` or the palette.
Comfortable is the default.

## 4. Navigation

- One active-state treatment, set with `isActive` on the sidebar button. Default sidebar: white chip.
  `spacious` sidebar: primary tint with accent-coloured text and a 20px icon.
- Widths of the shared sidebars: icon rail 3rem; default sidebar 16rem (`SidebarLayout`); spacious 18rem (`DashboardLayout`);
  mobile sheet 18rem. Keep these when you use them. Other panes, and whether there is a sidebar at all, are up to the app.
- Icons: lucide only, 16px (20px in the spacious sidebar).
- Collapsed to the icon rail, labels stay in the DOM (visually hidden) and a tooltip names each icon.
- Breadcrumbs show the path; the last item is the current page and is not a link.

## 5. Interaction rules

**Keyboard**
- Every interactive element is reachable with Tab and shows a visible focus ring
  (`focus-visible:ring-3 ring-ring/50`). Never remove an outline without replacing it.
- Escape closes the topmost overlay (dialog, menu, palette). Enter or Space activates. Arrow keys move
  inside groups: toggle groups, radio groups, menus, the pane resize handle, sliders.
- Global shortcuts, in apps that have the feature: Ctrl or Cmd + K opens the command palette (`command-palette` registers
  it); Ctrl or Cmd + B toggles a sidebar that can collapse. An app without them leaves the keys unused. New shared
  shortcuts use Ctrl/Cmd, must not clash with these or the browser, are listed here, and have a palette entry where there is one.
  Register shortcuts once, at document level, in the capture phase. They wait while a dialog, sheet or drawer is open
  (`useModalGuard`), except to close their own.
- A palette lists navigation and preferences (theme, density). Add new global actions to it.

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
  `docs/design/patterns.md` for the starting points and for what each app decides itself, and
  `starters/electron/docs/design-guide.md` for how to compose a screen.

## 6. Component contract

Typed props for data, labels, actions and state; no hardcoded app names, demo data or business logic;
loading, error, empty and disabled states where relevant; composition and a few purposeful variants over many
near-identical files; native functionality through callbacks or injected adapters, never by importing Electron
or Node. Persistence (layout sizes, preferences) is injected, not done inside a component.

Apps adjust a component through its props, its variants and, where it takes one, `className` for place and size. Colours,
radius, focus ring, states and internals are the component's own.

## 7. Inventory

New registry items are `experimental` and stay so until they have been used in a real app; only the owner promotes an item to
`approved`. Each item's status is in its `meta.json` and shown by `npm run ui -- search`, `info` and the catalog. shadcn/ui primitives count as `approved` (they are
upstream code; those we changed are listed in `docs/contributing.md`, "shadcn files") and are catalogued in `src/registry/primitives.json`.

| Level | What | Where |
|---|---|---|
| Primitive | every file in `src/components/ui` (shadcn/ui, some with our changes) | `src/components/ui`, metadata in `src/registry/primitives.json` |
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
Primitives are catalogued in the index, but shadcn's unchanged ones are not emitted as registry items: apps get them from shadcn.
Each file that we changed, and each hook of ours, is delivered by exactly one item, its owner, and whatever uses it depends on
that item. The full list, and how to refresh a file safely: `docs/contributing.md`, "shadcn files".
Files install to the same `src/registry/...` paths, so imports between items need no rewriting.

**Health checks** (a failure stops `npm run build`, and is printed by `npm run dev`): metadata complete and valid, unique ids,
no file delivered by two items, an owner for every customised primitive and every hook,
id matches folder, level valid for its folder, preview routes registered, a story for every component and primitive,
every `src/components/ui` file catalogued, exports exist, imports resolve, items only import primitives,
hooks, utils and other items (and other items by file, never by bare folder, and re-exported only by a relative path: the
shadcn CLI rewrites the other forms into a path that does not exist; the rules are in `scripts/import-rules.ts`), no Electron or Node imports, no import cycles, provenance recorded for imported
items. These are only warnings, so the build passes with them: hardcoded colours, no `example.tsx`, a composite, layout or template
without `purpose`, `scenarios` or `states`, and a standing note that components are verified by hand. Hardcoded colours in
primitives are not reported unless an item ships the file.

**Installing into another project** (verified in a clean `shadcn init -t vite -b base -p nova` app):

1. Add to `components.json` (the style must be `base-nova`):
   `"registries": { "@personal-ui": "http://localhost:5173/r/{name}.json" }`. Point it at wherever `public/r` is
   hosted; items reference each other by `@personal-ui/<id>`, so the host can change without a rebuild.
2. Apply the theme once: `npx shadcn@4.24.1 add @personal-ui/calm-theme --overwrite`. Without `--overwrite`
   the CLI only adds new tokens (success, warning, info) and keeps the project's existing colours.
3. Optional providers: `npx shadcn@4.24.1 add @personal-ui/app-providers --overwrite` replaces the template's
   `theme-provider.tsx`, or the app's own, and adds density. Copy the pre-paint script from this project's `index.html`.
4. Install items: `npx shadcn@4.24.1 add @personal-ui/<id>`. Dependencies resolve automatically. `ui install <id>` does steps 1,
   2 and 4 and protects the app's files and colours (section 10), which plain shadcn does not; prefer it where the CLI is
   available.

`npm run test:install` checks this with the real shadcn CLI, in new npm and pnpm apps and, for every item, in the
starter: each template alone, then every item with its documented example, through the app's own type check, lint and build, and
native controls in light and dark. It needs a network and takes minutes, so it is not part of `npm test`. How the items look in an app is still checked by hand.

The shadcn CLI is pinned to the version in `package-lock.json` (`SHADCN` in `scripts/ui.mjs`). That does not pin the content of
shadcn's own primitives, which come from ui.shadcn.com as they are on the day of the install.

`color-scheme` (dark native controls and scrollbars) comes with the theme in `@layer base`, under `:where()`, so an app's own
setting wins. In an app installed before 2026-12-27 it arrives with the next item or `calm-theme`.

Heads-up: before 2026-12-21 the theme item wrote the density rules without the `--` prefix (`spacing:` instead of
`--spacing:`), so compact density did nothing in apps installed from the registry. If an app was installed earlier,
run `ui install calm-theme` again and delete the two leftover `spacing: ...;` lines in its stylesheet (they are
harmless but invalid; the shadcn CLI merges rather than replaces).

Heads-up: wrap the app in `TooltipProvider` when installing anything that uses the sidebar.

## 9. Desktop starter (`starters/electron`)

A standalone Electron + React project that new desktop apps start from. Its renderer is a normal shadcn/Vite app
whose design system was installed from this registry (`calm-theme`, `app-providers`, the `desktop-adapter`, `status-bar`, `log-panel`, `command-palette`, `empty-state` and `error-panel` components, `workspace-split-01`,
and what they depend on); its Electron side is built once and tested. Read `starters/electron/README.md` for
commands, the security model table, and how to add a native capability.

- **Layers:** `electron/shared` (zod-validated IPC contracts), `electron/main` (windows, menu, dialogs, settings,
  logging, handlers), `electron/preload` (the fixed `window.desktop` API), `src/` (renderer).
- **The boundary:** renderer code never imports Electron or Node. It uses the `DesktopAdapter` from the `desktop-adapter` component;
  only `src/main.tsx` reads `window.desktop`, and hands it to the adapter in `src/desktop/`. In a plain browser the item's
  browser adapter is used, so every desktop screen also runs on the web.
- **Hardening:** context isolation, sandbox, no Node integration, strict CSP, renderer served from `app://` (not
  `file://`), validated and sender-checked IPC, opaque file ids instead of paths, denied permissions and new windows,
  https-only external links, and Electron fuses (no run-as-node, no inspector, asar only, no file-protocol privileges).
- **Verified by:** unit tests (main-process logic, including a fuzzed path guard), integration tests that drive
  the real app, and smoke tests against the packaged binary. See the README for what each rule is tested by.

## 10. Agent workflow (`scripts/ui.mjs`)

Agents get UI from the registry instead of generating it. One dependency-free CLI does the retrieval and install, and
ships through the registry itself (`shadcn add @personal-ui/ui-cli`), so any project, including the starter, has it.

| Command | What it does | Measured output (estimate: chars / 4) |
|---|---|---|
| `patterns [<id>]` | starting points for whole screens, by workflow; with an id its behavior, freedom and example | about 130 tokens per pattern; one with its example 1,900, without it 600 |
| `categories` | categories with ids, plus counts by level | small |
| `search "<words>"` | top matches across primitives, composites, layouts and templates; `--level`, `--category`, `--state`, `--platform`; approved only unless `--include-experimental`; says what it holds back | 70 to 110 tokens |
| `info <id>` | level, purpose, scenarios, states, import path, typed props, exported types, dependencies, type-checked example | 580 to 1,150 tokens |
| `install <id...>` / `install --manifest <file>` | primitives, components and setup items in one step: check, build in a temporary folder, compare, apply, record | about 60 tokens |
| `updates [<id...>]` / `update <id...>` | in an app: what is newer and what was edited there / bring items up to date, stopping at edited files | small |
| `manifest create <id...>` / `manifest check <file>` | write or validate a collection (`personal-ui/collection@1`) | small |
| `report [--only <dir>]` | registry items installed, and recorded ones whose files are gone; lines reused vs written; items a feature imports | about 270 tokens |

For scale, reading one template's source costs about 4,200 tokens (`data-view-01`) to 11,000 (`dashboard-01`). Search
is component-level: it ranks composites and layouts above the primitives they are built from, and both above templates
on equal matches, so an agent can find one component without reading a template. A broad query can still put a template
first (it contains all the parts); add `--level composite` for a single component.

**Install checks first and changes last.** What it keeps, replaces and can undo is in `docs/ai-integration.md`, "What an install
changes". How it works:

1. Check the arguments, take the lock, and only then read `components.json`, the manifest and the registry. So no install acts
   on what another one was still changing.
2. Resolve all ids at once. Unapproved items, and approved items that depend on unapproved ones, are refused.
3. Run shadcn once in a temporary staging folder, with stand-ins that record the package commands instead of running them.
   shadcn itself cannot be asked: its dry run reports conflicts that are only a `"use client"` line, and on a real one it writes
   the new files, stops at a prompt and still exits 0.
4. Compare each staged file with the app's, and merge the stylesheet so that the app's values win. A conflict stops here.
   The hashes in the manifest only tell the reader which files nobody edited; they never decide what is written.
5. Apply: packages first, so a failed download has touched no source file; then the files, each compared again just before it is
   written; the manifest last, with a hash of each installed file. A failure undoes this, but only where a file still
   holds what the install wrote.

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
| Things the catalog does not have (video timeline, kanban, ...) | return nothing |

The clean number is small-sample and the misses are real: paraphrases with no shared words, and queries where a template
and its component both fit ("workspace picker in the sidebar header" returns `sidebar-07` above `team-switcher`).
A query written for a template also counts as answered by any component that template is built from. When search misses, add the everyday word to `SYNONYMS` in `scripts/ui.mjs` or a
`keyword` to the item, then write a new held-out set to measure the change. The scores are a ratchet in the tests.

**Tried, not measured.** Two small trials (a CSV explorer in the starter, and a run-browser app by a separate agent given only
`docs/ai-integration.md`) worked and led to fixes in search, install and the guides. They check the mechanics, not token
savings. Running a blind trial and measuring tokens against a no-catalog baseline is Phase 7.

## 11. Known gaps

- Not built yet: pilot apps and token measurements, and an MCP server (add one only if the CLI proves insufficient).
  Catalog cards use icons, not screenshot thumbnails.
- New components start `experimental`, so default search omits them and names them as held back; agents use
  `--include-experimental` when no approved item suits. Approving them is the owner's decision.
- A "list row with checkbox, title and meta" is a catalog candidate that one app has needed; add it when a second one does.
- Search is keyword-based. Agents must be ready to try other words or `--level composite`.
- Template previews are full-page frames without property controls; only components and primitives have controls.
- Primitive stories are small hand-written demos, not exhaustive variant galleries.
- A collection's `config` (properties chosen in the catalog) is recorded in the manifest but not applied by
  `ui install`; saved collections live in the browser's storage, not in the repo.
- The CLI needs Node 20 or later (this repository and the starter need the versions in `engines`) and network access to run the shadcn CLI.
- The desktop starter is tested on Linux. On Windows only its packaging and packaged tests were run (passed on 2026-12-27);
  macOS is untested. Details: "Known limits" in the starter's README. No code signing, notarization, installers or auto-update yet.
- Charts use `recharts` 3.8.0, the version shadcn's `chart` pins, so that the catalog tests what apps get. What that means
  for an app: `docs/ai-integration.md`, "Charts and Recharts". A test keeps the version here in step, but cannot notice that
  shadcn changed its pin.
- The registry is served from the dev server on localhost. Hosting it elsewhere, with access control, is untested. The dev server
  reads `/r/*.json` from the disk for each request, answers 404 for what is not there, and lets requests wait until the build
  beside it has ended (`scripts/registry-server.ts`, held by `tests/registry/registry-server.test.ts`, and for a real start by
  `tests/install/dev-server.test.ts`).
- `range-bars` and `async-search-dialog` have not been tried with a real screen reader. Their names, roles, live region and
  highlighted option are covered by browser tests only, which cannot tell what a person hears. Do this before approving them.
- Improvements that apps asked for in existing components, recorded but not started: `docs/issues/component-improvements.md`.
- Open installation and distribution issues are listed in `docs/issues/install-reliability.md`. What the finished
  phases had to achieve, and the tests that hold it: `docs/roadmap.md`.
- `npm test` covers the install flow against a stubbed shadcn CLI. The real one is covered by `npm run test:install`, on Linux
  only, with npm and pnpm. `install` handles Windows in code that is **unverified**: it has never run on native Windows. Yarn
  and bun are untested, workspaces only tried with pnpm, and registries that need a login are not supported.
- UI is verified by hand in a browser; `npm test` covers the registry tooling and the catalog's pure logic.
  `npm run test:browser` repeats, in headless Chromium, the behaviours that broke before (`tests/browser/`), and opens every item
  page. Do not run it beside `test:install`: on a busy machine its steps run out of time. It needs
  `pnpm install` in `starters/electron` and `npx playwright-core install chromium-headless-shell`.
  Where memory is short, for example a container with 6 GB, pages fail to load or the run reports `ENOMEM`. Then use
  `npm run test:browser -- --no-file-parallelism --maxConcurrency=2`: the same tests, one file and two pages at a time.
  `npm run qa:previews` (dev server running) automates crashes, console errors and overflow across every preview; there is no
  screenshot-diff visual regression of the catalog yet.
- Two more tools come with the starter. `scripts/preflight.mjs` installs a plan's items in a throwaway copy of the app and runs the
  type check, before feature code is written. `scripts/reuse.mjs` follows the imports from the app's entry, so its shares leave out
  files that nothing uses. Neither has run on Windows. Tests: `tests/cli/preflight.test.ts`, `tests/cli/reuse.test.ts`.
- Apps are checked by `starters/electron/scripts/review.mjs` (`pnpm run review` there). It serves the app's browser version on
  sample data with a fixed clock, opens each screen in `tests/screens.json` in each view, and measures layout, keyboard and,
  with axe-core, WCAG A and AA. A picture counts as changed only when people could see the difference. How usable a screen
  is stays out of it: the `usability-review` skill judges that from the pictures. `tests/browser/review.test.ts` plants one
  fault per check.
- The production bundle is large (about 1.1 MB) because of recharts and dnd-kit; split it when it matters.

## ID compatibility

No registry id was removed when the components were extracted from the templates: every id still installs and exports the same
names. Import paths of the form `@/registry/blocks/<block>/<file>` for moved files became
`@/registry/components/<id>/<file>`; bare block barrels are unchanged.
