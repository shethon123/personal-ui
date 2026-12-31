# Third-party sources

Every imported or adapted item is recorded here: where it came from, when it was
retrieved, under what license, and what we changed. Add an entry in the same
commit as any import.

License texts live next to this file:

- `shadcn-ui-LICENSE.md`: MIT, Copyright (c) 2023 shadcn (fetched 2026-12-20 from
  https://raw.githubusercontent.com/shadcn-ui/ui/main/LICENSE.md)

---

## shadcn/ui primitives

| Field | Value |
|---|---|
| Upstream | https://ui.shadcn.com (`npx shadcn@latest add ...`, style `base-nova`, Base UI primitives) |
| CLI version | shadcn 4.24.1 |
| Retrieved | 2026-12-20 |
| License | MIT (see `shadcn-ui-LICENSE.md`) |
| Location | `src/components/ui/` |
| Items | All 37 files in `src/components/ui` (catalogued in `src/registry/primitives.json`): alert-dialog, avatar, badge, breadcrumb, button, card, chart, checkbox, collapsible, command, context-menu, dialog, drawer, dropdown-menu, field, input, input-group, label, popover, progress, radio-group, resizable, scroll-area, select, separator, sheet, sidebar, skeleton, slider, sonner, switch, table, tabs, textarea, toggle, toggle-group, tooltip. Originally added as follows: badge, button, card, checkbox, command, context-menu, dialog, dropdown-menu, input, input-group, popover, progress, radio-group, resizable, scroll-area, select, separator, sheet, sidebar, skeleton, slider, sonner, switch, table, tabs, textarea, tooltip; plus (with dashboard-01) avatar, chart, drawer, label, toggle, toggle-group; plus (with sidebar-07) breadcrumb, collapsible; plus (for forms-01) field |

Modifications applied to every generated file:

- `cn` imported from `@/lib/utils` (implemented with clsx + tailwind-merge). The CLI now emits
  `import { cn } from "cn"`, shadcn's own package (github.com/shadcn-ui/cn, MIT), which is a drop-in
  replacement for that pair. We keep one import point (`@/lib/utils`) so the implementation can change in
  one file; the two are interchangeable. (An earlier version of this note wrongly called `cn` unrelated.)
- `sonner.tsx` reads the theme from `@/components/theme-provider` instead of
  `next-themes` (React 19 logs a console error for next-themes' inline script).
- `scroll-area.tsx`: removed an unused `React` import.
- `slider.tsx`: forwards `aria-label` / `aria-labelledby` to each `SliderPrimitive.Thumb`.
  Upstream puts the label only on the wrapper `div`, so the focusable
  `<input type="range">` had no accessible name.
- `button.tsx` (2026-12-29): a disabled button has no hover or press styles (its `hover:` and `active:` classes are left out),
  also when `focusableWhenDisabled` or a toolbar or trigger that renders it keeps it focusable; `data-disabled:opacity-50` dims
  that kind too. Upstream styles only `disabled:`.
- `checkbox.tsx` (2026-12-29): `indeterminate` has the checked fill and a minus icon. Upstream shows a tick without fill.
- `button.tsx` (2026-12-31): hover darkens the fill of the default button instead of fading it, and darkens the text of the
  destructive one (upstream: 3.5:1 and 4.35:1 with our colours, below 4.5:1); a `secondary` button with `aria-pressed` has the accent
  tint and outline; `outline` keeps its focus outline in dark, where upstream's `dark:border-input` hides it.
- `checkbox.tsx`, `radio-group.tsx`, `switch.tsx` (2026-12-31): the outline, or the track, while off is `muted-foreground` at 80%
  (upstream: `input`, 1.1 to 1.6:1 with our colours; 3:1 is needed). Measured in `tests/browser/contrast.test.ts`.
- `toggle.tsx` (2026-12-31): the pressed one has the accent tint and an inset accent outline (upstream: the hover colour).
- `button.tsx` (`outline`), `tabs.tsx` (active tab), `toggle.tsx` (`outline`), `input.tsx`, `textarea.tsx`, `select.tsx` and
  `input-group.tsx` (2026-12-31): filled with `card` in light (upstream: `background` or nothing, which is grey here and, on a
  panel, nearly the hover colour). In dark only `toggle` changes, on the canvas. `tabs.tsx` also keeps the focus outline of the
  active tab in dark, where upstream's `dark:data-active:border-input` hides it.
- `input.tsx`, `textarea.tsx` (2026-12-31): `text-sm` at every width (upstream: `text-base md:text-sm`, against zoom on phones).
- `command.tsx` (2026-12-29): `CommandList` is capped by the window height too (`min(--spacing(72), 66dvh - 4rem)`), so that a
  `CommandDialog` fits a 480px window.
- `command.tsx` (2026-12-23): `CommandDialog` renders its `DialogHeader` (title and description) inside `DialogContent`.
  Upstream puts it beside the popup, so the hidden heading stays in the page while the dialog is closed. Also in
  `starters/electron`.
- `tabs.tsx` (2026-12-23): inactive tabs use `text-muted-foreground` in light too (upstream: `text-foreground/60`, which is
  4.37:1 on our `muted`, below the 4.5:1 minimum). Measured with our colours only: an app with its own must check its own.
- `src/hooks/use-mobile.ts` (2026-12-23; installed with `sidebar`): reads the media query with `useSyncExternalStore` instead
  of setting state in an effect, so the first render is already right. Same breakpoint and return value. Also in
  `starters/electron`.

---

## dashboard-01 (block)

| Field | Value |
|---|---|
| Upstream item | `dashboard-01`, "A dashboard with sidebar, charts and data table." |
| Source URL | https://ui.shadcn.com/r/styles/base-nova/dashboard-01.json |
| Retrieved | 2026-12-20 |
| Revision | No upstream revision id is published. SHA-256 of the retrieved JSON: `e1f10e61fe3bea792cf4e980553ce9490d456f8bd410dc35a6a6afc4768498fa` |
| License | MIT (see `shadcn-ui-LICENSE.md`) |
| Location | `src/registry/blocks/dashboard-01/` (shell and layout), the extracted components `src/registry/components/{data-table,section-cards,chart-area-interactive,site-header,sidebar-nav,nav-documents,nav-user,menu-actions}/`, `src/catalog/mock/dashboard-01*` (sample data), `src/catalog/previews/Dashboard01Preview.tsx` |
| Review | Staged in a disposable copy, diffed, built and rendered before merging (2026-12-20) |

Dependencies added (resolved versions are pinned in `package-lock.json`):
`@dnd-kit/core` ^6.3.1, `@dnd-kit/modifiers` ^9.0.0, `@dnd-kit/sortable` ^10.0.0,
`@dnd-kit/utilities` ^3.2.2, `@tanstack/react-table` ^9.3.3 (resolved 9.3.3),
`recharts` 3.8.0 (resolved 3.8.0). Upstream also lists `zod` and the `breadcrumb`
primitive; neither is used by the merged code, so neither was added.

Modifications:

- Rewritten from page-specific demo code into typed, data-agnostic components
  (props for navigation, brand, user, metrics, chart series and ranges, table
  columns). No application names, users or data remain in the components.
- Added loading and empty states to `SectionCards`, `ChartAreaInteractive`
  and `DataTable`.
- `DataTable` is generic: `columns` are declarative specs; reorder, selection and
  row actions are opt-in callbacks. The row editing drawer is exposed as
  `DataTableRowDrawer` for use inside a column cell. Upstream's view tabs, fixed
  "Section" schema (zod) and inline "Saving..." toasts were removed.
- `ChartAreaInteractive`: the time-range reference date is the newest data point
  (upstream hardcoded 2024-06-30); mobile default range is derived instead of set
  in an effect; gradient ids are unique per instance.
- Added `DashboardLayout` (sidebar provider, inset, `--header-height` token and
  the `@container/main` scope that the cards and table rely on).
- Sample table rows in `src/catalog/mock/dashboard-01-rows.json` are upstream's
  `data.json`, unmodified. The chart series is generated deterministically and
  is not upstream data.
- Existing primitives were not overwritten by the import (upstream's changes to
  them were only the `cn` import, `"use client"` lines and `next-themes`).
- Later (component extraction): the adapted components were moved, unchanged apart from imports, out of the block
  into one registry item each under `src/registry/components/`, so a table or a stat card can be installed without the
  dashboard shell. `dashboard-01` re-exports them and still installs the same files. The shared `MenuAction` and
  `NavItem` types moved with them (`menu-actions/types.ts`, `sidebar-nav/types.ts`).

---

## sidebar-07 (block)

| Field | Value |
|---|---|
| Upstream item | `sidebar-07`, "A sidebar that collapses to icons." |
| Source URL | https://ui.shadcn.com/r/styles/base-nova/sidebar-07.json |
| Retrieved | 2026-12-20 |
| Revision | No upstream revision id is published. SHA-256 of the retrieved JSON: `2c1bfd041147775f01ef5c9ac26f74b1475a9a450af6779d3a62141ba9e50d06` |
| License | MIT (see `shadcn-ui-LICENSE.md`) |
| Location | `src/registry/blocks/sidebar-07/` (layout and sidebar), the extracted components `src/registry/components/{team-switcher,nav-collapsible}/`, preview in `src/catalog/previews/Sidebar07Preview.tsx` |
| Review | Staged in a disposable copy and diffed against the project (2026-12-20). The upstream page was read, not rendered standalone. The merged version was built and exercised in a browser. |

New dependencies: none (only the `breadcrumb` and `collapsible` primitives were added).

Modifications:

- Upstream `app-sidebar`, `nav-main`, `team-switcher` were rewritten as typed,
  data-agnostic components: `IconSidebar`, `NavCollapsible`, `TeamSwitcher`.
  No sample teams, users, projects or links remain in them.
- Upstream `nav-user` and `nav-projects` were **not** copied. They duplicate
  `NavUser` and `NavDocuments` (now the `nav-user` and `nav-documents` components),
  which `IconSidebar` reuses via `@/registry/components/*`. Installing sidebar-07 installs
  those components and `menu-actions`, not the dashboard shell.
- `TeamSwitcher`: removed the displayed "⌘1/⌘2/⌘3" shortcut hints, which had no
  handler upstream. "Add team" only appears when `onAdd` is provided.
- Added `SidebarLayout` from upstream's `page.tsx` (header with sidebar trigger
  and breadcrumb trail, inset content area). The breadcrumb is data-driven.
- Preview content is generic placeholder text written for this project.

---

## Original components (no third-party source)

These were written for this project (source: `original`, license: private project
terms) by composing the primitives above. They have no upstream to track, but
they depend on the primitives recorded here.

| Item | Location | Notes |
|---|---|---|
| workspace-split-01 | `src/registry/layouts/workspace-split-01/` | Uses `resizable` (react-resizable-panels 4.27.6) |
| feedback-01 | `src/registry/blocks/feedback-01/` | Template; its EmptyState, ErrorPanel and ConfirmDialog are the components `empty-state`, `error-panel`, `confirm-dialog` |
| data-view-01 | `src/registry/blocks/data-view-01/` | Template; builds on the `data-table`, `filter-bar`, `metric-strip`, `empty-state` and `error-panel` components. Added an optional `ariaSort` column field to `DataTable`. |
| forms-01 | `src/registry/blocks/forms-01/` | Uses the `field` primitive |
| desktop-01 | `src/registry/blocks/desktop-01/` | Template; its parts are the components `desktop-adapter`, `status-bar`, `log-panel`, `command-palette` |
| Extracted components | `src/registry/components/` | Moved out of the blocks above without rewriting (see the dashboard-01 and sidebar-07 entries for the adapted ones); `file-upload`, `parameter-panel`, `settings-section` (from forms-01), `filter-bar`, `metric-strip` (from data-view-01) are original |
