@AGENTS.md

## Claude-specific notes

- Component-first: before writing any UI, search the catalog for the smallest piece that fits
  (`npm run ui -- search "<words>" --level composite`), read `info <id>`, and install it. Do not regenerate, copy or
  restyle a component that exists, and do not pull in a whole template for one of its parts. A new reusable
  component needs a catalog story, metadata and search queries (see "Adding an item" in AGENTS.md).

- `npm test` covers the registry tooling, search quality and the catalog's pure logic (not rendered UI). Verify UI
  changes by running the dev server and exercising the component's catalog page (`#/catalog/items/<id>`: its states,
  properties, "Both" theme and density) or the template preview in a browser (keyboard included), in light and dark,
  at comfortable and compact density, and at a narrow width. Check the console for errors.
- Do not commit unless asked. Keep commits focused; end messages with the attribution line the session gives.
- Building an app elsewhere? The short guide is `docs/ai-integration.md`. Adding to this catalog? Follow
  `docs/contributing.md`; new items stay `experimental`, and the owner alone approves them. Categories are defined once in
  `src/registry/categories.json`; do not invent category ids in `meta.json`.
- Finish tasks with the report in `starters/electron/docs/agent-workflow.md`, including "Catalog candidates".
