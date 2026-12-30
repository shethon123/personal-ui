/**
 * Retrieval quality for `ui search`, measured against the real catalog index.
 *
 * Two sets of natural-language queries, as an agent would phrase them:
 *  - TUNING: written while building the ranking and keywords; failures here are fixed by improving the
 *    metadata or the ranking.
 *  - HELD_OUT: written before the first run and never tuned against. This is the honest number.
 * "top1" means the expected item must be first; "top2" means it must be in the first two (for queries that
 * genuinely fit two items).
 */
import { describe, expect, it } from "vitest"

import index from "../../src/catalog/registry-index.generated.json"
import { search } from "../../scripts/ui.mjs"

type Case = { query: string; expect: string; within: 1 | 2 }
// What an agent searches: every item plus the shadcn primitives (the same list `public/r/index.json` serves).
const items = [...index.items, ...index.primitives] as unknown as Parameters<typeof search>[0]
const rank = (query: string) => search(items, query, { statuses: ["approved", "experimental"], limit: 5 }).map((h) => h.item.id)

const TUNING: Case[] = [
  { query: "searchable table with filters", expect: "data-view-01", within: 1 },
  { query: "sortable data grid with pagination", expect: "data-view-01", within: 1 },
  { query: "csv explorer table", expect: "data-view-01", within: 1 },
  { query: "filter bar with search box", expect: "data-view-01", within: 1 },
  { query: "metric strip summary numbers", expect: "data-view-01", within: 1 },
  { query: "split pane master detail", expect: "workspace-split-01", within: 1 },
  { query: "resizable two panel layout", expect: "workspace-split-01", within: 1 },
  // within 2 since the inspector-panel component was added: it is a literal match for this query and the split layout is the other valid answer.
  { query: "inspector panel next to a list", expect: "workspace-split-01", within: 2 },
  { query: "settings page form", expect: "forms-01", within: 1 },
  { query: "file upload with drag and drop", expect: "forms-01", within: 1 },
  { query: "slider and number parameters", expect: "forms-01", within: 1 },
  { query: "validated form fields", expect: "forms-01", within: 1 },
  { query: "empty state when there is no data", expect: "feedback-01", within: 1 },
  { query: "error message with retry", expect: "feedback-01", within: 1 },
  { query: "confirm before deleting", expect: "feedback-01", within: 1 },
  { query: "modal confirmation dialog", expect: "feedback-01", within: 1 },
  { query: "collapsible sidebar to icons", expect: "sidebar-07", within: 1 },
  { query: "workspace switcher team dropdown", expect: "sidebar-07", within: 1 },
  { query: "breadcrumb header", expect: "sidebar-07", within: 1 },
  { query: "sidebar navigation", expect: "sidebar-07", within: 2 },
  { query: "dashboard with charts and metric cards", expect: "dashboard-01", within: 1 },
  { query: "kpi cards", expect: "dashboard-01", within: 1 },
  { query: "area chart", expect: "dashboard-01", within: 1 },
  { query: "command palette", expect: "desktop-01", within: 1 },
  { query: "status bar", expect: "desktop-01", within: 1 },
  { query: "log viewer", expect: "desktop-01", within: 1 },
  { query: "open a native file dialog", expect: "desktop-01", within: 1 },
  // Ambiguous on purpose: "shell" is also dashboard-01's title, so either is a fair first answer.
  { query: "electron app shell", expect: "desktop-01", within: 2 },
]

// HELD-OUT v1: written before the first run (baseline 5/11). After tuning it is no longer a fair test because its
// failures were seen, so it is kept as a regression set. Do not read its score as generalisation.
const HELD_OUT_V1: Case[] = [
  { query: "table with search and column sorting", expect: "data-view-01", within: 1 },
  { query: "side by side layout with draggable divider", expect: "workspace-split-01", within: 1 },
  { query: "preferences screen with toggles", expect: "forms-01", within: 1 },
  { query: "nothing to show placeholder", expect: "feedback-01", within: 1 },
  { query: "are you sure prompt", expect: "feedback-01", within: 1 },
  { query: "left menu that shrinks to icons", expect: "sidebar-07", within: 1 },
  { query: "analytics overview with graphs", expect: "dashboard-01", within: 1 },
  { query: "keyboard shortcut launcher", expect: "desktop-01", within: 1 },
  { query: "upload csv files", expect: "forms-01", within: 1 },
  { query: "show app logs", expect: "desktop-01", within: 1 },
  { query: "numbers summary row", expect: "data-view-01", within: 2 },
]

// HELD-OUT v2: written after the v1 baseline and before tuning, but its baseline failures were printed before the
// tuning started, so it is also a regression set now, not a clean measurement.
const HELD_OUT_V2: Case[] = [
  { query: "grid of records I can sort and search", expect: "data-view-01", within: 1 },
  { query: "pane that can be resized by dragging", expect: "workspace-split-01", within: 1 },
  { query: "options screen with input fields and a save button", expect: "forms-01", within: 1 },
  { query: "message shown when a list has no entries", expect: "feedback-01", within: 1 },
  { query: "warn the user before a destructive action", expect: "feedback-01", within: 1 },
  { query: "app menu on the left that can be minimized", expect: "sidebar-07", within: 1 },
  { query: "business metrics page with trends", expect: "dashboard-01", within: 1 },
  { query: "ctrl k quick actions", expect: "desktop-01", within: 1 },
  { query: "pick a file from disk and read it", expect: "desktop-01", within: 2 },
  { query: "diagnostic output panel", expect: "desktop-01", within: 1 },
  { query: "total counts at the top of a table", expect: "data-view-01", within: 2 },
  { query: "something went wrong banner", expect: "feedback-01", within: 1 },
  { query: "choose a team or organization", expect: "sidebar-07", within: 1 },
  { query: "drop files here", expect: "forms-01", within: 1 },
]

// HELD-OUT v3: written before any tuning and not run until after it. The clean generalisation measurement.
// Never tune against it. To measure a later change, write v4.
const HELD_OUT_V3: Case[] = [
  { query: "browse rows with a text box to narrow them down", expect: "data-view-01", within: 2 },
  { query: "left and right areas with a movable handle", expect: "workspace-split-01", within: 1 },
  { query: "page where users change their account preferences", expect: "forms-01", within: 1 },
  { query: "friendly screen when there is nothing yet", expect: "feedback-01", within: 1 },
  { query: "block an accidental click on delete", expect: "feedback-01", within: 1 },
  { query: "vertical nav that folds away", expect: "sidebar-07", within: 2 },
  { query: "executive summary of kpis with a chart", expect: "dashboard-01", within: 1 },
  { query: "search every command in the app", expect: "desktop-01", within: 1 },
  { query: "rolling text output from the program", expect: "desktop-01", within: 1 },
  { query: "bytes uploaded progress", expect: "forms-01", within: 1 },
  { query: "retry failed request message", expect: "feedback-01", within: 1 },
  { query: "switch between workspaces", expect: "sidebar-07", within: 1 },
  { query: "footer strip showing app state", expect: "desktop-01", within: 1 },
]

// HELD-OUT v4: written before the fixes that followed v3's failure; run only after them. The current clean set.
const HELD_OUT_V4: Case[] = [
  { query: "browse and sort a list of records", expect: "data-view-01", within: 2 },
  { query: "two columns where I can adjust the width", expect: "workspace-split-01", within: 1 },
  { query: "form for changing settings with a slider", expect: "forms-01", within: 1 },
  { query: "show an empty list nicely", expect: "feedback-01", within: 1 },
  { query: "confirm destructive action dialog", expect: "feedback-01", within: 1 },
  { query: "icon rail navigation", expect: "sidebar-07", within: 1 },
  { query: "admin dashboard with kpi cards", expect: "dashboard-01", within: 1 },
  { query: "open the command menu with ctrl k", expect: "desktop-01", within: 1 },
  { query: "tail the application log", expect: "desktop-01", within: 1 },
  { query: "drag and drop a csv", expect: "forms-01", within: 1 },
  { query: "show errors inline with a try again button", expect: "feedback-01", within: 1 },
  { query: "company switcher in the sidebar", expect: "sidebar-07", within: 1 },
]

// HELD-OUT v5: component-level queries, written before the first run against the component index. Expected ids are
// the single component (or primitive) a person would reach for. Do not tune against it; write v6 to measure changes.
// Result when written: 23/24 (the miss: "workspace picker in the sidebar header" returns sidebar-07 above team-switcher).
const HELD_OUT_V5: Case[] = [
  { query: "button that asks are you sure before deleting", expect: "confirm-dialog", within: 2 },
  { query: "nothing here yet placeholder", expect: "empty-state", within: 1 },
  { query: "inline error with a retry button", expect: "error-panel", within: 1 },
  { query: "group of settings with a heading", expect: "settings-section", within: 2 },
  { query: "edit numeric parameters with sliders", expect: "parameter-panel", within: 1 },
  { query: "drop zone for files with size validation", expect: "file-upload", within: 1 },
  { query: "table with row actions and drag reordering", expect: "data-table", within: 1 },
  { query: "search box with filter dropdowns above a list", expect: "filter-bar", within: 1 },
  { query: "row of headline numbers", expect: "metric-strip", within: 2 },
  { query: "kpi cards with trend badges", expect: "section-cards", within: 1 },
  { query: "area chart with date range buttons", expect: "chart-area-interactive", within: 1 },
  { query: "account menu with sign out in the sidebar footer", expect: "nav-user", within: 1 },
  { query: "workspace picker in the sidebar header", expect: "team-switcher", within: 1 },
  { query: "nested sidebar links that expand", expect: "nav-collapsible", within: 1 },
  { query: "filterable console output", expect: "log-panel", within: 1 },
  { query: "ctrl k searchable command dialog", expect: "command-palette", within: 1 },
  { query: "bottom bar with app state", expect: "status-bar", within: 1 },
  { query: "call electron features without importing electron", expect: "desktop-adapter", within: 1 },
  { query: "tooltip on hover", expect: "tooltip", within: 1 },
  { query: "modal window for a form", expect: "dialog", within: 2 },
  { query: "single line text field", expect: "input", within: 1 },
  { query: "toast notification", expect: "sonner", within: 1 },
  { query: "dropdown to pick one value", expect: "select", within: 1 },
  { query: "placeholder shape while loading", expect: "skeleton", within: 1 },
]

// v6: the first essentials batch. Written together with the components (regression set; write v7 for a clean estimate). Result: 6/7; the miss is "switch between list grid and table view", where "table" pulls data-table first.
const HELD_OUT_V6: Case[] = [
  { query: "row of tool buttons with separators above an editor", expect: "app-toolbar", within: 2 },
  { query: "switch between list grid and table view", expect: "segmented-control", within: 2 },
  { query: "numeric field with plus and minus buttons", expect: "number-input", within: 1 },
  { query: "play a song with a seek bar and volume", expect: "audio-player", within: 1 },
  { query: "preview an audio file before editing it", expect: "audio-player", within: 2 },
  { query: "type words and press enter to make removable chips", expect: "tag-input", within: 1 },
  { query: "edit environment variables as name value rows", expect: "key-value-editor", within: 1 },
  { query: "static list of labelled item properties", expect: "key-value-list", within: 2 },
  { query: "next page previous page and rows per page under a table", expect: "table-pagination", within: 1 },
]

// v7: the path input, column visibility and tree view batch. Written with the components (regression set).
const HELD_OUT_V7: Case[] = [
  { query: "choose an output folder with a browse button", expect: "path-input", within: 1 },
  { query: "show or hide columns of a table", expect: "column-visibility", within: 1 },
  { query: "expandable folders and files list", expect: "tree-view", within: 1 },
]

// v8: the Phase 3 essentials batch. Written with the components (regression set). Result: 8/9; the miss is "line chart of values over time", where chart-area-interactive ranks first.
const HELD_OUT_V8: Case[] = [
  { query: "line chart of values over time", expect: "data-chart", within: 1 },
  { query: "tiny trend line inside a table cell", expect: "sparkline", within: 1 },
  { query: "list of background jobs with progress and cancel", expect: "task-progress", within: 1 },
  { query: "warning banner above a form", expect: "inline-message", within: 1 },
  { query: "green dot saying connected", expect: "status-indicator", within: 1 },
  { query: "side panel showing details of the selected item", expect: "inspector-panel", within: 1 },
  { query: "read only json with line numbers and copy", expect: "code-viewer", within: 1 },
  { query: "removable chips for active filters", expect: "filter-chips", within: 1 },
  { query: "highlight the matching words in search results", expect: "highlighted-text", within: 1 },
]

// v9: layouts and sort. Written with the components (regression set).
const HELD_OUT_V9: Case[] = [
  { query: "title with description and action buttons at the top of a screen", expect: "page-header", within: 1 },
  { query: "choose sort field and ascending or descending", expect: "sort-selector", within: 1 },
  { query: "list on the left and selected item details on the right", expect: "master-detail-01", within: 2 },
]

// v11: written together with app-frame-01 and workspace-frame-01.
const HELD_OUT_V11: Case[] = [
  { query: "app shell with top navigation bar", expect: "app-frame-01", within: 1 },
  { query: "icon rail navigation", expect: "app-frame-01", within: 2 },
  { query: "focused form page with pinned footer", expect: "app-frame-01", within: 1 },
  { query: "editor with side panels and a bottom panel", expect: "workspace-frame-01", within: 1 },
  { query: "three pane workspace", expect: "workspace-frame-01", within: 1 },
  { query: "file explorer layout", expect: "workspace-frame-01", within: 2 },
]

// v13: written together with the five components taken from the invoice app.
const HELD_OUT_V13: Case[] = [
  { query: "sortable column header", expect: "sortable-header", within: 1 },
  { query: "truncate long file name", expect: "long-text", within: 1 },
  { query: "due date input", expect: "date-field", within: 1 },
  { query: "creatable select", expect: "create-combobox", within: 1 },
  { query: "pick or create an entry", expect: "create-combobox", within: 1 },
  { query: "editable line items with add row", expect: "editable-table", within: 1 },
]

// v14: written together with copy-button and date-range-field.
const HELD_OUT_V14: Case[] = [
  { query: "copy to clipboard button", expect: "copy-button", within: 1 },
  { query: "copy link with confirmation", expect: "copy-button", within: 2 },
  { query: "date range filter", expect: "date-range-field", within: 1 },
  { query: "start and end date", expect: "date-range-field", within: 1 },
]

// v15: written together with range-bars and async-search-dialog, before the first run.
const HELD_OUT_V15: Case[] = [
  { query: "minimum and maximum per row", expect: "range-bars", within: 1 },
  { query: "price range bars", expect: "range-bars", within: 1 },
  { query: "salary band chart", expect: "range-bars", within: 2 },
  { query: "search an API while typing", expect: "async-search-dialog", within: 1 },
  { query: "find customer dialog", expect: "async-search-dialog", within: 1 },
  { query: "remote search with loading and error", expect: "async-search-dialog", within: 2 },
]

// v12: written together with command-stage-01.
const HELD_OUT_V12: Case[] = [
  { query: "app launcher", expect: "command-stage-01", within: 2 },
  { query: "spotlight style search window", expect: "command-stage-01", within: 1 },
  { query: "search results with preview and keyboard actions", expect: "command-stage-01", within: 1 },
  { query: "global search screen", expect: "command-stage-01", within: 2 },
]

// v10: queries from a fresh agent's trial of the integration guide (a run browser app); the agent wrote them, not the
// maintainer. Two of them ("key value read only parameters", "line chart loss accuracy per epoch") returned nothing
// before search stopped counting words found nowhere in the catalog against long queries. The comparison query was
// added together with metric-comparison, so treat that case as a regression check.
const HELD_OUT_V10: Case[] = [
  { query: "master detail list with detail pane", expect: "master-detail-01", within: 2 },
  { query: "active filter chips removable", expect: "filter-chips", within: 1 },
  { query: "key value read only parameters", expect: "key-value-list", within: 2 },
  { query: "line chart loss accuracy per epoch", expect: "data-chart", within: 2 },
  { query: "output folder path open", expect: "path-input", within: 1 },
  { query: "application toolbar actions", expect: "app-toolbar", within: 1 },
  { query: "status badge indicator", expect: "status-indicator", within: 2 },
  { query: "compare two items side by side metrics", expect: "metric-comparison", within: 1 },
]

// v16: words apps used and did not find (PU-19). Written with the keywords, so a regression set.
const HELD_OUT_V16: Case[] = [
  { query: "quick filters", expect: "filter-bar", within: 3 },
  { query: "filter chips with counts", expect: "filter-bar", within: 3 },
  { query: "status filter", expect: "filter-bar", within: 3 },
  { query: "three dot more actions", expect: "menu-actions", within: 3 },
  { query: "kebab menu", expect: "menu-actions", within: 3 },
  { query: "overflow ellipsis", expect: "menu-actions", within: 3 },
  { query: "save bar sticky footer", expect: "inspector-panel", within: 3 },
  { query: "record detail header", expect: "page-header", within: 3 },
  { query: "settings dialog rows", expect: "settings-section", within: 3 },
  { query: "api key secret field", expect: "input-group", within: 3 },
  { query: "tri-state checkbox", expect: "checkbox", within: 3 },
  { query: "compare current and proposed values", expect: "change-review", within: 3 },
  { query: "review proposed changes before applying", expect: "change-review", within: 3 },
  { query: "resolve sync conflicts", expect: "change-review", within: 3 },
]

/**
 * Minimum passes per set. These can only go up: a drop means search got worse. Known misses are listed so they are
 * not forgotten:
 *  - tuning "breadcrumb header": fixed by rarer-word weighting; kept as a guard.
 *  - v2 "message shown when a list has no entries": a paraphrase that shares no words with the catalog.
 *  - v4 (the current clean estimate, 9/12): "two columns where I can adjust the width" shares no words with
 *    the catalog; "try again" is not linked to "retry"; "empty list" is split between feedback-01 and data-view-01.
 */
const MIN = { tuning: 28, v1: 11, v2: 13, v3: 13, v4: 11, v5: 23, v6: 6, v7: 3, v8: 8, v9: 3, v10: 8, v11: 6, v12: 4, v13: 6, v14: 4, v15: 6, v16: 14 }

// A query written for a template is also answered correctly by any component that template is built from
// ("empty state when there is no data" -> empty-state is a better answer than feedback-01). The MIN values below
// are unchanged, so search quality still may only go up.
const answers = (id: string) => new Set([id, ...(index.items.find((i) => i.id === id)?.dependencies.requires ?? [])])

const score = (cases: Case[]) =>
  cases.map((c) => {
    const ids = rank(c.query)
    const accepted = answers(c.expect)
    return { ...c, got: ids.slice(0, 3), ok: ids.slice(0, c.within).some((id) => accepted.has(id)) }
  })

describe("search quality", () => {
  it("tuning set", () => {
    const results = score(TUNING)
    const failed = results.filter((r) => !r.ok)
    console.log(`tuning: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.tuning)
  })

  it("held-out set v1 (regression: seen during tuning)", () => {
    const results = score(HELD_OUT_V1)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v1: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v1)
  })

  it("held-out set v2 (regression: failures were seen)", () => {
    const results = score(HELD_OUT_V2)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v2: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v2)
  })

  it("held-out set v3 (regression: used to find a ranking bug)", () => {
    const results = score(HELD_OUT_V3)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v3: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v3)
  })

  it("held-out set v4 (clean)", () => {
    const results = score(HELD_OUT_V4)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v4: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v4)
  })

  it("held-out set v5 (component level, clean)", () => {
    const results = score(HELD_OUT_V5)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v5: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v5)
  })

  it("held-out set v6 (essentials batch)", () => {
    const results = score(HELD_OUT_V6)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v6: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v6)
  })

  it("held-out set v7 (path input, columns, tree)", () => {
    const results = score(HELD_OUT_V7)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v7: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v7)
  })

  it("held-out set v8 (Phase 3 essentials)", () => {
    const results = score(HELD_OUT_V8)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v8: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v8)
  })

  it("held-out set v9 (layouts and sort)", () => {
    const results = score(HELD_OUT_V9)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v9: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v9)
  })

  it("held-out set v10 (queries from a fresh agent's trial)", () => {
    const results = score(HELD_OUT_V10)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v10: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v10)
  })

  it("held-out set v11 (app and workspace frames)", () => {
    const results = score(HELD_OUT_V11)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v11: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v11)
  })

  it("held-out set v12 (command stage)", () => {
    const results = score(HELD_OUT_V12)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v12: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v12)
  })

  it("held-out set v13 (records and fields)", () => {
    const results = score(HELD_OUT_V13)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v13: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v13)
  })

  it("held-out set v14 (copying and date ranges)", () => {
    const results = score(HELD_OUT_V14)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v14: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v14)
  })

  it("held-out set v15 (ranges and remote search)", () => {
    const results = score(HELD_OUT_V15)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v15: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v15)
  })

  it("held-out set v16 (PU-19: words apps used)", () => {
    const results = score(HELD_OUT_V16)
    const failed = results.filter((r) => !r.ok)
    console.log(`held-out v16: ${results.length - failed.length}/${results.length}`, failed.map((f) => `\n  "${f.query}" wanted ${f.expect}, got ${f.got.join(", ")}`).join(""))
    expect(results.length - failed.length).toBeGreaterThanOrEqual(MIN.v16)
  })

  it("returns nothing for things the catalog does not have", () => {
    for (const query of ["video timeline", "3d globe visualization", "payment card checkout", "calendar date picker", "rich text editor", "kanban board", "map with markers", "waveform", "zzzz qqqq", "", "the and of"]) {
      expect(rank(query), query).toEqual([])
    }
  })
})
