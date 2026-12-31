# Agent rules

React 19 + TypeScript + Vite + Tailwind v4 + shadcn/ui (`base-nova`, Base UI primitives). This repository is the catalog:
a design system, a component registry, and a desktop starter that apps are copied from.

## Your role decides what you may change

| You are | Follow | You may change |
|---|---|---|
| **Maintaining the catalog** (working in this repository) | this file and `docs/contributing.md` | what the task asks for, within "Permissions" |
| **Building an app** that uses it | the app's own `AGENTS.md`; if it did not start from the starter, `docs/ai-integration.md` | the app only, never this repository. Report reusable gaps as catalog candidates |
| **Maintaining the starter** (`starters/electron`) | this file, and "Electron boundary" and "Commands" in the starter's `AGENTS.md` | the starter. Its spec, plan and approval steps are for the apps made from it, not for you |

### Permissions in the catalog

- A task that asks for a new component allows you to add it, always as `experimental`. Otherwise propose it; do not add it.
- Do not change these without review: existing shared components, statuses, categories, design tokens. If the task itself asks
  for such a change, make that change only, and name the items it affects in your report.
- Only the owner approves an item. Never set `approved` on your own judgment.
- Do not commit or push unless asked. Keep commits focused. Leave changes you did not make alone.

## Same family, not the same app

Apps built from this catalog share a design language (typography, colours, spacing, components) and behavior (keyboard,
focus, states, dialogs). They do not share a layout: each keeps its own identity.

- Start from the app's purpose and what people do in it, not from the components that exist. Navigation, arrangement, sizes
  and what stands out are free. Do not add a sidebar, dashboard or cards because other apps have them.
- UX patterns (`npm run ui -- patterns`) are starting points for whole screens, not templates: adapt, combine, extend or
  leave them out. Usability comes before following one. When none suits, design a custom layout from catalog components.
- How to compose a clear screen (what stands out, grouping, widths, text, numbers): `starters/electron/docs/design-guide.md`.
  How to add a pattern: `docs/design/patterns.md`.

## Component-first

The catalog has four levels: **primitive** (shadcn/ui elements), **composite** (components built from primitives),
**layout** (shells and split panes) and **template** (complete example apps). Build from the *smallest* level that fits.

1. List the UI pieces the work needs, then search for each one: `npm run ui -- search "filter bar"`. Short noun phrases work
   best. Search without a level first; narrow with `--level primitive|composite|layout|template`, `--category` or
   `--state loading` only when that helps. `npm run ui -- categories` lists every item by purpose.
   Prefer approved items; when none suits, add `--include-experimental` and name the ones you used in your report.
2. `npm run ui -- info <id>` prints typed props, an example and dependencies for ONE item. Do not read the registry index,
   templates or an item's source to find a component or learn its API.
3. Import it from `@/registry/components/<id>/<file>`. `ui install` is for apps; here everything is already present.
4. Extend an existing item (with review) before adding a near-duplicate. Add a new one only when search finds nothing suitable
   and more than one app could use it: not every composition is a catalog item.

Do not recreate a component that exists, override shared tokens, add another UI framework, or install a template for one of
its parts. Add no wrapper, abstraction, option or dependency the task does not need, and do no unrelated refactoring.

## Commands

- The CLI is `npm run ui -- <command>`, always with the `--`. Without it npm keeps every flag for itself:
  `npm run ui install button --dry-run` is a real install. Correct: `npm run ui -- install button --dry-run`.
- `npm run dev` serves the catalog at http://localhost:5173 and rebuilds the registry beside it, printing any failure.
- **Before you finish:** `npm run lint`, `npm test`, `npm run build`. The build runs the registry build and `tsc -b` first, so
  neither needs a run of its own. `npm test` covers the tooling, the docs and search quality, not rendered UI.
- `npm run test:browser` runs the UI regression tests: use it when behavior changed (setup: `docs/design/system.md`, section 11).
  With little memory (page-load timeouts, `ENOMEM`): `npm run test:browser -- --no-file-parallelism --maxConcurrency=2`.
- `npm run test:install` installs the built registry into new npm and pnpm apps and the starter with the real shadcn CLI, then
  type-checks and builds them, and starts `npm run dev` without a registry: use it when a registry item, the theme, the registry
  build, the dev server, the CLI's install or the shadcn version changed. Minutes, not seconds; `-- starter` runs one file. It needs
  a network, pnpm and the Chromium of `test:browser`. Never run the two at the same time: they run out of memory.
- `npm run registry:build` regenerates `registry.json`, the catalog index and `public/r/*.json`, and stops on a failed health
  check. `npm run registry:check` is its first half; it also rewrites the first two. Some checks only warn, hardcoded colours
  among them, so read the output. Both tracked files belong in the commit of a registry change.

## Where things are

- `src/components/ui/` shadcn primitives. `src/registry/components/<id>/` composites, `layouts/<id>/` layouts, `blocks/<id>/`
  templates, `patterns/<id>/` patterns (described, never installed). Existing ids are stable.
- `src/catalog/` the catalog app, with `stories/` (component previews, `#preview/<id>`), `previews/` and `mock/` (template
  previews, listed in `src/catalog/routes.ts`). Stories and mock data never go inside a registry item.

| Before you | Read |
|---|---|
| Add or change an item, or add or refresh a shadcn file | `docs/contributing.md` |
| Write UI behavior (keyboard, states, dialogs, responsive) | `docs/design/system.md`, sections 3 to 6 |
| Touch tokens or colours | `docs/design/system.md`, sections 1 and 2 |
| Change the registry build, the catalog app or the CLI | `docs/design/system.md`, sections 8 and 10 |
| Design a whole screen or a pattern | `starters/electron/docs/design-guide.md`, then `docs/design/patterns.md` |

## Styling rules

- Semantic tokens only (`bg-card`, `text-muted-foreground`, `border`, `text-primary`, `bg-success/10`, `chart-1..5`).
  No hex or oklch values in components. Check light and dark.
- Size with spacing utilities (`h-8`, `gap-2`) so the density setting works; use rem for a width that should not change with
  density. Fixed px is only for hairlines and for content with a size of its own, such as a chart's plot or an image. Do not
  set the root font size. Radius comes from `--radius`.
- Sizing, alignment, arrangement and responsive behavior are design decisions, not deviations: use an item's props and variants
  first, then `className` for its place and size, or a container around it. Do not use `className` to change an item's
  colours, radius, focus ring or states, and do not edit its internals for one screen.
- Active nav item: use `isActive` on the sidebar button, never ad-hoc classes.

## Behavior rules (details in `docs/design/system.md`, section 5)

- Everything is keyboard reachable with a visible focus ring. Esc closes the top overlay.
- Where a screen has a command palette, Ctrl/Cmd+K opens it; where it has a sidebar that can collapse, Ctrl/Cmd+B toggles it.
  Neither is required, but do not give these keys another meaning.
- Use the shared patterns: `EmptyState`, `ErrorPanel`, skeletons with `aria-busy` for loading, `ConfirmDialog`
  for destructive actions, a toast for brief confirmation. No spinner-only loading, no silent failures.

## Look at what you changed

Open UI changes in a browser: the component's catalog page (`#/catalog/items/<id>`) or the template preview. Check in
proportion to the change, and check the console for errors each time.

| Change | Check |
|---|---|
| Wording, an icon, spacing in one place | that place, light and dark |
| A component | also each state it has (populated, loading, empty, error, disabled), both densities, a narrow width, long content, keyboard and focus |
| A screen or a flow | also what stands out first, alignment, resizing, scrolling, and the main task from start to finish, with the mouse and with the keyboard alone |

Look at as few pictures as settle the question: about 0 to 2 for logic, 2 to 4 for a minor UI change, 4 to 8 for a workflow,
12 to 20 for a major layout; more with a stated reason. One agent looks, implementers run targeted tests, and after a fix only
what changed is captured again. A change to a shared item, token or theme still gets the full preview sweep and `test:browser`.
Never remove or weaken a test to save time.

Finish with a short report: what changed and why, items added or affected, checks run with their results, **what you could not
check**, and catalog candidates if you found any. Never report a check as passed that you did not run. (Apps use the longer
format in `starters/electron/docs/agent-workflow.md`.)

## Desktop (`starters/electron`)

- Work from that folder with pnpm (the catalog uses npm). Its commands are in its `AGENTS.md`. Its build does not type-check, so
  run `pnpm run typecheck` as well.
- Renderer code never imports Electron or Node; it uses the `DesktopAdapter` from the `desktop-adapter` component. How to add a
  native capability, for one app or for all: the starter's README, "Add a native capability".
- Never expose `ipcRenderer` or a generic invoke, accept a file path from the renderer, relax the CSP, or turn on
  Node integration. The security tests must keep passing; do not weaken them to make a change fit.
- Its files must work alone: `npm run new-app` copies only that folder, so its docs repeat the rules an app needs and never
  rely on a file outside it.
- Do not hand-edit `src/registry` or `src/components/ui` in the starter. Refreshing them safely: `docs/contributing.md`,
  "shadcn files".
