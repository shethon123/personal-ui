# UX patterns

A pattern is a recipe for a screen: when it suits, how it should behave, what is free to change, and one working example
made of approved catalog items. It is not a component. There is nothing to install and nothing checks that an app uses one.

`npm run ui -- patterns` lists them, `npm run ui -- patterns <id>` prints one. In the catalog: `#/catalog/patterns`.

## Same family, different apps

Apps built from this catalog should feel familiar and still look like themselves. What is standard is the design language
and how things behave, not how a screen is arranged.

| The same in every app | Decided by each app |
|---|---|
| Typography, colours, spacing and density tokens | Navigation: a sidebar, a rail, a top bar, tabs, or none |
| Catalog components, used as they are | What is on a screen, where it goes and how much room it gets |
| Keyboard, focus, shortcuts, dialogs, and loading, empty and error states | What stands out: one number, a document, a picture, a list |
| | How the pieces are sized, combined and ordered |

- **Start from the work.** What do people come to do, how often, and with what in front of them? The answer picks the
  layout, not the other way around.
- **Patterns are starting points.** Combine two, take half of one, extend one, or use none.
- **Leave out what the app does not need.** A sidebar for two places, a dashboard nobody asked for and cards around
  everything are habits, not requirements.
- **Usability comes first.** When a pattern gets in the way of the task, drop the pattern and keep the behavior.
- **Nothing suits? Design a custom layout** from catalog components and semantic tokens. That is normal work, not a
  deviation to excuse. Say in the plan why it suits the workflow.

## Making a screen usable

**How to compose one is in `starters/electron/docs/design-guide.md`,** the only place for that guidance: what stands out,
primary to tertiary actions, grouping, widths, text, numbers, labels, pictures, empty states, density and personality. It lives
in the starter so that every new app takes it along. Its sizes and distances are defaults that a screen may depart from with a
reason. A pattern adds what is special to one kind of screen: its behavior.

Use controls for what people expect of them, and answer every action at once: a changed screen, progress or a message.

## What an app may adjust

| Yours | Shared |
|---|---|
| Composition, order, emphasis, responsive behavior | Design tokens |
| Size and alignment, supported props and variants, `className` for place and size | A component's colours, radius, focus ring, states and internals |
| Components of its own, in its feature folders | Keyboard, focus and dialog behavior |

Compose before you wrap, and wrap before you ask for a change in the catalog. Do not fork.

## The patterns

| Pattern | Starts from | For |
|---|---|---|
| `task-focused` | `app-frame-01` without navigation | One thing to finish, then leave |
| `master-detail` | `master-detail-01`, here in `app-frame-01` with `pageScroll={false}` | Many items, one at a time |

The details live in `src/registry/patterns/<id>/` and are not repeated here. They combine: "Edit" in a master-detail
screen can open a task-focused one.

Not written yet, because no recipe has been worked out and tested: browsing records in a table, settings, a workspace
around one document, command-first lookup, and an overview. The layouts and components for them exist; use them directly.

## Adding a pattern

Write one when two apps have solved the same kind of screen and the behavior was easy to get wrong. The owner approves it.

1. `src/registry/patterns/<id>/pattern.json`: `id`, `title`, `summary`, and four lists. `useWhen` and `considerInstead`
   help to choose. `behavior` holds only what must be the same everywhere: focus, keyboard, saving, errors, never where
   things are placed. `flexible` says what an app may change; if that list is short, it is a template, not a pattern.
2. `example.tsx`: exports only `Example`, uses only approved items, and is as short as the behavior allows. It adds no
   reusable component: one that is missing goes through `docs/contributing.md` first.
3. `story("pattern-<id>", { frame: "window", ... })` in `src/catalog/stories/patterns.tsx`.
4. A browser test for each line of `behavior` in `tests/browser/patterns.test.ts`.

The registry build reads the parts from the example's imports and fails when a pattern is incomplete, has no preview, or
uses something that does not exist or is not approved. Patterns are left out of `ui search`, so its ranking is unaffected.
