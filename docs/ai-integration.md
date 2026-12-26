# Using personal-ui from an app repository

For AI coding agents building a new app. **A new desktop app needs none of the setup below:** use `npm run new-app`
(README, "Starting an app"). This page is for projects that did not start that way.
 Read this once; use the CLI for everything else. The point: reuse the
catalog's UI instead of generating it, so every app shares the Calm look and behavior while keeping its own layout and
identity.

## Paste into the app's `AGENTS.md`

```md
## UI: personal-ui (component-first)
UI comes from the personal-ui registry (`@personal-ui`). Full rules: <path or URL to personal-ui>/docs/ai-integration.md.
0. New screen? Start from what people do there. `node <personal-ui>/scripts/ui.mjs patterns` lists starting points: adapt,
   combine or skip them, and design a custom layout from catalog components when none suits.
1. List the UI pieces the requirement needs (table, filter bar, empty state, confirm dialog...).
2. Search before writing: `node <personal-ui>/scripts/ui.mjs search "<2-4 words>" --include-experimental` (one piece at a
   time; results show each item's status). `info <id>` for props and an example, `install <id>` to add it.
3. Install only what you need. Never install a template for one of its parts.
4. Compose installed components in feature code. Do not copy, fork or restyle them; do not edit `src/registry/*` or
   `src/components/ui/*`; do not override design tokens.
5. If nothing fits, build it in the app with semantic tokens and the standard states, and list it under
   "Catalog candidates" in your report. Never change the personal-ui catalog yourself.
```

## One-time setup

1. Project: `npx shadcn@latest init -t vite -b base -p nova` (style must be `base-nova`).
2. `components.json`: `"registries": { "@personal-ui": "<registry-url>/r/{name}.json" }`.
3. Use the CLI with `--registry <url|folder>` or `$PERSONAL_UI_REGISTRY`. The first `ui install` adds the registry to
   `components.json` and applies the Calm theme.
4. Providers: `ui install app-providers` adds ThemeProvider, DensityProvider and the themed `Toaster`
   (`@/components/ui/sonner`; render it once, then call `toast()` from `sonner`). Wrap the app in them, and in
   `TooltipProvider` if you install anything that uses tooltips or the sidebar. Copy the pre-paint script from
   personal-ui's `index.html`.
5. In a project you just created, the first install may stop with "existing files differ" (shadcn's starter files, for
   example `tooltip.tsx`). Nothing is hand-edited yet, so re-run the command it prints with `--overwrite`.
6. Leave the scaffolded `src/lib/utils.ts` and its `cn` import as they are; personal-ui's own rule about that is for
   personal-ui.

## Workflow

1. **Analyze** the requirement: what do people do here, how often, with what in front of them? For a new screen, look at
   the starting points (`patterns`, then `patterns <id>`) before choosing a layout. Keep the behavior they describe; the
   arrangement is yours to change, combine or replace. Then **list** the UI elements.
2. **Search** each element: `search "<words>" --include-experimental` (about 100 tokens). Short noun phrases work best
   ("status indicator", "sort selector", "path input"); words about your own domain ("loss", "epoch") are ignored, so
   describe the UI, not the app. Narrow with `--level`, `--category`, `--state`, `--platform`. If a query finds nothing,
   try one or two nouns, then `categories`, which lists every item by purpose. A miss is information, not a reason to build.
3. **Prefer approved** items when two fit equally. Many newer components are still experimental; using one is fine, say so in the report.
4. **Install** the smallest piece (`install <id>`); dependencies resolve themselves. Collections: `install --manifest`.
5. **Compose** in feature modules (`src/features/<name>`): app logic and layout live here; components take typed props
   and callbacks. Layouts differ per app: a sidebar, dashboard or cards only where the work calls for them. When neither a
   pattern nor a layout fits, a custom layout from catalog components is the right answer, not a deviation.
6. **Follow Calm**: semantic tokens only (no hex or oklch), spacing utilities not fixed px (so density works), lucide
   icons with labels on icon-only buttons, shared states (`EmptyState`, `ErrorPanel`, skeletons, `ConfirmDialog`).
7. **Create** a UI component only when search finds nothing. Keep it small, typed, and token-only.
8. **Report** (format in `starters/electron/docs/agent-workflow.md`), including `Catalog candidates`: new components
   that look reusable, with path and one line on why. The owner decides whether they enter the catalog.

## Do not

Recreate a component that exists; install a template for a part; override shared tokens; add another UI framework
(Material, Chakra, Ant...); write redundant styling; edit installed registry or `ui` files (refresh with
`npx shadcn@latest add @personal-ui/<id> --overwrite`); change the personal-ui catalog without review and approval.

## Desktop (Electron)

Renderer code never imports Electron or Node; it uses `DesktopAdapter` (`desktop-adapter`). Components take native
features as callbacks (for example `PathInput.onBrowse`). See `starters/electron/README.md`.

## Token budget

Do not read the registry, the catalog source or templates to find a component. `search` then `info <id>` for one item
is enough. Add `--stats` to see the size of any CLI answer.
