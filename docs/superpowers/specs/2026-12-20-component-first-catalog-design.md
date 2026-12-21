# Component-first catalog: design

Status: approved to proceed by the owner on 2026-12-20 (plan and decisions given in conversation).

## Intent

personal-ui is a personal design system for humans and AI agents building web and Electron apps. Today the unit of
reuse is a *block* (a dashboard, a data view). Agents that need one table get the whole dashboard shell. The goal is a
**component-first** catalog: discover, preview, select and install individual components, with complete app pages kept
as a separate Templates section.

## Goals

- Four levels: **primitive** (shadcn/ui element), **composite** (combination of primitives), **layout** (shell, split
  pane, structure), **template** (complete example assembled from the others).
- Extract reusable components from `dashboard-01`, `data-view-01`, `forms-01`, `feedback-01`, `desktop-01`,
  `sidebar-07`, `workspace-split-01` into their own registry items. Reuse the existing code; move, do not rewrite.
- Break the cross-block dependencies (`data-view-01` -> `dashboard-01/data-table`, `sidebar-07` -> `dashboard-01/nav-*`).
- Component metadata: purpose, level, category, platforms, usage scenarios, dependencies, supported states, status.
- A component-level catalog: categorised sidebar, search, per-component preview with variant/prop controls, theme and
  density, state switcher, typed props, usage, source, install command, dependencies, version, status.
- Selection of many components, saved as collections, exported as a machine-readable manifest.
- CLI search at component level so agents never read templates to find a component.
- AGENTS.md and CLAUDE.md enforce component-first development.

## Non-goals and anti-goals

- No drag-and-drop editor. No new components generated for their own sake: expose what exists first.
- No new complete application pages. Templates are only the existing blocks, recomposed.
- No duplicate implementations. No change to the Calm tokens, density scale or Electron security rules.
- Not a failure-if-technically-works: an extraction that leaves a component importing a whole block, or a catalog that
  needs hand-written mappings per component.

## Constraints

React 19, Vite, Tailwind v4, Base UI via shadcn `base-nova`. Registry items import each other by file, never by bare
folder (the shadcn CLI mangles bare folders). Items may not import app code, Electron or Node, or hardcode colours.
Dependencies, props and health are derived from source, never written in `meta.json`. Existing uncommitted work was
committed first (`9d8ef4a`); `starters/electron` is refreshed through `shadcn add --overwrite`, not hand-edited.

## Approaches considered

1. **Component layer inside the existing registry (chosen).** New `src/registry/components/<id>/` folders, one per
   component, each its own registry item with `level`. Old block IDs stay installable, recomposed from the extracted
   items. Trades one round of file moves for clean dependencies and per-component install.
2. **Keep files in block folders, add per-component entries pointing at them.** Fewer moves, but items keep tangled
   folder-level imports and the catalog still reads as "blocks with sub-parts". Rejected: does not fix the dependency problem.
3. **Replace blocks with components outright.** Cleanest end state but breaks existing IDs, the Electron starter's
   manifest and the search ratchet. Rejected: the brief says to preserve IDs or document compatibility.

## Design

### Levels and layout

| Level | Location | Registry |
|---|---|---|
| primitive | `src/components/ui/*` (not copied) | catalogued from `src/registry/primitives.json`; installed with `npx shadcn@latest add <name>`; customized ones (`slider`) ship from our registry |
| composite | `src/registry/components/<id>/` | one item each |
| layout | `src/registry/layouts/<id>/` | one item each |
| template | `src/registry/blocks/<id>/` | existing block IDs; composed from the above |

### Metadata (`meta.json`)

New fields: `level` (required), `purpose` (one sentence: what problem it solves), `scenarios` (when to use it),
`states` (subset of `default, loading, empty, error, disabled, no-results, selected, readonly`). Existing `category`,
`platforms`, `status`, `version`, `tags`, `keywords`, `previews`, `exports` stay. Missing `purpose`, `scenarios` or
`states` is a health warning for composites and templates, not a failure, so extraction can proceed incrementally.
Dependencies, props, types and health remain derived.

### Primitives

`src/registry/primitives.json` maps every `src/components/ui/<name>.tsx` to `{category, purpose, scenarios, states,
customized?}`. The generator fails if a ui file has no entry or an entry has no file. The generator derives exports
and shadcn/npm dependencies from the file. Primitives appear in the catalog index and (Phase 3) the agent index; they
are not emitted into `registry.json`, so their source is never duplicated.

### Compatibility strategy for IDs

No ID is removed or renamed. `dashboard-01`, `data-view-01`, `forms-01`, `feedback-01`, `desktop-01`, `sidebar-07`
and `workspace-split-01` remain installable and pull the same files, through `registryDependencies` on the extracted
components. Their `level` becomes `template` (or `layout` for the two layout items). Barrel exports keep working: a
block's `index.ts` re-exports from the component folders, so existing imports and the Electron starter keep compiling.
Extracted component IDs are new and descriptive (`empty-state`, `data-table`, `nav-user`). Documented in `docs/design/system.md`.

### Catalog and CLI (phases 3-5, summarised)

Catalog previews are discovered by convention (`src/catalog/previews/components/<id>.tsx` via `import.meta.glob`), not
by a hand-written route list; prop controls come from the derived typed props; states from `meta.states`. Selection
and collections live in localStorage; the manifest is `{ version, collection, items: [{ id, version, level, config }] }`,
and `ui install --manifest` consumes it. CLI `search`/`info` gain `--level`, `--category`, `--state`.

## Phases

1. Metadata and generator (this phase): new fields, `components` root, primitives index, health checks. No UI change.
2. Extraction and recomposition. **Stop and report.**
3. CLI component awareness, manifest command, search-quality queries.
4. Catalog redesign. **Stop and report.**
5. Selection, collections, manifest export.
6. Docs (AGENTS.md, CLAUDE.md, system.md), licences, full verification (tsc, lint, registry check, tests, build, browser).

## Left to the builder

Exact category taxonomy for composites; which extracted pieces are worth an item versus staying private to a template
(for example `nav-styles.ts` and `chart-ranges.ts` stay internal helpers of the component that owns them).
