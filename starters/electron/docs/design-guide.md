# Designing a screen

How to compose a clear screen from catalog components. This is the one place for this guidance; other documents point here.
Read it before you design or restyle a screen. For a wording fix or a bug you do not need it.

**Everything here is a default, not a law.** Sizes and distances are what usually works at this type size. Depart from one when
the work asks for it, with the same tokens, components and spacing scale, and say why in a line under Decisions in `PLAN.md`
(or in your report). Two screens that follow this guide can look nothing alike, and should when their work differs.

## 1. Start from the feature

- Design the thing people came to do first, with real content: the long file name, 0 items, 2,000 items, the failed one. The frame
  around it (navigation, header, panels) comes after, and only what the feature turned out to need.
- The frequent task takes the fewest steps. Use good defaults, remember choices, and do not ask what the app already knows.
- Show what is needed now. Put the rest one step away, under a label that says what is there.
- Build the smallest version that works, look at it, then add. Do not design for features that nobody asked for.

## 2. Decide what stands out

Each view has one thing people should see first: a number, a document, a list, an action. Name it before you place anything.

- **Quiet the rest before you make it louder.** Competing text to `text-muted-foreground`, competing buttons to `ghost`, a border
  or background gone: this usually does more than a bigger heading.
- **Weight and contrast first, size last.** Three levels of text are enough on most screens: main (`font-medium` or `font-semibold`),
  normal, and supporting (`text-muted-foreground`). When everything is bold, nothing is.
- A title does not have to be the biggest thing. On a tool's screen the content is often more important than its heading.
- One dominant number, picture or word is a good design when the screen is about that. Give it room and a much larger size, not
  one step more than its neighbours.
- Colour supports a difference and is never the only sign of it: add a word, an icon, a position or a weight.

**Actions, by what they do for the person now:**

| Action | Looks like |
|---|---|
| Primary: the next thing most people do. One per view | default button |
| Secondary: useful alternatives | `outline`, or `secondary` |
| Tertiary: rare, or repeated in each row | `ghost`, `link`, or an item in a menu |

**Destructive does not mean primary.** "Delete" beside other actions is quiet: a menu item, or `ghost`. It gets the `destructive`
look where it is the main action, which is in its confirmation: the title there names the thing, the button says "Delete".

## 3. Group with space

- **More space between groups than inside them.** That is what makes a group; equal gaps everywhere make a list of loose parts.
  Good starting points: label to its field `gap-2`, controls in a row `gap-2`, field to field `gap-5`, section to section `gap-6` to
  `gap-8`.
- Try space, then a heading, then a hairline (`border-t`, `Separator`), then a panel. A card, badge or box inside a box needs a reason.
- Line things up. One left edge that everything shares looks calmer than several that nearly match.
- Padding: `p-4` in panels, `p-3` where rows are dense. Start with a little too much space and take some away.

## 4. Size to the content

- **Give each part the width its content needs,** not what is left over. A wide window is not a reason for wide fields.
- Forms: about `max-w-md` to `max-w-2xl`. A field's width hints at its answer: short for a port number, long for a path.
- **Paragraphs:** `max-w-md` to `max-w-lg`, about 70 to 80 characters at 14px. This is for text of several lines. It does not
  apply to tables, lists, logs, code, forms or one-line descriptions: those may use the width they need.
- Tables, editors, boards, timelines and previews gain from width. Let them have it.
- Side panels keep a width in rem and the main area takes the rest. Check the smallest window: what gives way first?

## 5. Text

| For | Start from |
|---|---|
| Page title | `text-lg font-semibold` |
| Section heading | `text-base font-semibold` |
| Body and controls | `text-sm` |
| Label | `text-sm font-medium` |
| Hints, times, counts | `text-xs text-muted-foreground` |
| Numbers in a column | `text-sm tabular-nums`, right-aligned |
| The figure a card or strip is about | `text-xl font-semibold tabular-nums`, up to `text-3xl` or beyond |
| Code, paths, logs | `font-mono text-xs leading-relaxed` |

- Weights 400, 500 and 600. Nothing under 12px. Left-align text; centre only a few words, as in an empty state.
- **Numbers people compare** go in a right-aligned column with `tabular-nums` and the same number of decimals, with the heading
  aligned the same way: `align: "right"` in `data-table` does this. Identifiers, dates and phone numbers are text: keep them left.

**Labels**

- Say what a thing is in the person's words, not the data model's. Buttons start with a verb: "Export 12 files", not "OK".
- Shown data often needs no label: "12 files", "ada@example.com" and "Due 3 March" explain themselves. Where one is needed, make
  it quieter than the value.
- **A form field always keeps its label,** and every icon-only button its name.

## 6. Pictures and icons

- Give pictures from users or the network a frame of a fixed size or `aspect-*` ratio, so nothing jumps when they load.
  `object-cover` where cropping is harmless (portraits, album art); `object-contain` on `bg-muted` where it is not (documents,
  screenshots, scans, logos).
- Plan for the missing, broken, tiny and very wide picture: a placeholder of the same size, with an icon or initials.
- A light picture on a light panel needs a hairline: `ring-1 ring-foreground/10`. Text on a picture needs a plain backing.
- Icons are for recognition, beside a word where there is room. Keep the size the component gives them. A small icon drawn very
  large looks crude: put it in a tinted tile instead.

## 7. Empty states and controls without a purpose

- The first screen a new user sees is usually the empty one. Say what will be here and offer the action that fills it
  (`empty-state`). "Nothing yet", "nothing matches" and "could not load" are three different messages.
- **Leave out a control that can do nothing:** filters and search over an empty list, sorting for one row, paging for one page, tabs
  with one tab. Bring them when there is something to use them on.
- Disable, rather than hide, an action that people will look for and that works in a moment, and say why it is off.

## 8. Density

- The work decides. Scanning, comparing and monitoring want tight rows and little decoration; reading, choosing and filling in
  want room. Dense is fine, crowded is not: a dense screen still has clear groups and one thing that stands out.
- Both can live in one app, even side by side: a tight list and a roomy detail.
- `sm` controls suit toolbars, table rows and dense strips. A named action elsewhere keeps the default size.

## 9. One personality

- The apps share a voice: cool grey canvas, flat white panels, hairlines, one blue accent, small radius, sentence case, plain
  words. Colour means something (action, selection, status, a data series); it is not decoration.
- The same thing looks the same, has the same name and works the same way on every screen of the app.
- An app gets its identity from its layout, its proportions, what it makes large and how it words things, not from new colours,
  shadows, radii or fonts.

## Before you call a screen done

1. Squint, or look at it in grayscale: is the first thing you see the thing the task needs?
2. Can you see the groups without reading? Does every border and box do something?
3. Is there one primary action for this state, and is anything destructive quiet until it is the point?
4. Try it with a long name, no items and very many, in the smallest window and in a wide one.
5. Could you take something away?
