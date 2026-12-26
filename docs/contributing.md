# Contributing a component to the catalog

New components start `experimental` and stay that way until the owner approves them. Only the owner changes `status`
to `approved`. An agent working in an app repository proposes (see `ai-integration.md`); it never edits the catalog
unasked.

## Steps

1. **Identify the gap.** A reusable piece the app needed that the catalog lacks, useful in more than one app.
2. **Check for an equivalent.** `npm run ui -- search "<words>" --include-experimental` (try two or three phrasings and
   `--level`). Extend an existing item if the need is small; use a variant or prop rather than a near-duplicate.
3. **Implement or adapt.** `src/registry/components/<id>/` (layouts in `layouts/`, complete examples in `blocks/`).
   Imported code: stage it in a disposable copy, review the diff, rewrite to the contract, record it in
   `licenses/THIRD_PARTY.md` (source URL, date, license, modifications).
4. **Apply Calm.** Semantic tokens, spacing utilities, lucide icons, standard states, keyboard and focus, reduced
   motion (`docs/design/system.md` sections 2 to 6).
5. **Typed props and docs.** Export a `*Props` type with a doc comment per prop; add `example.tsx` (type-checked, shown
   to agents). Persistence, navigation and native features arrive as props or callbacks.
6. **Register.** `meta.json`: `id`, `title`, `category` (an id from `src/registry/categories.json`), `level`, `purpose`,
   `scenarios`, `states`, `summary`, `tags`, `keywords`, `platforms`, `status: "experimental"`, `version`, `source`,
   `license`, `exports`. Dependencies and props are derived; do not write them. Add `index.ts`. Give every source file a name no other item uses (`<id>-types.ts`, not `types.ts`): the shadcn CLI rewrites an item's imports of its own files by name, and a shared name made an install import the wrong item's file. The registry build fails on duplicates.
7. **Preview.** `story("<id>", ...)` in `src/catalog/stories/` (demo components go in `control-demos.tsx`, never in the
   item). Layouts point their `previews` at `preview/<id>`. Controls come from the typed props.
8. **Test.** In the catalog page `#/catalog/items/<id>`: every state, every variant, light and dark, comfortable and
   compact, a narrow width, keyboard only, no console errors. With the dev server running, `npm run qa:previews` sweeps every preview (all states, both themes and densities, wide and 360px) and fails on console errors or horizontal overflow; it does not judge looks. Add 1 to 3 queries to `tests/cli/search-quality.test.ts`.
9. **Validate.** `npx tsc -b`, `npm run lint` (no new errors), `npm test`, `npm run build` (runs `registry:build`:
   dependencies, imports, tokens, previews). New dependencies need a license check and a reason. Prove the install:
   `ui install <id>` into a clean `shadcn init -t vite -b base -p nova` app, then its `npm run build`.
10. **Submit for review.** Open a pull request with: what it is for, the search you ran, screenshots (light, dark,
    compact), and anything unusual. Status stays `experimental` until the owner approves.

## Patterns

A pattern describes a kind of screen and never adds a component. When to write one, its files and its tests:
`docs/design/patterns.md`, "Adding a pattern". If its example needs a part the catalog lacks, add that part first, by the
steps above.

## Approval

The owner reviews against the acceptance list (renders alone and in a layout; both themes and densities; keyboard;
narrow width; no hardcoded data or colours; provenance and API recorded) and sets `"status": "approved"` in
`meta.json`. Compiling is not approval. Deprecate with `"status": "deprecated"` and name the replacement in `summary`.

## Search quality

Adding items can change search results. The tests in `tests/cli/search-quality.test.ts` may only go up. If your
metadata breaks an existing query, reword your metadata (avoid generic words other items rely on); do not lower a
minimum. Keep new queries in a new held-out set and say in a comment if it was written alongside the component.
