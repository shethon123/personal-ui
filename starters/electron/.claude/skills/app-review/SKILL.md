---
name: app-review
description: Test the app against APP_SPEC.md, review its quality, and list catalog gaps. Use when the steps in PLAN.md are done, or to check progress.
---

Review; do not fix anything until the owner has seen the result.

1. Read `APP_SPEC.md` and `PLAN.md`.
2. Run every check in `AGENTS.md` under Commands: typecheck, `pnpm run lint`, unit, e2e, then `package` and
   `test:packaged`. Report failures with their output.
   Then the screens: see that `tests/screens.json` lists every screen, dialog and error or empty state the spec describes, add
   what is missing, and run `pnpm run review`. It measures the pictures it takes in `out/review/`. Trace each problem to its
   cause: several often have one, and a cause in an installed item belongs in the catalog, not here.
3. Go through "Done when" line by line in the running app (`pnpm run web`, or the e2e helpers for native features). Each
   is **met**, **not met** or **not checked**, with what you saw. Then try what people do by accident: empty, huge and
   malformed input, cancelling, closing halfway, keyboard only, light and dark, compact density, a narrow window.
   Then follow the `usability-review` skill for how clear the screens are. It judges, the checks measure: keep the two apart
   in the report, so the owner can tell a fact from an opinion.
4. Check the code against "Rules" and "Electron boundary" in `AGENTS.md`, and that nothing under "Not included" was built.
5. Find catalog gaps (the report calls them catalog candidates): `node scripts/ui.mjs report --only src/features` lists UI written here. A gap is a piece another app
   could use as it is. Search for it again in two or three wordings with `--include-experimental` and list it in
   `PLAN.md` with the last column empty. App-specific UI is not a gap.
   Then run `pnpm run reuse` for the report: Personal UI, shadcn basics and this app's own code stay apart, and installed files
   that nothing uses are not in the shares.
6. Give the report from `docs/agent-workflow.md`, starting with the "Done when" results and problems, worst first; what is
   **not checked** goes under its own heading; then the
   usability review under its own heading.
   Then ask the owner two things: which problems to fix, and which gaps to add to the catalog.
7. Record their answers in `PLAN.md`: fixes become steps (State back to `approved`), gaps get `yes` or `no`. State becomes
   `done` only when the owner says the app is. For each `yes`, tell them to open Claude Code in the Catalog folder and
   type `/catalog-add <this app's folder>`; never edit the catalog from here.
