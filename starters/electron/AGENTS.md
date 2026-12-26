# Agent rules: desktop app built on personal-ui

Electron + React + TypeScript. The UI comes from the personal-ui registry; Electron plumbing (window, menu, dialogs,
settings, logging, IPC, packaging) already exists and is tested. Build features from existing items; do not rebuild UI.
Full workflow and examples: `docs/agent-workflow.md`.

## Spec, plan, approval

`APP_SPEC.md` says what the app must do (the owner writes it). `PLAN.md` says what was agreed, what is done and what is
next (you keep it). Do not write feature code until `PLAN.md` says the owner approved the plan. The skills `app-plan`,
`app-build`, `app-review` and `usability-review` in `.claude/skills/` hold the steps; agents without skills can read those files.
`/app-build --all` builds the whole plan with `app-implementer` agents and may commit locally, never push.

## Same family, not the same app

This app shares its design language (typography, colours, spacing, components) and behavior (keyboard, focus, states,
dialogs) with the owner's other apps. It does not share their layout: it should look like itself.

- Start from the app's purpose and what people do in it. `node scripts/ui.mjs patterns` lists starting points for whole
  screens; `patterns <id>` says what to keep, what is free, and shows an example. Adapt, combine, extend or skip them.
- Navigation, arrangement, sizes and what stands out are yours to choose. No sidebar, dashboard or cards out of habit.
- Usability comes before following a pattern. When none suits, design a custom layout from catalog components; that is not
  a deviation.

## Catalog-first workflow

1. **Understand** the requirement. List the UI pieces it needs (a table, a file picker, an empty state...).
2. **Search** for each piece, one at a time. Output is a few lines per match. Prefer the smallest level that fits
   (`--level primitive|composite|layout|template`); templates are complete example apps, so install one only when you
   need most of it, never for a single part:
   `node scripts/ui.mjs search "filter bar with search box" --level composite`
   If nothing matches, run `node scripts/ui.mjs categories`, try other words, then decide whether a small wrapper
   in your feature is enough. Never invent an item id.
3. **Read only what you chose:** `node scripts/ui.mjs info <id>` prints the import path, typed props, dependencies
   and a working example. Do not read the item's source files to learn its API.
4. **Install** with the CLI, not by copying code: `node scripts/ui.mjs install <id> [<id>...]`
   (add `--dry-run` first if unsure). It applies the theme once and records items in `personal-ui.manifest.json`.
5. **Implement** your logic in `src/features/<feature>/`, composing the items through their typed props and callbacks.
   Keep data and rules out of UI items; pass them in.
6. **Verify:** `pnpm run typecheck`, `pnpm test`, and for anything touching Electron `pnpm run test:e2e`.
   Look at the screen in light and dark (`pnpm run web` shows the renderer in a browser).
7. **Report** in this shape (see the template in `docs/agent-workflow.md`): plan with registry ids and why, what was
   installed, new code (from `node scripts/ui.mjs report --only src/features/<feature>`), deviations, test results.

## Approval policy

Items are `experimental` until the owner approves them; search shows only `approved` items by default and says what
it is holding back. Use `--include-experimental` only if the task allows unreviewed items, and say so in the plan.

## Rules

- Do not hand-edit `src/registry/`, `src/components/ui/`, `src/hooks/` or `src/lib/utils.ts`. Refresh them with
  `npx shadcn@latest add @personal-ui/<id> --overwrite`. If an item lacks something, wrap it in your feature; if the
  gap is general, report it for the personal-ui repo instead of forking here.
- Style only with semantic tokens (`bg-card`, `text-muted-foreground`, `text-primary`...). No hex or oklch values,
  no new UI libraries. Use spacing utilities, never fixed pixel sizes (density depends on it).
- Handle loading, empty and error states with the `empty-state` and `error-panel` components and confirm destructive actions
  with the `confirm-dialog` component. Everything must work by keyboard.
- Give the browser version (`pnpm run web`) sample data, never real data, and list each new screen, dialog and error state in
  `tests/screens.json`, so that `pnpm run review` can look at it.

## Electron boundary (do not weaken)

- Renderer code never imports `electron` or Node modules. It uses the `DesktopAdapter` (`useDesktop()`).
- A new native capability is a new IPC channel: zod contract in `electron/shared/contracts.ts`, handler in
  `electron/main/handlers.ts` with a unit test, a preload method, an adapter method, an e2e test that includes invalid
  and hostile input. Steps are in `README.md`.
- Never expose `ipcRenderer` or a generic invoke, accept a file path from the renderer, relax the CSP, or enable Node
  integration. The security tests must keep passing; do not edit them to make a change fit.

## Commands

This app uses pnpm: add packages with `pnpm add`, never `npm install`. Never edit files inside `node_modules`: they are
shared with other apps.

`pnpm run dev` (Electron with reload) | `pnpm run web` (browser only) | `pnpm run typecheck` | `pnpm test` |
`pnpm run test:e2e` | `pnpm run package` | `pnpm run test:packaged` | `pnpm run review` (pictures and measurements of
every screen, on sample data) | `node scripts/ui.mjs help`
