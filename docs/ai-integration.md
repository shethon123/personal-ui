# Using personal-ui from an app repository

For AI coding agents building an app. **A new desktop app needs none of the setup below:** use `npm run new-app`
(README, "Starting an app"), and follow the `AGENTS.md` it comes with. This page is for projects that did not start that way.
The point: reuse the catalog's UI instead of generating it, so every app shares the Calm look and behavior while keeping its
own layout and identity.

Run every command below in the app's folder. `node scripts/ui.mjs` is the catalog's CLI, which setup step 3 copies into the app.

## Paste into the app's `AGENTS.md`

```md
## UI: personal-ui (component-first)
UI comes from the personal-ui registry (`@personal-ui`). Full rules: <path or URL to personal-ui>/docs/ai-integration.md.
0. New screen? Start from what people do there. `node scripts/ui.mjs patterns` lists starting points: adapt, combine or skip
   them, and design a custom layout from catalog components when none suits.
1. List the UI pieces the requirement needs (table, filter bar, empty state, confirm dialog...). Use what is already in
   `src/registry` and `src/components/ui` first.
2. Search before writing, one piece at a time and without a level first: `node scripts/ui.mjs search "<2-4 words>"`. When no
   approved item suits, repeat with `--include-experimental` and name the experimental items you use in the plan and the
   report. `node scripts/ui.mjs info <id>` for props and an example, `node scripts/ui.mjs install <id>` to add it.
3. Install only what you need. Never install a template for one of its parts. Before you overwrite or refresh a file, check it
   with `git status` and `git log`: if it has local changes, committed or not, ask first. `app-providers` overwrites unasked.
4. Compose installed components in feature code. Layout, sizing, alignment, supported variants and responsive behavior are
   yours; `className` may place and size a component, not change its colours, radius, focus ring or states. Do not copy or
   fork components, edit `src/registry/*` or `src/components/ui/*`, or override design tokens.
5. If nothing fits, build it in the app with semantic tokens and list it under "Catalog candidates" in your report. Never
   change the personal-ui catalog yourself.
6. Everything works by keyboard, with a visible focus ring and a label on every icon-only button. Show loading, empty and
   error states. Confirm destructive actions with `confirm-dialog`.
7. Before you finish, run this app's own build, lint and test scripts, then do its main task from start to finish in the
   running app. Report what you could not check.
8. Do not commit or push unless asked.
```

Claude Code reads `AGENTS.md` by itself only when there is no `CLAUDE.md`. If the app has one, put `@AGENTS.md` on a line of its
own at the top of it, outside backticks and code blocks.

## One-time setup

1. **Project.** New: `npx shadcn@4.24.1 init -t vite -b base -p nova`. Existing: its `components.json` must say
   `"style": "base-nova"`.
2. **Registry.** `npm run dev` in the personal-ui folder serves it at `http://localhost:5173/r`. Add it to the app's
   `components.json`, with the address it has for you:
   `"registries": { "@personal-ui": "http://localhost:5173/r/{name}.json" }`
3. **CLI.** `npx shadcn@4.24.1 add @personal-ui/ui-cli` adds `scripts/ui.mjs`. It has no dependencies.
4. **Theme and providers.** `node scripts/ui.mjs install app-providers`. **This replaces the colour tokens in the app's
   stylesheet with Calm's, and `src/components/theme-provider.tsx`, without asking.** In an app that has its own, check those
   files and ask first. Any first install applies the theme, and so does a later one if the app changed Calm's accent colour
   (`--primary`) for light and dark: pass `--skip-theme` there. The first install also adds the registry to `components.json` if
   step 2 was skipped.
5. **Wire them up.** Wrap the app in `ThemeProvider` and `DensityProvider`, and in `TooltipProvider` if you use tooltips or the
   sidebar. Render `<Toaster />` from `@/components/ui/sonner` once, then call `toast()` from `sonner`. Copy the pre-paint
   script from personal-ui's `index.html` into the app's, so the saved theme and density apply before the first paint.
6. **Leave `cn` alone.** The app's `src/lib/utils.ts` and components use that package. Rewriting its imports and uninstalling
   `cn` and `next-themes` are steps for the personal-ui repository only.

The commands name one shadcn version, the one the registry is built and tested with, and `ui.mjs` runs the same. That does not
pin shadcn's own primitives: they are downloaded as they are upstream on the day you install them.

**Where the CLI looks:** `--registry`, then `$PERSONAL_UI_REGISTRY`, then `components.json`.

| Source | Search, `info`, `patterns` | Install |
|---|---|---|
| URL in `components.json`, ending in `/r/{name}.json` | yes | yes; this is what files are installed from |
| `--registry http://localhost:5173/r` (with the `/r`) | yes | yes; becomes the `components.json` entry if there is none |
| `--registry <personal-ui>/public/r`, a folder | yes, with no server running | no: installing needs a served URL in `components.json` |

## Workflow

The block above holds the rules; this adds what helps to follow them.

1. **Analyze** what people do here, how often, with what in front of them. For a new screen, look at `patterns`, then
   `patterns <id>`: keep the behavior it describes; the arrangement is yours to change, combine or replace. Make the main action
   or fact stand out, keep the frequent task to few steps, and put what is rarely needed one step away.
2. **Search** with short noun phrases ("status indicator", "sort selector", "path input"). Describe the UI, not the app: words
   the catalog does not know are ignored. Narrow with `--level`, `--category` or `--state` only when that helps. If a query
   finds nothing, try one or two nouns, then `categories`, which lists every item by purpose. `search`, then `info <id>` for one
   item, is enough: do not read the registry, the catalog source or templates.
3. **Install** the smallest piece; dependencies resolve themselves. An experimental item needs `--include-experimental` here too.
   A saved collection: `install --manifest <file>`.
4. **Compose** in feature modules (`src/features/<name>/`): app logic and layout live here; components take typed props and
   callbacks. A sidebar, dashboard or cards only where the work calls for them.
5. **Follow Calm**: semantic tokens only (no hex or oklch), spacing utilities so density works (fixed px only for hairlines
   and content with a size of its own, such as a chart), lucide icons, shared states (`EmptyState`, `ErrorPanel`, skeletons,
   `ConfirmDialog`). Ctrl/Cmd+K and Ctrl/Cmd+B belong to the command palette and the sidebar where an app has them; an app
   without them does not need them.
6. **Create** a UI component only when search finds nothing: small, typed, in the feature that uses it. Add no wrapper, option
   or dependency the requirement does not need, and no other UI framework (Material, Chakra, Ant...).

## Installing over existing files

What protects a file that is already there depends on what you install:

| `install` of | `--dry-run` names the files | Without `--overwrite` |
|---|---|---|
| A catalog item | yes | stops before replacing or adding its files. On a first install the theme and `components.json` have changed by then |
| A primitive (`button`) | no | stops at a file that differs; other files may already be written |
| `app-providers`, `calm-theme` | no | **replaces files and colour tokens anyway** |

So before you refresh or overwrite anything:

1. Preview with shadcn itself, which names the files in every case and writes nothing:
   `npx shadcn@4.24.1 add button --dry-run`, or `npx shadcn@4.24.1 add @personal-ui/<id> --dry-run`. Add `--diff <file>`
   to see one file's changes. For `calm-theme` it only counts the colour variables; check the stylesheet yourself.
2. Check each file it would overwrite: `git status` for uncommitted changes and `git log --oneline -- <file>` for committed ones.
   Differences can be a newer catalog version or this app's own edits. **If there are local changes, committed or not, or you
   cannot tell, ask before going on.** Unrelated uncommitted work is no obstacle, and neither is a difference of only a
   `"use client"` line: shadcn is not consistent about it, so an install can stop on a primitive nobody edited.
3. `node scripts/ui.mjs install <id> --overwrite`, then read `git diff`.

`slider`, `command` and `sonner` are refused by name because the catalog has its own versions: install an item that uses them, or
`app-providers` for `sonner`. To refresh the CLI: `npx shadcn@4.24.1 add @personal-ui/ui-cli --overwrite`.

**`personal-ui.manifest.json`** records what `ui.mjs install` added: id, version, status, date and files. Keep it in git.
`node scripts/ui.mjs report` reads it, and comparing its version with `info <id>` shows whether a catalog item is out of date.
It does not record `app-providers`, `calm-theme`, the CLI, primitives that came along with an item, or anything added with
`npx shadcn` directly, and it does not know whether you edited a file. To know what is
installed, look in `src/registry` and `src/components/ui`.

## Verify and report

1. **Run the app's own scripts**, with its own package manager: see `package.json`, usually build, lint and test. In a project
   from shadcn's Vite template `npm run typecheck` checks nothing and always passes; `npm run build` does check types.
   Lint may fail on `src/hooks/use-mobile.ts`, which is shadcn's file: report that, do not edit it.
2. **Use the app.** Start it and complete its main task from start to finish, with the mouse and then with the keyboard alone,
   including what happens with no data, wrong input and a cancelled action. A component's catalog preview does not show that
   the app works.
3. **Look at what you changed**, in proportion to the change: "Checking a screen" in
   `starters/electron/docs/agent-workflow.md`. The `pnpm run` commands there belong to the Electron starter; use this app's own.
4. **Report** in the format of that same document, including "Not checked" and "Catalog candidates": new components that look
   reusable, with path and one line on why. The owner decides whether they enter the catalog.

## Desktop (Electron)

Renderer code never imports Electron or Node; it uses `DesktopAdapter` (`desktop-adapter`). Components take native
features as callbacks (for example `PathInput.onBrowse`). See `starters/electron/README.md`, also for adding a native
capability.
