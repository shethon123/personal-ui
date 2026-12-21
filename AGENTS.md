# Agent rules

React 19 + TypeScript + Vite + Tailwind v4 + shadcn/ui (`base-nova`, Base UI primitives). Detail lives in
`docs/design/system.md`; read it before changing tokens, adding a registry item, or writing UI behavior.

## Catalog-first development

Read the app requirements. Search the registry index (`src/catalog/registry-index.generated.json`: ids, summaries,
tags, status, public props, dependencies; far smaller than the source) for a suitable layout and components. Select the smallest set of items, reuse their typed props, and preserve their design tokens.
Implement app-specific logic in feature modules. Do not regenerate existing UI, introduce arbitrary styling,
or modify shared code without a documented reason. Add a new reusable item only when no suitable one exists.
Run `npx tsc -b`, `npm run lint` and `npm run build` before finishing, and try UI changes in a browser.

## Commands

- `npm run dev` serves at http://localhost:5173. Previews are hash routes, listed in `src/App.tsx`
  (for example `#reference-dashboard`, `#data-view-01`). Vite DevTools is off; `VITE_DEVTOOLS=1` turns it on.
- `npm run build` (runs the registry build, then type-checks), `npm run lint`.
- `npm run registry:build` regenerates `registry.json`, the catalog index and `public/r/*.json`, and fails on any
  health check failure. `npm run dev` and `npm run build` run it first. Commit `registry.json` and the index.
- Lint errors in shadcn-generated `src/components/ui/*` are known; do not add new ones in our own code.

## Layout

- `src/components/ui/` shadcn primitives. `src/registry/blocks|layouts/<item>/` our reusable items, each with
  `meta.json` (status `experimental` until the owner approves). `src/catalog/` previews, mock data and the
  catalog app (opens at `/`). Dependencies, props and health are derived from source; do not write them in meta.json.
- A new item needs: `index.ts` barrel, `meta.json` with `previews` routes registered in `src/App.tsx`, and it
  must pass `registry:check` (no app-level imports, no Electron or Node, no hardcoded colours). Items import
  each other by file (`@/registry/blocks/x/file`), never by bare folder; the shadcn CLI mangles bare folders.
- Registry components take typed props, never hardcode app names or data, never import Electron or Node, and
  expose loading, empty, error and disabled states where relevant. Native features arrive as callbacks.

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

- Commands run from that folder: `npm run dev`, `npm test`, `npm run test:e2e`, `npm run package`, `npm run test:packaged`.
- Renderer code never imports Electron or Node; it uses the `DesktopAdapter` from `desktop-01`. A new native capability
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
