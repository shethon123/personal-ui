# Using personal-ui from an app repository

For AI coding agents building a new app. Read this once; use the CLI for everything else. The point: reuse the
catalog's UI instead of generating it, so every app shares the Calm look while keeping its own layout.

## Paste into the app's `AGENTS.md`

```md
## UI: personal-ui (component-first)
UI comes from the personal-ui registry (`@personal-ui`). Full rules: <path or URL to personal-ui>/docs/ai-integration.md.
1. List the UI pieces the requirement needs (table, filter bar, empty state, confirm dialog...).
2. Search before writing: `node <personal-ui>/scripts/ui.mjs search "<2-5 words>" --level composite` (one piece at a time).
   `info <id>` for props and an example, `install <id>` to add it. Add `--include-experimental` when nothing approved fits.
3. Install only what you need. Never install a template for one of its parts.
4. Compose installed components in feature code. Do not copy, fork or restyle them; do not edit `src/registry/*` or
   `src/components/ui/*`; do not override design tokens.
5. If nothing fits, build it in the app with semantic tokens and the standard states, and list it under
   "Catalog candidates" in your report. Never change the personal-ui catalog yourself.
```

## One-time setup

1. Project: `npx shadcn@latest init -t vite -b base -p nova` (style must be `base-nova`).
2. `components.json`: `"registries": { "@personal-ui": "<registry-url>/r/{name}.json" }`.
3. Theme once: `npx shadcn@latest add @personal-ui/calm-theme --overwrite`. Optional: `app-providers` (theme and density).
4. Use the CLI with `--registry <url|folder>` or `$PERSONAL_UI_REGISTRY`. `ui install` does steps 3 and the item install.
5. Wrap the app in `TooltipProvider` if you install anything that uses tooltips or the sidebar.

## Workflow

1. **Analyze** the requirement; **list** the UI elements.
2. **Search** each element: `search "<words>"` (about 100 tokens). Narrow with `--level`, `--category`, `--state`,
   `--platform`. `categories` shows what exists, grouped by purpose. A miss is information, not a reason to build.
3. **Prefer approved** items. Experimental items are allowed when nothing approved fits; say so in the report.
4. **Install** the smallest piece (`install <id>`); dependencies resolve themselves. Collections: `install --manifest`.
5. **Compose** in feature modules (`src/features/<name>`): app logic and layout live here; components take typed props
   and callbacks. Layouts differ per app; do not force the dashboard shell on everything.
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
