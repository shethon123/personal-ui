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
   them, and design a custom layout from catalog components when none suits. Before you design or restyle a screen, read
   <path or URL to personal-ui>/starters/electron/docs/design-guide.md: what stands out, grouping, widths, text, numbers.
1. List the UI pieces the requirement needs (table, filter bar, empty state, confirm dialog...). Use what is already in
   `src/registry` and `src/components/ui` first.
2. Search before writing, one piece at a time and without a level first: `node scripts/ui.mjs search "<2-4 words>"`. When no
   approved item suits, repeat with `--include-experimental` and name the experimental items you use in the plan and the
   report. `node scripts/ui.mjs info <id>` for props and an example, `node scripts/ui.mjs install <id>` to add it.
3. Install only what you need. Never install a template for one of its parts. When an install stops because files differ, it
   has changed nothing. Files it lists as "Not edited since they were installed" hold no edits: `--overwrite` may replace them.
   Check every other file it names with `git status` and `git log` first: if one has local changes, committed or not, ask.
   Run the CLI as `node scripts/ui.mjs`, or as `npm run ui -- <command>`: without the `--`, npm keeps flags like `--dry-run`
   for itself, and the dry run becomes a real install.
   To bring installed items up to date, use `node scripts/ui.mjs updates`, then `update <id> --dry-run` and `update <id>`,
   not `install --overwrite`. If `update` stops at an edited file, ask before `--overwrite`.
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
2. **Registry.** `npm run dev` in the personal-ui folder serves it at `http://localhost:5173/r`. Right after the start a command
   can take a minute: it waits until the registry is built. Add it to the app's `components.json`, with the address it has for you:
   `"registries": { "@personal-ui": "http://localhost:5173/r/{name}.json" }`
3. **CLI.** `npx shadcn@4.24.1 add @personal-ui/ui-cli` adds `scripts/ui.mjs`. It has no dependencies.
4. **Theme and providers.** `node scripts/ui.mjs install app-providers`. A new project gets Calm's colours, and our
   `src/components/theme-provider.tsx` in place of the template's. An app with colours or a provider of its own keeps them: see
   "What an install changes". The first install also adds the registry to `components.json` if step 2 was skipped.
5. **Wire them up.** Wrap the app in `ThemeProvider` and `DensityProvider`, and in `TooltipProvider` if you use tooltips or the
   sidebar. Render `<Toaster />` from `@/components/ui/sonner` once, then call `toast()` from `sonner`. Copy the pre-paint
   script from personal-ui's `index.html` into the app's, so the saved theme and density apply before the first paint.
6. **Leave `cn` alone.** The app's `src/lib/utils.ts` and components use that package. Rewriting its imports and uninstalling
   `cn` and `next-themes` are steps for the personal-ui repository only.

The commands name one shadcn version, the one the registry is built and tested with, and `ui.mjs` runs the same. That does not
pin shadcn's own primitives: they are downloaded as they are upstream on the day you install them.

**Where the CLI looks:** `--registry`, then `$PERSONAL_UI_REGISTRY`, then `components.json`. One install uses one address
throughout.

| Source | Search, `info`, `patterns` | Install |
|---|---|---|
| URL in `components.json`, ending in `/r/{name}.json` | yes | yes; this is what files are installed from |
| `--registry http://localhost:5173/r` (with the `/r`) | yes | yes; becomes the `components.json` entry if there is none |
| `--registry <personal-ui>/public/r`, a folder | yes, with no server running | no: installing needs an http(s) address |
| A private registry: an entry with `headers` or `params`, or a token from `.env` | not supported | no |

## Workflow

The block above holds the rules; this adds what helps to follow them.

1. **Analyze** what people do here, how often, with what in front of them. For a new screen, look at `patterns`, then
   `patterns <id>`: keep the behavior it describes; the arrangement is yours to change, combine or replace. How to compose the
   screen: `starters/electron/docs/design-guide.md`, the one place for that guidance (an app from the starter has it in `docs`).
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

## What an install changes

`install` checks everything before it changes anything: the arguments, `components.json`, the manifest, every id, and the exact
files, which it first builds in a temporary folder. If something is wrong it says what and changes nothing.

`--dry-run` does the same checks and lists what would be created, replaced or in conflict, in files, stylesheet and packages.
It does not try the packages themselves.

- Correct: `npm run ui -- install button --dry-run`, or `node scripts/ui.mjs install button --dry-run`.
- **Wrong: `npm run ui install button --dry-run`. This is a real install:** npm keeps the flag for itself, so the CLI never sees
  it and cannot warn you. The same goes for every other flag.

**For programs:** `install`, `updates`, `update` and `new-app` take `--json` and print one JSON document on stdout, also when
they refuse or fail; prose goes to stderr and exit codes are the same. Its `schema` is `personal-ui/result@1` (new fields may be
added), and `outcome` is `ok`, `dry-run`, `refused`, `failed` (started, then undone as far as possible) or `error`. A dry run
that the real command would refuse says so in `wouldRefuse`. A run stopped by a signal before any change prints nothing.

**Files that differ.** Without `--overwrite` the install stops and names them. Line endings, blank space around the file and a
leading `"use client"` do not count as a difference (the last does in an app with `"rsc": true`). The message sorts the files by
the hashes in `personal-ui.manifest.json`:

- "Not edited since they were installed; the registry has another version": usually a newer one. `--overwrite` loses no edits there,
  and they need no git check.
- "Edited in this app, or installed before this was recorded": the CLI cannot tell which.

For the second kind, before you add `--overwrite`:

1. Check each file: `git status` for uncommitted changes, `git log --oneline -- <file>` for committed ones. To see the
   differences: `npx shadcn@4.24.1 add <name> --diff <file>`, where `<name>` is `button` or `@personal-ui/<id>`.
2. **If there are local changes, committed or not, or you cannot tell, ask before going on.** Unrelated uncommitted work is no
   obstacle.
3. `node scripts/ui.mjs install <id> --overwrite` replaces all the named files, of both kinds. Then read `git diff`.

**The stylesheet.** Calm's colours are applied unasked only over shadcn's untouched defaults. In any other app an install adds
the tokens that are missing (`--success`, `--warning`, `--info`...) and keeps every value the app has, also with `--overwrite`.

- To reset the app's colours to Calm's, with its density and `color-scheme` rules: `install calm-theme --overwrite`. Nothing else
  replaces them. It is refused unless every colour is in one plain `:root` and one plain `.dark` rule of the stylesheet: change
  others by hand.
- An app that sets `--spacing` for the whole page keeps it, so the density setting has no effect there.
- `--skip-theme` leaves the stylesheet alone. Then `bg-success` and the like have no colour, and density has no effect, until you
  add by hand what is missing from `cssVars` and `css` in `<registry address>/calm-theme.json`.

**When an install fails** or is interrupted (Ctrl+C), it puts back the files it changed and removes those it added. It does not
use git, so staged and uncommitted work stays as it was. It leaves alone, and names, any file that something else changed
meanwhile. It cannot undo:

- `node_modules`, and what package scripts did. Run the package manager's `install` to bring `node_modules` back in line;
- a killed process (SIGKILL) or a power cut: nothing is put back, and a package manager it started may still be running. The next
  install warns about it: look at `git status` and `git diff` first.

**One install at a time** per app, or per workspace. `.personal-ui-install.lock`, beside the lockfile, makes a second install stop.
A lock left by a process that died on this machine is taken over, with a warning. One from another machine or container is not:
delete the file that the message names once you are sure that no install is running. Never commit it.

**Not tested:** Windows (it is handled in the code, but has never run on native Windows), yarn and bun. Workspaces were only tried
with pnpm. An app whose `tsconfig` paths lead outside its own folder may be refused; the message says what to change.

**Our versions of shadcn files.** `install` gives the catalog's own `button`, `checkbox`, `radio-group`, `switch`,
`toggle`, `input`, `textarea`, `slider`, `command`, `tabs` and `scroll-area`, by name or with an item that needs them. Our `use-mobile` hook comes only with what needs it. An app that already has shadcn's version of
one gets a conflict the next time an install brings ours: handle it like any other file that differs. `npx shadcn@4.24.1 add tabs`
directly still gives shadcn's file. `sonner` is refused by name: install `app-providers`, which brings it.

The `button.tsx` that `shadcn init` writes, and the template's theme provider, are replaced without `--overwrite` while nobody
has edited them. **An app that takes its primitives from shadcn alone** (no `ui.mjs install`) needs
`npx shadcn@4.24.1 add @personal-ui/button --overwrite` to get the disabled fix: a disabled button, also one that keeps focus,
is dimmed and has no hover or press styles. Re-apply your own edits to the file afterwards.

Known limit: our files always go to `src/hooks` and `src/components/ui`. An app whose `components.json` gives `hooks` another folder
gets shadcn's `use-mobile` there as well, and its components use that one. It works, but fails the lint rules of shadcn's Vite template.
Primitives that come along are only recorded as items when they are in a folder called `ui`.

**Charts and Recharts.** `data-chart`, `chart-area-interactive` and what needs them install `recharts` 3.8.0, the version that
shadcn's own `chart` pins. **An app that already has a newer one is moved down to 3.8.0**, without `--overwrite`, because packages are
no file conflict. `--dry-run` shows it (`packages: ... recharts@3.8.0`): if the app uses `recharts` itself, look there first and
check its charts afterwards. According to its release notes, 3.8.0 lacks later fixes: a tooltip crash on incomplete data and a
memory leak (3.8.1), stacked bars whose values are all zero (3.9.0), and tooltips on touch screens (3.11). A newer version in an
app is not tested here, and the next install of a chart item moves it down again.

To refresh the CLI: `npx shadcn@4.24.1 add @personal-ui/ui-cli --overwrite`. Do that before updating, and when `install tabs`
or `install scroll-area` is refused as a customised primitive: the app's copy is older than these versions of ours.

**`personal-ui.manifest.json`** records what `ui.mjs install` added: id, version, status, date and files of each item, of
`app-providers` and `calm-theme`, and of the primitives that came along, and a hash of each installed file. Keep it in git.
If it is damaged, `install` and `report` stop rather than replace it: repair it, or restore it from git.
`node scripts/ui.mjs report` reads it, and `updates` shows what is out of date.
It does not record the CLI, or anything added with `npx shadcn` directly. A manifest from before 2026-12-27 has no hashes, so
every file that differs counts as edited or not known until an install records it. To know what is installed, look in
`src/registry` and `src/components/ui`.

## Updating an app

The catalog moves on; an app keeps the files it installed until they are updated. Two commands do that, with the registry
served as for an install. **Commit the app first:** the commands do not use git or need a clean tree, but after a successful
`--overwrite` there is no backup of what it replaced.

```bash
node scripts/ui.mjs updates                          # what is installed, what is newer, what you edited; changes nothing
node scripts/ui.mjs update data-table --dry-run      # the files it would add, replace and skip, and packages; changes nothing
node scripts/ui.mjs update data-table filter-bar     # then run the app's build and tests, and read git diff
```

**An app with an older CLI** answers `Unknown command "updates"`. Get the new one first, which replaces only
`scripts/ui.mjs` (check `git log -- scripts/ui.mjs` in case the app changed it):

```bash
npx shadcn@4.24.1 add @personal-ui/ui-cli --overwrite
```

To only look, without changing the app's copy: `node <personal-ui>/scripts/ui.mjs updates --cwd <app folder>`.

For each file the CLI knows what the registry gives now, what the app has, and (in `personal-ui.manifest.json`) what was
installed. So it can tell who changed it:

| The file | `update` |
|---|---|
| Not edited here, newer in the registry | replaces it |
| Missing here | adds it |
| Edited here, unchanged in the registry | keeps it, also with `--overwrite` |
| Edited here and changed in the registry | stops, with nothing changed |
| Differs, with no record (manifest from before 2026-12-27) | stops the same way: it may be edited |

When it stops, it names the files and the items that need them. It updates none of the request, because half an item can
break an app. Choose:

1. **Merge.** See the difference (`npx shadcn@4.24.1 add <name> --diff <file>`, where `<name>` is `button` or
   `@personal-ui/<id>`), bring what you want into your file, then `update <ids> --keep <file>`. Your file stays, the rest is
   updated, and it is not asked about again until the registry changes it again. `--keep` takes `<file,file>`. The manifest
   records that it was kept, so `updates` goes on showing the file and its change notes until it matches the registry's.
2. **Take the registry's.** `update <ids> --overwrite` replaces every file it stopped at, and loses the edits there. Look at
   `git status` and `git log --oneline -- <file>` first; if there are local changes, ask before going on.
3. **Leave that item for later.** The message gives the command for the items that do not need those files.

- Both commands print the **change notes** newer than what is installed: what the app must know or do. Read them; a note can
  ask for a change in the app's own code, which `update` never touches.
- Only what the manifest records can be updated. Add new things with `install`. An item installed as experimental can be
  updated without the flag; a new experimental dependency needs `--include-experimental`.
- A file that is no longer part of its item is named and not deleted.
- A file that the app's record does not list for an item (the registry added it, or the app left it out) is named, and not
  added while the item has the same version; `install <id>` adds it. A newer version adds it, with its packages.
- **An older registry is not an update.** When it has a lower version than what is installed, `updates` says so and `update`
  stops; `--overwrite` downgrades, and also replaces edited files that differ. Shadcn primitives have no version: an older
  copy of one cannot be told from a newer one, so check the registry address first.
- Updating one item can change a shared file (a primitive, a hook) that other installed items use. The output lists the
  file, not the other items: build and test the whole app.
- `--skip-theme` is not remembered: give it again on every update, or missing theme tokens are added.
- The app's colours stay. Missing tokens and rules are added to the stylesheet; `--skip-theme` leaves it alone.
- Packages, undo on failure and the lock work as for `install` (above). `updates` needs a moment: it builds the same
  temporary copy that an install does.
- Files that are not registry items are not covered: next section.

## Update workflow files

An app made from the Electron starter also has copies of files that no command updates. They are in
`<personal-ui>/starters/electron` (the app's `PLAN.md` says where personal-ui is). Compare from the app's folder:

```bash
S=<personal-ui>/starters/electron
diff -ru .claude "$S/.claude"
for f in agent-workflow design-guide; do diff -Nu "docs/$f.md" "$S/docs/$f.md"; done
for f in review preflight reuse; do diff -u "scripts/$f.mjs" "$S/scripts/$f.mjs"; done
diff -u AGENTS.md "$S/AGENTS.md"; diff -ru electron "$S/electron"; diff -u package.json "$S/package.json"
```

| Files | What to do |
|---|---|
| `.claude/skills`, `.claude/agents`; `review.mjs`, `preflight.mjs`, `reuse.mjs` in `scripts`; `agent-workflow.md` and `design-guide.md` in `docs` | Safe to replace after comparing. If `git log -- <file>` shows changes made in this app, merge them instead. Copy only these files, not all of `.claude`: an app's settings there are its own |
| `AGENTS.md`, `electron/*` | Merge by hand: an app adds its own rules and native code. A new `design-guide.md` is only read when `AGENTS.md` and the skills name it, so take over those lines too. Run `pnpm run typecheck`, `pnpm run test` and `pnpm run test:e2e` afterwards |
| `package.json` | Never replace. Add a script or package that a copied file needs |
| `APP_SPEC.md`, `PLAN.md`; `screens.json` in `tests` | Never copy: they are the app's own |

## Verify and report

1. **Run the app's own scripts**, with its own package manager: see `package.json`, usually build, lint and test. In a project
   from shadcn's Vite template `npm run typecheck` checks nothing and always passes; `npm run build` does check types.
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
