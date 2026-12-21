# personal-ui

A private, agent-friendly UI design system and component registry. It gives every app I build the same look, the same
behavior and the same reusable building blocks, so a new app starts from approved parts instead of from scratch.

Built with React 19, TypeScript, Vite, Tailwind v4 and shadcn/ui (`base-nova` style, Base UI primitives).

## What it accomplishes

- **One design system ("Calm").** Semantic tokens for colour, type, radius and density, in light and dark, with
  comfortable and compact density. See [`docs/design/system.md`](docs/design/system.md).
- **A private shadcn registry.** Reusable blocks and layouts are built into `public/r/*.json` and installed into any app
  with `npx shadcn@latest add @personal-ui/<item>`.
- **A catalog app.** Opens at `/` and shows every item with previews, typed props, dependencies and health checks.
- **An agent CLI.** Coding agents search the catalog, read typed props and install items without reading source files,
  which keeps generated apps consistent. Rules for agents are in [`AGENTS.md`](AGENTS.md).
- **A desktop starter.** An Electron + React starter with secure IPC, dialogs, settings, logging, packaging and tests, in
  [`starters/electron`](starters/electron).

## Registry items

| Item | What it is |
|---|---|
| `dashboard-01` | Dashboard screen with stat tiles and charts |
| `data-view-01` | Searchable, filterable data table |
| `forms-01` | Form patterns and validation |
| `feedback-01` | Empty, error, loading and confirm patterns |
| `sidebar-07` | Collapsible app sidebar and navigation |
| `desktop-01` | `DesktopAdapter` contract with a browser implementation, so renderer code never touches Electron or Node |
| `workspace-split-01` | Split-pane workspace layout |

New items start as `experimental` until approved. Each item has typed props, an `example.tsx`, a `meta.json` and must
pass `npm run registry:check` (no app-level imports, no Electron or Node, no hardcoded colours).

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173 (catalog and previews)
npm run build      # registry build, type-check, production build
npm run lint
npm test           # registry tooling: CLI, install flow, search-quality ratchet
```

Previews are hash routes listed in `src/App.tsx` (for example `#reference-dashboard`, `#data-view-01`).

## Using the CLI

```bash
npm run ui -- search "searchable table with filters"   # find items
npm run ui -- info data-view-01                        # typed props and example for one item
npm run ui -- install data-view-01                     # install and record in personal-ui.manifest.json
npm run ui -- report --only src/features/my-app        # what was reused
```

## Project layout

```
src/components/ui/        shadcn primitives
src/registry/blocks/      reusable blocks (index.ts, example.tsx, meta.json each)
src/registry/layouts/     reusable layouts
src/catalog/              catalog app, previews, mock data
scripts/                  registry build and agent CLI
starters/electron/        Electron desktop starter
docs/design/              design system doc and screenshots
tests/                    CLI and registry tests
licenses/THIRD_PARTY.md   record of every third-party import
```

## Principles

- Semantic tokens only; sizes use spacing utilities so density works.
- Everything is keyboard reachable with a visible focus ring; Ctrl/Cmd+K opens the command palette, Ctrl/Cmd+B toggles
  the sidebar.
- Shared patterns for empty, error and loading states and destructive confirmation; no silent failures.
- Native features arrive as callbacks or adapters, never as direct Electron or Node imports in registry code.
