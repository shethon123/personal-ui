---
name: app-plan
description: Turn APP_SPEC.md into a plan in PLAN.md and stop for the owner's approval. Use before any feature code, or when the spec has changed.
---

Plan this app. Write only `PLAN.md` in this skill: no feature code, no installs, no edits to `APP_SPEC.md`.

1. Read `APP_SPEC.md` and `PLAN.md`. If the spec is still the empty template, stop and ask the owner to fill it in or
   to describe the app in a few sentences. If a plan exists, change it rather than starting over; keep finished steps.
2. Ask only what the spec leaves open **and** a wrong guess would make expensive, all in one go. Decide the rest and
   list it under Decisions as an assumption.
3. Read `docs/design-guide.md`, then design each screen in this order:
   - **Workflow.** What do people do here, how often, and what must they see while doing it?
   - **Pattern.** `node scripts/ui.mjs patterns` lists starting points; read one that comes close with `patterns <id>`. Adapt,
     combine or extend it, or use none. Never bend the workflow to fit one.
   - **Layout.** The pattern's, another one (`node scripts/ui.mjs search "<words>" --level layout`), or a custom layout from
     catalog components when that serves the work better. Do not add navigation, a dashboard or cards by default, and do
     not copy the arrangement of the owner's other apps for its own sake. Write down the one thing that stands out first, and
     what gives way in the smallest window.
   - **Actions and data.** For each state, which action is primary? What starts by itself or uses the network, and what
     happens to the user's input when its result arrives late, empty or not at all? Are changes applied at once or staged
     and saved? What does an action on several items cover? What can wait behind a menu or section? Follow "Acting on the
     user's data" in `AGENTS.md`; write the answers that matter, and any exception, into the screen's entry or Decisions.
   - **Components.** Steps 1 to 3 of "Catalog-first workflow" in `AGENTS.md`.

   If the registry cannot be reached, add `--registry <Catalog>/public/r` (the path is in `PLAN.md`): searching works
   without the server. If it has no patterns, go on with the layout.
4. Fill in `PLAN.md`: screens with their workflow, starting point and registry ids, what must be written, steps in an
   order that gives something usable early, and native features (each needs the work in README, "Add a native
   capability"). Every "Done when" line must be covered by a step. Replace the template's sample screen and its tests in the first step.
5. Group the steps under Packages, for `/app-build --all`. A package is a feature or layer that one agent can build and
   test as a whole, several steps rather than one. A small app is **one** package. Split only where the parts are each
   substantial and own different files, so they can be built at the same time; then name the interfaces they share,
   which are written first. Keyboard, light and dark and error checks belong to each package, not to a last one of their
   own. Start a step with `Owner:` if it needs the owner's hands or eyes, and put it as late as possible.
6. Set State to `waiting for approval`, leave Approved at `no`, and Next to `owner approves the plan`.
7. Show the owner a summary in plain words: what they will get, how each screen is laid out and why, in what order,
   assumptions, anything in the spec you advise against. Ask whether they approve. **Stop there.**

Approval is the owner's own clear yes to this plan, not a yes to a question about it, and never your own judgment. When
it comes, set State to `approved`, Approved to today's date with `spec <first 8 characters of git hash-object
APP_SPEC.md>`, and Next to the first step. Then tell them `/app-build` builds the next step and
`/app-build --all` builds everything, here or in a new session.
