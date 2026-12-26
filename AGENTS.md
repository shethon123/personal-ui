# Agent rules

React 19 + TypeScript + Vite + Tailwind v4 + shadcn/ui (`base-nova`, Base UI primitives). Detail lives in
`docs/design/system.md`; read it before changing tokens, adding a registry item, or writing UI behavior.

## Same family, not the same app

Apps built from this catalog share a design language (typography, colours, spacing, components) and behavior (keyboard,
focus, states, dialogs). They do not share a layout: each keeps its own identity.

- Choose a layout from the app's purpose and what people do in it. Navigation, arrangement, sizes and what stands out are
  free. Do not add a sidebar, dashboard or cards because other apps have them.
- UX patterns (`npm run ui -- patterns`) are starting points for whole screens, not templates: adapt, combine, extend or
  leave them out. Usability comes before following one. When none suits, design a custom layout from catalog components.
- Detail, and how to add a pattern: `docs/design/patterns.md`.

## Component-first development

The catalog has four levels: **primitive** (shadcn/ui elements), **composite** (components built from primitives),
**layout** (shells and split panes) and **template** (complete example apps). Build from the *smallest* level that fits.
Never regenerate UI the catalog already has, and never install a template when you need one of its parts.

1. List the UI pieces the requirement needs (a table, a filter bar, an empty state, a confirm dialog...).
2. Search for each piece, one at a time, using the CLI instead of reading source or index files:
   `npm run ui -- search "filter bar with search box"` (a few lines per match; approved items only unless
   `--include-experimental`, which you usually want: many newer components are experimental. Short noun phrases work best). Narrow with `--level composite|primitive|layout|template`, `--category`, `--state loading`.
   `npm run ui -- categories` lists items by purpose (category ids are in `src/registry/categories.json`).
   Components and primitives rank above templates on purpose. Do not open a template to find a component.
3. `npm run ui -- info <id>` prints typed props, types, example, states and dependencies for ONE item.
4. `npm run ui -- install <id>` installs it (primitives through shadcn, components through the registry) and records it
   in `personal-ui.manifest.json`. To install a chosen set, export a collection from the catalog (or
   `npm run ui -- manifest create <id...> --out file`) and run `npm run ui -- install --manifest file`.
5. Implement app-specific logic in feature modules. Reuse typed props and preserve design tokens.
   Do not duplicate, fork or restyle an existing component; if it lacks something general, extend it in its own item.
6. Add a new reusable item only when search finds nothing suitable (see "Adding an item").
7. Finish with the report format in `starters/electron/docs/agent-workflow.md`. Run `npx tsc -b`, `npm run lint`,
   `npm test` and `npm run build`, and try UI changes in a browser.

Agents must not: recreate a component that exists, install a template for one of its parts, override shared
tokens, add another UI framework, write redundant styling, force every app into the dashboard shell, or change this
catalog (items, categories, status) without review. Prefer `approved` items; use `experimental` ones when nothing
approved fits and say so. If you had to create UI the catalog lacks, list it under "Catalog candidates" in your report.
Guides: `docs/ai-integration.md` (for app repositories, short), `docs/contributing.md` (adding to the catalog),
`docs/design/patterns.md` (choosing and adapting layouts),
`docs/design/system.md` (design and registry detail).

`npm run ui -- report --only <folder>` shows what a feature reused. Browse visually at http://localhost:5173
(Patterns, Components, Templates, Collections); every component has a preview with properties, states, light and dark,
and both densities.

## Commands

- `npm run dev` serves at http://localhost:5173. Template previews are hash routes, listed in `src/catalog/routes.ts`
  (for example `#reference-dashboard`, `#data-view-01`); component previews are `#preview/<id>`, from stories. Vite DevTools is off; `VITE_DEVTOOLS=1` turns it on.
- `npm run build` (runs the registry build, then type-checks), `npm run lint`, `npm test` (the registry tooling: CLI,
  install flow, and a search-quality ratchet). `npm run test:browser` runs the UI regression tests (setup: `docs/design/system.md`).
- `npm run registry:build` regenerates `registry.json`, the catalog index and `public/r/*.json`, and fails on any
  health check failure. `npm run build` runs it first; `npm run dev` runs it in the background and prints any failure. Commit `registry.json` and the index.
- Lint errors in shadcn-generated `src/components/ui/*` are known; do not add new ones in our own code.

## Layout

- `src/components/ui/` shadcn primitives (catalogued in `src/registry/primitives.json`, never copied into the registry).
- `src/registry/components/<id>/` composites, one registry item per component. `src/registry/layouts/<id>/` layouts.
  `src/registry/patterns/<id>/` patterns: a description and an example, never installed and never imported by an item.
  `src/registry/blocks/<id>/` templates, which only compose components (a template must not require another template).
- `src/catalog/` the catalog app (opens at `/`), `stories/` (one preview story per component and primitive),
  `previews/` and `mock/` (template previews). Stories and mock data never go inside a registry item.
- Dependencies, props, states' types and health are derived from source; do not write them in `meta.json`.
- Existing ids are stable (`dashboard-01`, `data-view-01`, ...). They remain installable and now compose the extracted
  components; import extracted pieces from `@/registry/components/<id>/<file>`.

## Adding an item

A new component needs: a folder under `src/registry/components/<id>/` with an `index.ts` barrel, `example.tsx` (a minimal
usage, type-checked with the app and shown to agents) and `meta.json` with `level`, `purpose`, `scenarios`, `states`,
`category` (an id from `src/registry/categories.json`, the one place categories are defined; the registry build fails on an unknown id; category is separate from `level`), `platforms`, `keywords` and `status: experimental`; a `story("<id>", ...)` in `src/catalog/stories/` so it can
be previewed (the registry build fails without one); and two or three natural-language queries for it in
`tests/cli/search-quality.test.ts` (search quality may only go up: the `MIN` ratchet). It must pass `registry:check`:
no app-level imports, no Electron or Node, no hardcoded colours. Items import each other by file
(`@/registry/components/x/file`), never by bare folder; the shadcn CLI mangles bare folders.
Registry components take typed props, never hardcode app names or data, never import Electron or Node, and expose
loading, empty, error and disabled states where relevant. Native features arrive as callbacks.

## Styling rules

- Semantic tokens only (`bg-card`, `text-muted-foreground`, `border`, `text-primary`, `bg-success/10`, `chart-1..5`).
  No hex or oklch values in components. Check light and dark.
- Size with spacing utilities (`h-8`, `gap-2`), never fixed px, so the density setting works. Do not set the
  root font size. Radius comes from `--radius`.
- Active nav item: use `isActive` on the sidebar button, never ad-hoc classes.

## Behavior rules (details in docs)

- Everything is keyboard reachable with a visible focus ring. Esc closes the top overlay.
  Ctrl/Cmd+K opens the command palette, Ctrl/Cmd+B toggles the sidebar.
- Use the shared patterns: `EmptyState`, `ErrorPanel`, skeletons with `aria-busy` for loading, `ConfirmDialog`
  for destructive actions, a toast for brief confirmation. No spinner-only loading, no silent failures.

## Desktop (`starters/electron`)

- Commands run from that folder, with pnpm (the catalog itself uses npm): `pnpm install`, `pnpm run dev`, `pnpm test`,
  `pnpm run test:e2e`, `pnpm run package`, `pnpm run test:packaged`.
- Renderer code never imports Electron or Node; it uses the `DesktopAdapter` from the `desktop-adapter` component. A new native capability
  is a new channel in `electron/shared/contracts.ts` (zod request and response), a handler with injected dependencies,
  a preload method, an adapter method, and tests including invalid and hostile input. See its README.
- Never expose `ipcRenderer` or a generic invoke, accept a file path from the renderer, relax the CSP, or turn on
  Node integration. The security tests must keep passing; do not weaken them to make a change fit.
- Refresh installed design-system files with `npx shadcn@latest add @personal-ui/<item> --overwrite`; do not hand-edit
  `src/registry` or `src/components/ui` in the starter.

## Working with shadcn

- After every `npx shadcn@latest add`: the CLI emits `from "cn"` (shadcn's own helper package). Change it to
  `from "@/lib/utils"` in `src/components/ui/*` so there is one import point, then run
  `npm uninstall cn next-themes` (the CLI re-adds both) and discard `"use client"` noise. Pass `--overwrite` only when the file
  has no local changes. `slider.tsx` (thumb aria-label) and `sonner.tsx` (local theme provider) are customized.
- Base UI uses a `render` prop, not `asChild`. Theme comes from `src/components/theme-provider.tsx`, not
  next-themes.
- Record every import (source URL, date, license, modifications) in `licenses/THIRD_PARTY.md`.
