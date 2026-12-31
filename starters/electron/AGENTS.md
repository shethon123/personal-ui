# Agent rules: desktop app built on personal-ui

Electron + React + TypeScript. The UI comes from the personal-ui registry; Electron plumbing (window, menu, dialogs,
settings, logging, IPC, packaging) already exists and is tested. Build features from existing items; do not rebuild UI.
Full workflow and examples: `docs/agent-workflow.md`.

## Spec, plan, approval

`APP_SPEC.md` says what the app must do (the owner writes it). `PLAN.md` says what was agreed, what is done and what is
next (you keep it). Do not write feature code until `PLAN.md` says the owner approved the plan. The skills `app-plan`,
`app-build`, `app-review` and `usability-review` in `.claude/skills/` hold the steps; agents without skills can read those files.
Do not commit or push unless asked; `/app-build --all` builds the whole plan with `app-implementer` agents and counts as
asking, for local commits only.

## Same family, not the same app

This app shares its design language (typography, colours, spacing, components) and behavior (keyboard, focus, states,
dialogs) with the owner's other apps. It does not share their layout: it should look like itself.

- Start from the app's purpose and what people do in it, not from the components that exist. `node scripts/ui.mjs patterns`
  lists starting points for whole screens; `patterns <id>` says what to keep, what is free, and shows an example. Adapt,
  combine, extend or skip them.
- Navigation, arrangement, sizes and what stands out are yours to choose. No sidebar, dashboard or cards out of habit.
- Usability comes before following a pattern. When none suits, design a custom layout from catalog components; that is not
  a deviation.
- **Before you design or restyle a screen, read `docs/design-guide.md`:** what stands out, primary to tertiary actions, grouping,
  widths, text, numbers, labels, pictures, empty states, density. Its values are defaults; depart from one with a reason.
- In short: one thing stands out first, with one primary button per view, because the rest is quieter. More space between
  groups than inside them, and a box needs a reason. Widths follow the content. Use familiar controls and answer every action at once.

## Acting on the user's data

Defaults, not laws: a screen that needs otherwise says why under Decisions in `PLAN.md`.

- Automatic and background work starts predictably and only suggests: it never replaces what the user typed or chose, and an
  empty or late result never clears or overwrites a newer one. An explicit re-run may replace.
- An action on several items says which and how many. Ticked and open are separate; hidden ticked items are counted. "All" is
  never the fallback for destructive or costly work.
- Apply at once (settings, sync) or stage and save; do not mix silently. Staged: drafts survive moving around, Save says what it
  writes, failed and newer edits stay pending, leaving asks first (on closing: `beforeunload`, which the main process confirms).
- One primary action for the current state, the rest behind a menu or section. Say each fact and offer each control once; a
  row shows its most urgent status (monitoring may show several). Never hide errors or open decisions, or leave them to a toast.

## Catalog-first workflow

1. **Understand** the requirement. List the UI pieces each screen, dialog and background job needs. First use what is
   installed: look at the names in `src/registry` and `src/components/ui`.
2. **Search** for each piece, one at a time, without a level first:
   `node scripts/ui.mjs search "filter bar with search box"`
   Output is a few lines per match. Narrow with `--level primitive|composite|layout|template` only when that helps. Prefer
   the smallest level that fits; templates are complete example apps, so install one only when you need most of it, never
   for a single part. If nothing matches, run `node scripts/ui.mjs categories`, try other words, then decide whether a small
   component in your feature is enough. Never invent an item id.
3. **Read only what you chose:** `node scripts/ui.mjs info <id>` prints the import path, typed props, dependencies
   and a working example. Do not read the item's source files to learn its API.
4. **Install** with the CLI, not by copying code: `node scripts/ui.mjs install <id> [<id>...]`
   (add `--dry-run` first if unsure). It keeps this app's colours and records items in `personal-ui.manifest.json`. If it stops
   because existing files differ, it has changed nothing: follow "Update the design system" in `README.md`.
   Run it as shown. With npm it would be `npm run ui -- install <id> --dry-run`: without the `--`, npm keeps the flag and the
   dry run becomes a real install.
   Before the first feature code of a plan, `pnpm run preflight <every id still to install>` (add `--include-experimental` if the
   plan has such items) proves in a throwaway copy that they install and pass the type check. Search working proves neither.
5. **Implement** your logic in `src/features/<feature>/`, composing the items through their typed props and callbacks.
   Keep data and rules out of UI items; pass them in. Compose directly: no wrapper, option or dependency the requirement
   does not need, and no unrelated refactoring.
6. **Verify:** `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, and for anything touching Electron `pnpm run test:e2e`.
   Then look at what you changed (`pnpm run web` shows the renderer in a browser), in proportion to the change: "Checking a
   screen" in `docs/agent-workflow.md`. A fixed defect gets a test that fails without the fix, or say why not; fakes copy the
   shape of real data, never real data.
7. **Report** in this shape (see the template in `docs/agent-workflow.md`): plan with registry ids and why, what was
   installed, new code (from `node scripts/ui.mjs report --only src/features/<feature>`), deviations, test results, and
   what you could not check.

## When something does not work

Limits for attempts that fail, not for work or checks that make progress. Size checks to the change, not to these limits.

- **One failure:** two different fixes or 10 minutes, whichever comes first. Then report it as a blocker. The same command again
  without a change is not a fix.
- **A cause outside this app** (catalog server, an installed item, packages, the machine): 5 minutes to find out what it is, then
  report. No copying by hand, no edit to an installed file, no workaround that hides it.
- **A command that hangs:** give each one a time limit of about three times what it normally takes, and stop only what you started.
- **The report:** what fails, the lines that show it, what you tried, what you think it is, and what you need. Go on with work that
  does not depend on it.

## Approval policy

Items are `experimental` until the owner approves them; only the owner does that. Search shows `approved` items and names the
experimental ones that also match. Use an experimental item when no approved one suits (`--include-experimental`, on `search`
and `install`), and name it, with the reason, in the plan and in the final report.

## Rules

- Do not hand-edit `src/registry/`, `src/components/ui/`, `src/hooks/` or `src/lib/utils.ts`; "Update the design system" in
  `README.md` says how to refresh them. If an item lacks something, compose around it in your feature; if the gap is
  general, report it as a catalog candidate instead of forking here. Never change the personal-ui catalog from an app.
- Style only with semantic tokens (`bg-card`, `text-muted-foreground`, `text-primary`...). No hex or oklch values,
  no new UI libraries. Size with spacing utilities, because density depends on it. Fixed px is only for hairlines and for
  content with a size of its own, such as a chart's plot or an image.
- Composition, sizing, alignment, supported props and variants, emphasis and responsive behavior are yours to design.
  `className` may place and size an item; it may not change its colours, radius, focus ring or states.
- Handle loading, empty and error states with the `empty-state` and `error-panel` components and confirm destructive actions
  with the `confirm-dialog` component. Everything must work by keyboard, with a visible focus ring.
- Where the app has a command palette, Ctrl/Cmd+K opens it; where it has a sidebar that can collapse, Ctrl/Cmd+B toggles it.
  An app without them does not need them.
- Give the browser version (`pnpm run web`) sample data, never real data, and list each new screen, dialog and error state in
  `tests/screens.json`, so that `pnpm run review` can look at it.

## Electron boundary (do not weaken)

- Renderer code never imports `electron` or Node modules. It uses the `DesktopAdapter` (`useDesktop()`).
- A new native capability is a new IPC channel: zod contract in `electron/shared/contracts.ts`, handler in
  `electron/main/handlers.ts` with a unit test, a preload method, a method for the renderer in `src/desktop/`, an e2e test that
  includes invalid and hostile input. It stays in this app; the shared `DesktopAdapter` is not yours to change. Steps are in
  `README.md`, "Add a native capability".
- Never expose `ipcRenderer` or a generic invoke, accept a file path from the renderer, relax the CSP, or enable Node
  integration. The security tests must keep passing; do not edit them to make a change fit. One exception: two tests
  list every channel and every `window.desktop` method, and a new capability adds its own name to those lists (and a stub
  for its dependency), nothing else.

## Commands

This app uses pnpm: add packages with `pnpm add`, never `npm install`. Never edit files inside `node_modules`: they are
shared with other apps.

`pnpm run dev` (Electron with reload) | `pnpm run web` (browser only) | `pnpm run typecheck` | `pnpm run lint` | `pnpm test` |
`pnpm run test:e2e` | `pnpm run package` | `pnpm run test:packaged` | `pnpm run review` (pictures and measurements of
every screen, on sample data; narrow it with `--only <ids> --views <ids|WxH:theme> --baseline <folder>`) |
`pnpm run preflight <ids>` (do these items install here?) | `pnpm run reuse` (reused and own code) | `node scripts/ui.mjs help` |
`node scripts/ui.mjs updates`, then `update <ids> --dry-run` (newer catalog items, and what an update would change)
