# personal-ui

A private, agent-friendly UI design system and component registry. It gives every app I build the same design language, the
same behavior and the same reusable building blocks, so a new app starts from approved parts instead of from scratch. It does
not give them the same layout: each app keeps its own identity.

Built with React 19, TypeScript, Vite, Tailwind v4 and shadcn/ui (`base-nova` style, Base UI primitives).

## What it accomplishes

- **One design system ("Calm").** Semantic tokens for colour, type, radius and density, in light and dark, with
  comfortable and compact density. See [`docs/design/system.md`](docs/design/system.md).
- **A private shadcn registry.** Components, layouts and templates are built into `public/r/*.json` and installed into
  any app with `npx shadcn@4.24.1 add @personal-ui/<item>`. Install the single component you need, not a whole screen.
- **A component catalog.** Opens at `/`. Browse primitives, composites and layouts with live previews (properties,
  states, light and dark, comfortable and compact), typed props, source, install commands and approval status;
  complete example apps are in a separate Templates section. Select components and export them as a collection
  manifest.
- **UX patterns.** Recipes for whole screens, chosen by what people do: the behavior to keep, what is free to change, and a
  tested example. Starting points, not templates; an app may combine them, change them or design its own layout. See
  [`docs/design/patterns.md`](docs/design/patterns.md).
- **An agent CLI.** Coding agents search the catalog at component level, read typed props and install items without
  reading source files, which keeps generated apps consistent. Rules for agents are in [`AGENTS.md`](AGENTS.md).
- **A desktop starter.** An Electron + React starter with secure IPC, dialogs, settings, logging, packaging and tests, in
  [`starters/electron`](starters/electron).

## Levels

| Level | What | Count |
|---|---|---|
| Primitive | shadcn/ui elements (`src/components/ui`), catalogued; apps get them from shadcn, except the few this catalog changed | 37 |
| Composite | one registry item per reusable component, e.g. `data-table`, `filter-bar`, `empty-state`, `confirm-dialog`, `team-switcher`, `log-panel`, `command-palette`, `editable-table` | 55 (52 approved, 3 experimental) |
| Layout | structure, e.g. `workspace-frame-01` | 5 |
| Template | complete examples assembled from components: `dashboard-01`, `data-view-01`, `forms-01`, `feedback-01`, `sidebar-07`, `desktop-01` | 6 |

Patterns are not a level, because there is nothing to install. There are 2: `task-focused` and `master-detail`.

New items start as `experimental` until approved. Each item has typed props, an `example.tsx`, a `meta.json` (level,
purpose, scenarios, states) and a catalog story, and must pass the registry build's checks (no app-level imports, no
Electron or Node). Hardcoded colours only give a warning. The template ids keep working and now compose the components.

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173 (catalog and previews)
npm run build      # registry build, type-check, production build
npm run lint
npm test           # registry tooling: CLI, install flow, search-quality ratchet
npm run test:install   # real installs into new npm, pnpm and starter apps: type check, build, dark mode (needs a network and pnpm)
npm run test:browser   # UI behaviour in headless Chromium (setup in docs/design/system.md)
npm run test:browser -- --no-file-parallelism --maxConcurrency=2   # the same tests, fewer pages at once, for little memory
```

Template previews are hash routes listed in `src/catalog/routes.ts` (for example `#reference-dashboard`, `#data-view-01`); component previews are `#preview/<id>`, rendered from `src/catalog/stories`.

## Starting an app

```bash
npm run new-app -- ../invoice-tool --name "Invoice Tool" --spec my-spec.md   # or /new-app in Claude Code
```

This copies the Electron starter, names it, installs it with pnpm (`npm install -g pnpm` once per machine) and makes a
first local commit. Apps share one package store, so each new one adds only a few MB. Leave out `--spec` to get a
template. Then open Claude Code in the new folder:

| Type | When |
|---|---|
| `/app-plan` | First. Turns `APP_SPEC.md` into `PLAN.md` and waits for your approval |
| `/app-build` | Every session after that. Builds the next step in `PLAN.md` |
| `/app-build --all` | Instead, to build everything that is left in one run: Sonnet agents write the code, in parallel where the plan allows. Commits locally, never pushes, and stops for decisions that are yours. `--model opus` or `haiku` changes the agents' model |
| `/app-review` | At the end, or to check progress. Tests against the spec, measures every screen, and lists catalog gaps. `--all` ends with it |
| `/usability-review` | Any time, best in a new session. An AI's opinion on how clear the screens are, from pictures and the spec alone |
| `/catalog-add <app folder>` | Here in personal-ui. Adds a gap you said yes to, as experimental |

`pnpm run review` in an app takes a picture of every screen in its `tests/screens.json` on sample data, light and dark, and
measures it: contrast, cut-off or overlapping text, keyboard, errors, requests to other places. No AI, same result every time.
An older app can be checked from here without changing it:
`node starters/electron/scripts/review.mjs ../my-app --screens my-screens.json`.

To see what a session cost in time, tokens and checks: `node scripts/build-stats.mjs ~/.claude/projects/<app>/<session>.jsonl`.

## Using the CLI

```bash
npm run ui -- patterns                                 # starting points for whole screens; add an id to read one
npm run ui -- search "filter bar" --level composite    # find one component (or --level primitive|layout|template)
npm run ui -- info filter-bar                          # typed props, states and example for one item
npm run ui -- install filter-bar                       # install and record in personal-ui.manifest.json
node scripts/ui.mjs updates                            # in an app: what is newer, and what was edited there
node scripts/ui.mjs update filter-bar --dry-run        # in an app: what an update would change; without --dry-run it does it
npm run ui -- manifest create data-table filter-bar --out my.collection.json
npm run ui -- install --manifest my.collection.json    # install a saved collection
npm run ui -- report --only src/features/my-app        # what was reused
```

## Project layout

```
src/components/ui/        shadcn primitives
src/registry/components/  reusable components (index.ts, example.tsx, meta.json each)
src/registry/layouts/     reusable layouts
src/registry/patterns/    UX patterns (pattern.json and example.tsx; described, never installed)
src/registry/blocks/      templates (complete examples built from the components)
src/catalog/              catalog app, component stories, template previews, mock data
scripts/                  registry build, agent CLI and new-app
.claude/skills/           /new-app and /catalog-add (the app skills are in the starter)
starters/electron/        Electron desktop starter
docs/design/              design system doc and screenshots
tests/                    CLI and registry tests
licenses/THIRD_PARTY.md   record of every third-party import
```

## Principles

- Semantic tokens only; sizes use spacing utilities so density works. Layout, sizing and emphasis are each app's own.
- Everything is keyboard reachable with a visible focus ring. Where an app has them, Ctrl/Cmd+K opens the
  command palette and Ctrl/Cmd+B toggles the sidebar.
- Shared patterns for empty, error and loading states and destructive confirmation; no silent failures.
- Native features arrive as callbacks or adapters, never as direct Electron or Node imports in registry code.
