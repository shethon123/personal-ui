# Contributing a component to the catalog

New components start `experimental` and stay that way until the owner approves them. Only the owner changes `status`
to `approved`. An agent working in an app repository proposes (see `ai-integration.md`); it never edits the catalog. An
agent working here adds an item when the task asks for one, and otherwise proposes it too ("Permissions" in `AGENTS.md`).

## Steps

1. **Identify the gap.** A reusable piece the app needed that the catalog lacks, useful in more than one app. A composition
   that only one app needs stays in that app.
2. **Check for an equivalent.** `npm run ui -- search "<words>" --include-experimental` (try two or three phrasings and
   `--level`). If the need is small, propose a variant or prop on an existing item rather than a near-duplicate. Changing an
   existing item affects every app that has it, so it needs review.
3. **Implement or adapt.** `src/registry/components/<id>/` (layouts in `layouts/`, complete examples in `blocks/`).
   Imported code: stage it in a disposable copy, review the diff, rewrite to the contract, record it in
   `licenses/THIRD_PARTY.md` (source URL, date, license, modifications).
4. **Apply Calm.** Semantic tokens, spacing utilities, lucide icons, standard states, keyboard and focus, reduced
   motion (`docs/design/system.md` sections 2 to 6).
5. **Typed props and docs.** Export a `*Props` type with a doc comment per prop; add `example.tsx` (type-checked, shown
   to agents). Persistence, navigation and native features arrive as props or callbacks. Never hardcode app names or data, or import
   Electron, Node or app-level code. Import other items by file (`@/registry/components/x/file`), never by bare folder: the
   shadcn CLI mangles bare folders. To export another item's parts from yours, use a relative path
   (`export * from "../../components/x/file"`): the CLI breaks the `@/registry/` path in everything but an `import`
   statement. The registry build refuses both mistakes.
6. **Register.** `meta.json`: `id`, `title`, `category` (an id from `src/registry/categories.json`), `level`, `purpose`,
   `scenarios`, `states`, `summary`, `tags`, `keywords`, `platforms`, `status: "experimental"`, `version`, `registryItem`
   (the same as `id`), `source`, `license`, `exports`. Category is separate from `level`; the build fails on an unknown one,
   so do not invent ids. Dependencies and props are derived; do not write them. Add `index.ts`. Give every source file a name no other item uses (`<id>-types.ts`, not `types.ts`): the shadcn CLI rewrites an item's imports of its own files by name, and a shared name made an install import the wrong item's file. The registry build fails on duplicates.
7. **Preview.** `story("<id>", ...)` in `src/catalog/stories/` (demo components go in `control-demos.tsx`, never in the
   item). Layouts point their `previews` at `preview/<id>`. Controls come from the typed props.
8. **Test.** In the catalog page `#/catalog/items/<id>`: every state, every variant, light and dark, comfortable and
   compact, a narrow width, keyboard only, no console errors. With the dev server running, `npm run qa:previews` sweeps every preview (all states, both themes and densities, wide and 360px) and fails on console errors or horizontal overflow; it does not judge looks. Add two or three natural-language queries to `tests/cli/search-quality.test.ts`.
9. **Validate.** `npm run lint`, `npm test`, `npm run build` (runs `registry:build` and the type check). The registry build
   fails on wrong metadata, imports, exports or a missing story. It only **warns** about hardcoded colours, a missing
   `example.tsx`, and missing `purpose`, `scenarios` or `states`: read its output, because a new item must add no warning. New dependencies need a license check and a reason. Prove the install:
   `npm run test:install` installs every item into new npm and pnpm apps and the starter with the real shadcn CLI, then type-checks and builds
   them.
10. **Submit for review.** Open a pull request with: what it is for, the search you ran, screenshots (light, dark,
    compact), anything unusual, and what you could not check. Status stays `experimental` until the owner approves.

## Patterns

A pattern describes a kind of screen and never adds a component. When to write one, its files and its tests:
`docs/design/patterns.md`, "Adding a pattern". If its example needs a part the catalog lacks, add that part first, by the
steps above.

## Approval

The owner reviews against the acceptance list (renders alone and in a layout; both themes and densities; keyboard;
narrow width; no hardcoded data or colours; provenance and API recorded) and sets `"status": "approved"` in
`meta.json`. Compiling is not approval. Deprecate with `"status": "deprecated"` and name the replacement in `summary`.

## shadcn files

`src/components/ui/` is shadcn's code with small changes. Every file imports `cn` from `@/lib/utils`, and these also carry
fixes that a refresh would silently undo (what and why: `licenses/THIRD_PARTY.md`):

| File | Our change | What apps get |
|---|---|---|
| `button.tsx` | no hover or press styles while disabled; a focusable disabled button looks disabled; readable text on hover; a pressed `secondary` button looks selected; the solid focus outline of `outline` in dark; `outline` white in light | our file, from `@personal-ui/button` |
| `checkbox.tsx`, `radio-group.tsx`, `switch.tsx` | outline, or track, that can be seen while off; a dash on a filled box while indeterminate | our file, from `@personal-ui/<name>` |
| `toggle.tsx` | the selected one looks selected, unlike hover (`toggle-group` uses it too); `outline` with the fill of a panel | our file, from `@personal-ui/toggle` |
| `input.tsx`, `textarea.tsx`, `select.tsx`, `input-group.tsx` | white in light, also on the canvas; 14px text at every width in the first two | our file, from `@personal-ui/<name>` |
| `slider.tsx`, `command.tsx` | accessible name on the thumb; heading inside the dialog, list capped by the window height | our file, from `@personal-ui/<name>` |
| `tabs.tsx`, `scroll-area.tsx` | contrast of inactive tabs, white active tab in light, its solid focus outline in dark; an unused import | our file, from `@personal-ui/<name>` |
| `sonner.tsx` | our theme provider instead of next-themes | our file, from `@personal-ui/app-providers` |
| `src/hooks/use-mobile.ts` | right from the first render | our file, from `@personal-ui/use-mobile` |

Each file of ours, our own hooks included, is delivered by exactly one registry item, its owner; whatever uses the file depends on
that item. When you change another shadcn file or add a hook, give it an owner in `scripts/build-registry.ts`. The `use-mobile`,
`button`, `input`, `textarea` and `toggle` items depend on shadcn's own file of the same name, because other shadcn items (`sidebar`,
`dialog`, `input-group`, `toggle-group` and more) bring that one to the same path, and the item that comes last in dependency order
wins (`ALSO_FROM_SHADCN` in `scripts/build-registry.ts`). `input-group` must not: shadcn's needs `button` and would be written after ours. Say what an app must know in
`changes` (`meta.json` of an item; the entry in `primitives.json`, with the date as `version`).

The props that `ui info` lists for a primitive are those its file declares, its variants among them, and the library's props that
have a note under `props` in `primitives.json`.

Theme comes from `src/components/theme-provider.tsx`. Base UI uses a `render` prop, not `asChild`.

**In the catalog (npm)**

1. Check `git status`. If a file you are about to replace has uncommitted changes, ask before going on; other uncommitted
   work is no obstacle. A new file: `npx shadcn@4.24.1 add <name>`. An existing one:
   read `npx shadcn@4.24.1 add <name> --diff src/components/ui/<name>.tsx` first (it writes nothing), and prefer to copy
   over the lines you want. `--overwrite` replaces the whole file, so use it only when you will put our changes back.
2. The CLI also adds what `<name>` depends on, and with `--overwrite` replaces it: look at `git status`, and restore what you did
   not mean to change.
3. In the files it wrote, change `from "cn"` to `from "@/lib/utils"`, then run `npm uninstall cn next-themes` (the CLI adds
   `cn`, and with `sonner` also `next-themes`). It also leaves out `"use client"` lines; that difference does not matter.
4. Record the source URL, date, license and modifications in `licenses/THIRD_PARTY.md`, and update the table above.

**In the starter and in apps (pnpm)**

- Leave `cn` alone: `src/lib/utils.ts` there is a re-export of that package. The steps above do not apply.
- With the catalog served, `node scripts/ui.mjs install <id> --dry-run` names the files that differ. Check those with
  `git status` and `git log`: if one has local changes, ask before going on. Other uncommitted work is no obstacle.
  Files it lists as not edited since they were installed hold no edits, and need no check.
- Then `node scripts/ui.mjs install <id> --overwrite`, and read `git diff`. What it keeps, replaces and can undo:
  "What an install changes" in `docs/ai-integration.md`.
- `sonner` is refused by name: install `app-providers`.

**Keep the starter up to date.** When you change a catalog item, provider or shadcn file that the starter has, refresh it there
too. `tests/registry/starter.test.ts`, part of `npm test`, says when the starter is behind.

1. Run `npm run dev` here. In `starters/electron`, follow the steps for the starter above: the install updates the files and
   `personal-ui.manifest.json`. Commit both.
2. For `theme-provider.tsx` and `density-provider.tsx`: `node scripts/ui.mjs install app-providers --overwrite`. The starter has no
   toasts, so then take out what came with them: delete `src/components/ui/sonner.tsx`, run `pnpm remove sonner`, and delete the
   path of `sonner.tsx` from the manifest, under `items` and under `files`.

The setup items, `app-providers` and `calm-theme`, have their version in `scripts/build-registry.ts`: raise it when they change.

**The shadcn version is pinned** to the one in `package-lock.json`: `SHADCN` in `scripts/ui.mjs` runs it, the registry and the
catalog print it, and every guide names it. This does not pin shadcn's own primitives. The CLI downloads those from
ui.shadcn.com as they are on that day, so an app can still get a newer `button` than the catalog shows.

To move to another version: update `shadcn` here and in `starters/electron`, change `SHADCN` and copy `scripts/ui.mjs` to the
starter, replace the version in the guides and in `licenses/THIRD_PARTY.md` (a test in `npm test` names what you missed), run
`npm run registry:build`, then `npm run test:install`. Run that last one also when nothing changed here but a primitive may have
upstream.

`scripts/ui.mjs` also holds two hashes of what shadcn gives a new project: the template's `theme-provider.tsx` and the default
colours. `install` replaces only these unasked. `npm run test:install` checks that a new app still gets Calm and our provider: if a new
version makes that fail, update the hash, in the starter's copy too.

## Search quality

Adding items can change search results. The tests in `tests/cli/search-quality.test.ts` may only go up. If your
metadata breaks an existing query, reword your metadata (avoid generic words other items rely on); do not lower a
minimum. Keep new queries in a new held-out set and say in a comment if it was written alongside the component.
