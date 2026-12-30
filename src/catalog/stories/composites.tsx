import { ActivityIcon, BuildingIcon, FileTextIcon, FolderIcon, HomeIcon, InboxIcon, SettingsIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SidebarProvider } from "@/components/ui/sidebar"
import { DataTable, type DataTableColumn } from "@/registry/components/data-table/data-table"
import { createBrowserAdapter } from "@/registry/components/desktop-adapter/browser-adapter"
import { DesktopProvider } from "@/registry/components/desktop-adapter/desktop-provider"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { ErrorPanel } from "@/registry/components/error-panel/error-panel"
import { LogPanel } from "@/registry/components/log-panel/log-panel"
import { MenuActionItems } from "@/registry/components/menu-actions/menu-action-items"
import { MetricStrip } from "@/registry/components/metric-strip/metric-strip"
import { NavCollapsible } from "@/registry/components/nav-collapsible/nav-collapsible"
import { NavDocuments } from "@/registry/components/nav-documents/nav-documents"
import { NavUser } from "@/registry/components/nav-user/nav-user"
import { SectionCards } from "@/registry/components/section-cards/section-cards"
import { SettingsSection } from "@/registry/components/settings-section/settings-section"
import { NavMain } from "@/registry/components/sidebar-nav/nav-main"
import { NavSecondary } from "@/registry/components/sidebar-nav/nav-secondary"
import { SiteHeader } from "@/registry/components/site-header/site-header"
import { Example as StatusBarExample } from "@/registry/components/status-bar/example"
import { TeamSwitcher } from "@/registry/components/team-switcher/team-switcher"
import { WorkspacePane, WorkspaceSplit } from "@/registry/layouts/workspace-split-01"
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Switch } from "@/components/ui/switch"
import { ConfirmDemo, FilterDemo, PaletteDemo, ParametersDemo, Runtime, SidebarStage, UploadDemo } from "./demos"
import { KeyValueList } from "@/registry/components/key-value-list/key-value-list"
import { Sparkline } from "@/registry/components/sparkline/sparkline"
import { InlineMessage } from "@/registry/components/inline-message/inline-message"
import { StatusIndicator } from "@/registry/components/status-indicator/status-indicator"
import { InspectorPanel, InspectorSection } from "@/registry/components/inspector-panel/inspector-panel"
import { CodeViewer } from "@/registry/components/code-viewer/code-viewer"
import { HighlightedText } from "@/registry/components/highlighted-text/highlighted-text"
import { ComparisonDemo } from "./control-demos"
import { PageHeader } from "@/registry/components/page-header/page-header"
import { AudioDemo, MasterDetailDemo, SortDemo, ChipsDemo, TasksDemo, ColumnsDemo, PathDemo, TreeDemo, KeyValueDemo, NumberDemo, PaginationDemo, SegmentedDemo, TagDemo, ToolbarDemo } from "./control-demos"
import { ComboboxDemo, CopyDemo, DateDemo, DateRangeDemo, EditableDemo, LongTextDemo, HostFilterDemo, ResponsiveTableDemo, SortableDemo, ThreeWayDemo } from "./record-demos"
import { Launcher, type LauncherProps } from "@/catalog/lab/demos/launcher"
import { ProjectWorkspace } from "@/catalog/lab/demos/project-workspace"
import { SupportDesk } from "@/catalog/lab/demos/support-desk"
import { ChartAreaInteractive, ChartDemo } from "./lazy-charts"
import { story } from "./types"

// ---------------------------------------------------------------- sample data (catalog-only, not part of any item)

type Row = { id: number; name: string; status: string; owner: string }
const ROWS: Row[] = [
  { id: 1, name: "Quarterly report", status: "Active", owner: "Ada" },
  { id: 2, name: "Onboarding flow", status: "Paused", owner: "Grace" },
  { id: 3, name: "Billing export", status: "Active", owner: "Linus" },
  { id: 4, name: "Search relevance", status: "Draft", owner: "Ada" },
]
const COLUMNS: DataTableColumn<Row>[] = [
  { id: "name", header: "Name", cell: (r) => r.name },
  { id: "status", header: "Status", cell: (r) => r.status },
  { id: "owner", header: "Owner", cell: (r) => r.owner },
]
const DAYS = Array.from({ length: 45 }, (_, i) => {
  const d = new Date(2026, 0, 1 + i)
  return { date: d.toISOString().slice(0, 10), visits: 120 + ((i * 37) % 70), signups: 40 + ((i * 17) % 30) }
})
const LOGS = [
  { id: "1", time: "12:00:01", level: "info", source: "renderer", message: "Loaded 1,204 rows" },
  { id: "2", time: "12:00:03", level: "warn", source: "main", message: "Cache is stale" },
  { id: "3", time: "12:00:05", level: "error", source: "main", message: "Export failed: disk full" },
] as const
const NAV_ITEMS = [
  { title: "Home", icon: <HomeIcon />, isActive: true },
  { title: "Documents", icon: <FileTextIcon /> },
  { title: "Settings", icon: <SettingsIcon /> },
]

export const composites = [
  story("empty-state", {
    controls: [{ name: "title", kind: "text" }, { name: "description", kind: "text" }, { name: "action", kind: "boolean" }],
    base: { title: "No items yet", description: "Create one to get started.", action: true },
    render: (p) => (
      <div className="rounded-lg border border-dashed">
        <EmptyState title={p.title} description={p.description} icon={<InboxIcon />}>
          {p.action && <Button size="sm">New item</Button>}
        </EmptyState>
      </div>
    ),
  }),
  story("error-panel", {
    base: { title: "Could not load", message: "The list could not be loaded.", details: "503 Service Unavailable" },
    render: (p) => <ErrorPanel title={p.title} message={p.message} details={p.details} onRetry={p.retry ? () => undefined : undefined} retryLabel={p.retryLabel} />,
    controls: [{ name: "title", kind: "text" }, { name: "message", kind: "text" }, { name: "retry", kind: "boolean" }, { name: "retryLabel", kind: "text" }],
    states: { error: {} },
  }),
  story("confirm-dialog", {
    fillStates: ["open"],
    controls: [{ name: "destructive", kind: "boolean" }, { name: "threeActions", kind: "boolean", label: "Three actions" }],
    base: { destructive: true, threeActions: false },
    render: (p, { state }) => p.threeActions ? <ThreeWayDemo key={state} openNow={state === "open"} /> : <ConfirmDemo key={`${state}${p.destructive}`} openNow={state === "open"} destructive={Boolean(p.destructive)} />,
  }),
  story("settings-section", {
    controls: [{ name: "title", kind: "text" }, { name: "description", kind: "text" }, { name: "footer", kind: "boolean" }],
    base: { title: "Notifications", description: "Choose what you hear about.", footer: false },
    render: (p) => (
      <SettingsSection title={p.title} description={p.description} footer={p.footer ? <Button size="sm">Save</Button> : undefined}>
        <label className="flex items-center justify-between gap-2 text-sm">
          Email digest <Switch />
        </label>
      </SettingsSection>
    ),
  }),
  story("parameter-panel", {
    states: { disabled: {}, invalid: {} },
    render: (_p, { state }) => <ParametersDemo key={state} disabled={state === "disabled"} invalid={state === "invalid"} />,
  }),
  story("file-upload", {
    controls: [{ name: "disabled", kind: "boolean" }],
    render: (p, { state }) => <UploadDemo key={state} disabled={state === "disabled" || Boolean(p.disabled)} error={state === "error"} />,
  }),
  story("menu-actions", {
    fillStates: ["default"],
    frame: "fill",
    render: () => (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>Row actions</DropdownMenuTrigger>
        <DropdownMenuContent>
          <MenuActionItems actions={[{ label: "Rename" }, { label: "Duplicate" }, { label: "Delete", variant: "destructive", separatorBefore: true }]} />
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),
  story("data-table", {
    controls: [{ name: "selectable", kind: "boolean" }, { name: "initialPageSize", kind: "number", min: 1, max: 20 }, { name: "responsive", kind: "boolean", label: "Responsive example" }, { name: "hostFilter", kind: "boolean", label: "Filtered by the host" }, { name: "syncSelection", kind: "boolean" }],
    base: { selectable: false, initialPageSize: 10, responsive: false, hostFilter: false, syncSelection: false },
    states: { loading: { loading: true }, empty: { data: [], emptyMessage: "No records" }, selected: { selectable: true } },
    render: (p, { state }) => p.hostFilter ? <HostFilterDemo sync={Boolean(p.syncSelection)} /> : p.responsive && state === "default" ? <ResponsiveTableDemo key={p.initialPageSize} pageSize={p.initialPageSize} /> : (
      <DataTable<Row>
        data={p.data ?? ROWS}
        columns={COLUMNS}
        loading={p.loading}
        emptyMessage={p.emptyMessage}
        selectable={p.selectable}
        initialPageSize={p.initialPageSize}
        rowActions={() => [{ label: "Open" }, { label: "Delete", variant: "destructive" }]}
      />
    ),
  }),
  story("filter-bar", {
    controls: [{ name: "searchPlaceholder", kind: "text" }, { name: "dates", kind: "boolean", label: "With a date range" }, { name: "chips", kind: "boolean", label: "With quick-filter chips" }],
    base: { searchPlaceholder: "Search records", dates: false },
    render: function Render(p) {
      return <FilterDemo placeholder={p.searchPlaceholder} dates={p.dates} chips={p.chips} />
    },
  }),
  story("metric-strip", {
    states: { loading: { loading: true } },
    render: (p) => (
      <MetricStrip
        loading={p.loading}
        items={[
          { id: "rows", label: "Rows", value: "1,204", icon: <ActivityIcon />, tone: "primary" },
          { id: "errors", label: "Errors", value: "3", tone: "warning", hint: "since yesterday" },
          { id: "ok", label: "Healthy", value: "98%", tone: "success" },
        ]}
      />
    ),
  }),
  story("section-cards", {
    states: { loading: { loading: true } },
    render: (p) => (
      <SectionCards
        loading={p.loading}
        metrics={[
          { id: "revenue", label: "Revenue", value: "$12,400", delta: "+8%", trend: "up", headline: "Trending up", detail: "Last 30 days" },
          { id: "users", label: "Users", value: "1,284", delta: "-2%", trend: "down", headline: "Slightly down", detail: "Last 30 days" },
        ]}
      />
    ),
  }),
  story("chart-area-interactive", {
    controls: [{ name: "title", kind: "text" }],
    base: { title: "Visits" },
    states: { loading: { loading: true }, empty: { data: [] } },
    render: (p) => <ChartAreaInteractive title={p.title} loading={p.loading} data={p.data ?? DAYS} series={[{ key: "visits", label: "Visits" }, { key: "signups", label: "Signups", color: "var(--chart-2)" }]} />,
  }),
  story("site-header", {
    controls: [{ name: "title", kind: "text" }],
    base: { title: "Overview" },
    render: (p) => (
      <SidebarProvider className="min-h-0">
        <SiteHeader title={p.title}>
          <Button size="sm" variant="outline">Export</Button>
        </SiteHeader>
      </SidebarProvider>
    ),
  }),
  story("sidebar-nav", {
    frame: "fill",
    states: { selected: {} },
    render: (_p, { state }) => (
      <SidebarStage>
        <NavMain items={NAV_ITEMS.map((i, n) => ({ ...i, isActive: state === "selected" ? n === 1 : n === 0 }))} primaryAction={{ label: "Quick create" }} />
        <NavSecondary items={[{ title: "Help", icon: <InboxIcon /> }]} className="mt-auto" />
      </SidebarStage>
    ),
  }),
  story("nav-documents", {
    frame: "fill",
    states: { empty: {} },
    render: (_p, { state }) => (
      <SidebarStage>
        <NavDocuments
          label="Recent"
          items={state === "empty" ? [] : [{ id: "1", name: "Quarterly report", icon: <FileTextIcon />, actions: [{ label: "Rename" }, { label: "Delete", variant: "destructive" }] }, { id: "2", name: "Roadmap", icon: <FolderIcon /> }]}
        />
      </SidebarStage>
    ),
  }),
  story("nav-user", {
    frame: "fill",
    fillStates: ["open"],
    render: (_p, { state }) => (
      <SidebarStage footer={<NavUser key={state} user={{ name: "Ada Lovelace", email: "ada@example.com" }} menuActions={[{ label: "Account" }, { label: "Sign out", separatorBefore: true }]} />} />
    ),
  }),
  story("team-switcher", {
    frame: "fill",
    render: () => (
      <SidebarStage header={<TeamSwitcher teams={[{ id: "acme", name: "Acme Inc", logo: <BuildingIcon />, description: "Team" }, { id: "home", name: "Personal", logo: <HomeIcon />, description: "Free" }]} />} />
    ),
  }),
  story("nav-collapsible", {
    frame: "fill",
    states: { selected: {} },
    render: (_p, { state }) => (
      <SidebarStage>
        <NavCollapsible
          label="Settings"
          items={[
            { title: "General", icon: <SettingsIcon />, isActive: true, items: [{ title: "Profile", isActive: state === "selected" }, { title: "Billing" }] },
            { title: "Team", icon: <BuildingIcon />, items: [{ title: "Members" }] },
          ]}
        />
      </SidebarStage>
    ),
  }),
  story("desktop-adapter", {
    render: () => (
      <DesktopProvider adapter={createBrowserAdapter()}>
        <Runtime />
      </DesktopProvider>
    ),
  }),
  story("status-bar", {
    render: () => (
      <div className="overflow-hidden rounded-lg border">
        <StatusBarExample />
      </div>
    ),
  }),
  story("log-panel", {
    states: { empty: { entries: [] } },
    render: (p) => (
      <div className="h-56 overflow-hidden rounded-lg border">
        <LogPanel entries={p.entries ?? [...LOGS]} onClear={() => undefined} />
      </div>
    ),
  }),
  story("command-palette", {
    fillStates: ["open"],
    render: (_p, { state }) => <PaletteDemo key={state} open={state === "open"} />,
  }),
  story("workspace-split-01", {
    frame: "fill",
    controls: [{ name: "secondaryLabel", kind: "text" }],
    base: { secondaryLabel: "details" },
    render: (p) => (
      <div className="h-full overflow-hidden rounded-xl border">
        <WorkspaceSplit
          id="catalog-split"
          primary={<WorkspacePane title="Items">A list or editor.</WorkspacePane>}
          secondary={<WorkspacePane title="Details">The selected item.</WorkspacePane>}
          secondaryLabel={p.secondaryLabel}
          defaultSecondarySize={40}
        />
      </div>
    ),
  }),
  story("app-toolbar", {
    states: { disabled: { disabled: true } },
    base: { size: "sm", end: false },
    controls: [{ name: "disabled", kind: "boolean" }, { name: "size", kind: "select", options: ["sm", "default", "lg"] }, { name: "end", kind: "boolean", label: "With a search field" }],
    render: (p) => <ToolbarDemo disabled={p.disabled} size={p.size} end={p.end} />,
  }),
  story("segmented-control", {
    main: "SegmentedControl",
    base: { icons: false },
    controls: [{ name: "size", kind: "select", options: ["default", "sm"] }, { name: "fullWidth", kind: "boolean" }, { name: "icons", kind: "boolean", label: "Icons" }, { name: "disabled", kind: "boolean" }],
    states: { disabled: { disabled: true } },
    render: (p) => <div className={p.fullWidth ? "w-80" : undefined}><SegmentedDemo disabled={p.disabled} size={p.size} fullWidth={p.fullWidth} icons={p.icons} /></div>,
  }),
  story("sortable-header", {
    base: { label: "Name" },
    controls: [{ name: "label", kind: "text" }, { name: "disabled", kind: "boolean" }],
    states: { selected: { sorted: true }, disabled: { disabled: true } },
    render: (p, { state }) => <SortableDemo key={state} label={p.label} disabled={p.disabled} sorted={p.sorted} />,
  }),
  story("long-text", {
    base: { text: "Minutes of the quarterly planning meeting, with the appendices and the corrected attendance list from the second session.pdf", lines: "2" },
    controls: [{ name: "text", kind: "text" }, { name: "lines", kind: "select", options: ["1", "2", "3", "4"] }],
    render: (p) => <LongTextDemo text={p.text} lines={Number(p.lines) as 1 | 2 | 3 | 4} />,
  }),
  story("date-field", {
    base: { initial: "2026-03-04" },
    controls: [{ name: "minYear", kind: "number", label: "Earliest year" }, { name: "maxYear", kind: "number", label: "Latest year" }, { name: "required", kind: "boolean" }, { name: "disabled", kind: "boolean" }],
    states: { invalid: { error: "Enter a date before the end of the project." }, disabled: { disabled: true } },
    render: (p, { state }) => <DateDemo key={state} initial={p.initial} minYear={p.minYear} maxYear={p.maxYear} required={p.required} disabled={p.disabled} error={p.error} />,
  }),
  story("date-range-field", {
    controls: [{ name: "list", kind: "boolean", label: "Filter a list" }, { name: "disabled", kind: "boolean" }],
    states: { invalid: { invalid: true }, disabled: { disabled: true } },
    render: (p, { state }) => <DateRangeDemo key={state} list={p.list} disabled={p.disabled} invalid={p.invalid} />,
  }),
  story("copy-button", {
    base: { label: "Copy", variant: "outline", size: "default", iconOnly: false, refuse: false },
    controls: [
      { name: "label", kind: "text" },
      { name: "variant", kind: "select", options: ["default", "outline", "secondary", "ghost"] },
      { name: "size", kind: "select", options: ["default", "xs", "sm", "lg"] },
      { name: "iconOnly", kind: "boolean", label: "Icon only" },
      { name: "refuse", kind: "boolean", label: "Clipboard refuses" },
      { name: "disabled", kind: "boolean" },
    ],
    states: { disabled: { disabled: true } },
    render: (p) => <CopyDemo label={p.label} variant={p.variant} size={p.size} iconOnly={p.iconOnly} refuse={p.refuse} disabled={p.disabled} />,
  }),
  story("create-combobox", {
    base: { creatable: true },
    controls: [{ name: "creatable", kind: "boolean", label: "Can create" }, { name: "loading", kind: "boolean" }, { name: "disabled", kind: "boolean" }, { name: "invalid", kind: "boolean" }],
    states: { empty: { empty: true }, loading: { loading: true }, disabled: { disabled: true }, invalid: { invalid: true } },
    render: (p, { state }) => <ComboboxDemo key={state} creatable={p.creatable} empty={p.empty} loading={p.loading} disabled={p.disabled} invalid={p.invalid} />,
  }),
  story("editable-table", {
    base: { columnCount: 3 },
    controls: [{ name: "columnCount", kind: "number", label: "Columns", min: 1, max: 5 }, { name: "disabled", kind: "boolean" }],
    states: { empty: { empty: true }, invalid: { invalid: true }, disabled: { disabled: true } },
    render: (p, { state }) => <EditableDemo key={state} columnCount={p.columnCount} disabled={p.disabled} empty={p.empty} invalid={p.invalid} />,
  }),
  story("audio-player", {
    controls: [],
    states: { empty: { empty: true }, disabled: { unavailable: true }, error: { broken: true } },
    render: (p, { state }) => <AudioDemo key={state} empty={p.empty} unavailable={p.unavailable} suspended={p.suspended} broken={p.broken} />,
  }),
  story("number-input", {
    base: { min: 1, max: 64, step: 1, unit: "workers" },
    controls: [{ name: "min", kind: "number" }, { name: "max", kind: "number" }, { name: "step", kind: "number", min: 0.1 }, { name: "unit", kind: "text" }, { name: "disabled", kind: "boolean" }, { name: "invalid", kind: "boolean" }],
    states: { disabled: { disabled: true }, invalid: { invalid: true } },
    render: (p) => <NumberDemo key={`${p.step}`} disabled={p.disabled} invalid={p.invalid} min={p.min} max={p.max} step={p.step} unit={p.unit} />,
  }),
  story("tag-input", {
    base: { maxTags: 8 },
    controls: [{ name: "maxTags", kind: "number", min: 1 }, { name: "disabled", kind: "boolean" }],
    states: { disabled: { disabled: true }, invalid: { initial: ["this tag is much too long to accept"] } },
    render: (p, { state }) => <TagDemo key={state} disabled={p.disabled} maxTags={p.maxTags} initial={p.initial} />,
  }),
  story("key-value-editor", {
    controls: [{ name: "disabled", kind: "boolean" }],
    states: { empty: { initial: [] }, disabled: { disabled: true }, invalid: { initial: [{ key: "A", value: "1" }, { key: "A", value: "2" }] } },
    render: (p, { state }) => <KeyValueDemo key={state} disabled={p.disabled} initial={p.initial} />,
  }),
  story("key-value-list", {
    main: "KeyValueList",
    states: { loading: { loading: true }, empty: { items: [] } },
    base: { layout: "inline", dividers: true, items: [{ label: "Name", value: "report.csv" }, { label: "Size", value: "1.2 MB" }, { label: "Path", value: "/home/ada/data/report.csv", mono: true }, { label: "Owner" }] },
    render: (p) => <div className="w-96"><KeyValueList {...(p as React.ComponentProps<typeof KeyValueList>)} /></div>,
  }),
  story("table-pagination", {
    controls: [{ name: "total", kind: "number", min: 0 }, { name: "loading", kind: "boolean" }],
    base: { total: 1204 },
    states: { loading: { loading: true }, empty: { total: 0 } },
    render: (p) => <PaginationDemo loading={p.loading} total={p.total} />,
  }),
  story("path-input", {
    base: { kind: "directory", browse: true },
    controls: [{ name: "kind", kind: "select", options: ["file", "directory"] }, { name: "browse", kind: "boolean", label: "Browse button" }, { name: "disabled", kind: "boolean" }],
    states: { disabled: { disabled: true }, invalid: { invalid: true }, loading: { slow: true } },
    render: (p, { state }) => <PathDemo key={`${state}${p.kind}`} kind={p.kind} browse={p.browse} disabled={p.disabled} invalid={p.invalid} slow={p.slow} />,
  }),
  story("column-visibility", {
    controls: [{ name: "disabled", kind: "boolean" }],
    states: { disabled: { disabled: true } },
    frame: "fill",
    render: (p) => (
      <div className="flex h-full justify-end p-2">
        <ColumnsDemo disabled={p.disabled} />
      </div>
    ),
  }),
  story("tree-view", {
    states: { empty: { empty: true }, selected: { selected: true } },
    render: (p, { state }) => <TreeDemo key={state} empty={p.empty} selected={p.selected} />,
  }),
  story("data-chart", {
    base: { type: "line" },
    controls: [{ name: "type", kind: "select", options: ["line", "bar", "stacked-bar", "area"] }, { name: "legend", kind: "boolean" }, { name: "percent", kind: "boolean", label: "Format as %" }, { name: "max", kind: "number", label: "Top of the axis" }],
    states: { loading: { loading: true }, empty: { empty: true } },
    render: (p) => <ChartDemo type={p.type} legend={p.legend} percent={p.percent} max={p.max || undefined} loading={p.loading} empty={p.empty} />,
  }),
  story("sparkline", {
    main: "Sparkline",
    base: { values: [3, 5, 4, 8, 6, 9, 12, 10, 14], ariaLabel: "Requests, last 12 hours", tone: "default", filled: true },
    states: { empty: { values: [] } },
    render: (p) => <Sparkline {...(p as React.ComponentProps<typeof Sparkline>)} className="h-10 w-40" />,
  }),
  story("task-progress", {
    states: { empty: { empty: true }, error: { error: true } },
    render: (p, { state }) => <TasksDemo key={state} empty={p.empty} error={p.error} />,
  }),
  story("inline-message", {
    base: { tone: "warning", title: "Unsaved changes", children: "Leaving this page discards your edits." },
    render: (p) => (
      <div className="w-[28rem] max-w-full">
        <InlineMessage tone={p.tone} title={p.title || undefined} onDismiss={() => undefined} action={{ label: "Save", onSelect: () => undefined }}>
          {p.children}
        </InlineMessage>
      </div>
    ),
  }),
  story("status-indicator", {
    base: { tone: "success", label: "Connected", pulse: false, size: "md", live: true },
    render: (p) => <StatusIndicator tone={p.tone} label={p.label} pulse={p.pulse} size={p.size} live={p.live} />,
  }),
  story("inspector-panel", {
    main: "InspectorPanel",
    frame: "fill",
    states: { empty: { empty: true } },
    base: { title: "report.csv", subtitle: "CSV file", empty: false },
    render: (p) => (
      <div className="h-full w-80 max-w-full overflow-hidden rounded-lg border">
        <InspectorPanel title={p.title} subtitle={p.subtitle} empty={p.empty} onClose={() => undefined} footer={<><Button size="sm" variant="outline">Reset</Button><Button size="sm">Apply</Button></>}>
          <InspectorSection title="Details">
            <KeyValueList dividers={false} items={[{ label: "Size", value: "1.2 MB" }, { label: "Rows", value: "20,000" }, { label: "Path", value: "/data/report.csv", mono: true }]} />
          </InspectorSection>
          <InspectorSection title="Format" defaultOpen={false}>
            <KeyValueList dividers={false} items={[{ label: "Delimiter", value: "," }, { label: "Encoding", value: "UTF-8" }]} />
          </InspectorSection>
        </InspectorPanel>
      </div>
    ),
  }),
  story("code-viewer", {
    base: { label: "config.json", code: JSON.stringify({ name: "demo", retries: 3, endpoints: ["https://a.test", "https://b.test"], verbose: false }, null, 2), lineNumbers: true, wrap: false },
    states: { empty: { code: "" } },
    render: (p) => <div className="w-[28rem] max-w-full"><CodeViewer {...(p as React.ComponentProps<typeof CodeViewer>)} highlightLines={[3]} className="max-h-64" /></div>,
  }),
  story("filter-chips", {
    states: { empty: { empty: true } },
    render: (p, { state }) => <ChipsDemo key={state} empty={p.empty} />,
  }),
  story("highlighted-text", {
    base: { text: "Quarterly report for the finance team", query: "report finance" },
    render: (p) => <p className="text-sm"><HighlightedText text={p.text} query={String(p.query).split(" ")} /></p>,
  }),
  story("page-header", {
    base: { title: "Datasets", description: "Files available to your experiments.", variant: "page", meta: "" },
    controls: [{ name: "title", kind: "text" }, { name: "description", kind: "text" }, { name: "variant", kind: "select", options: ["page", "section"] }],
    render: (p) => (
      <div className="w-[36rem] max-w-full">
        <PageHeader
          title={p.title}
          description={p.description || undefined}
          variant={p.variant}
          meta={<Badge variant="secondary">24</Badge>}
          actions={<><Button size="sm" variant="outline">Export</Button><Button size="sm">Import</Button></>}
          breadcrumb={<span className="text-xs text-muted-foreground">Projects / Alpha</span>}
          tabs={<span className="text-xs text-muted-foreground">(tabs go here)</span>}
        />
      </div>
    ),
  }),
  story("sort-selector", {
    controls: [{ name: "size", kind: "select", options: ["default", "sm"] }, { name: "disabled", kind: "boolean" }],
    base: { size: "sm" },
    states: { disabled: { disabled: true } },
    render: (p) => <SortDemo disabled={p.disabled} size={p.size} />,
  }),
  story("app-frame-01", {
    frame: "fill",
    base: { navigation: "sidebar", contentWidth: "full", sectionPanel: false },
    controls: [
      { name: "navigation", kind: "select", options: ["sidebar", "rail", "top", "none"] },
      { name: "contentWidth", kind: "select", options: ["full", "medium", "reading"] },
      { name: "sectionPanel", kind: "boolean" },
    ],
    render: (p) => <SupportDesk {...p} />,
  }),
  story("command-stage-01", {
    frame: "fill",
    // No autofocus: on a catalog page the preview must not take the keyboard from the page around it.
    base: { view: "lookup", presentation: "window", previewPlacement: "right", contentWidth: "contained", activateOn: "click", search: true, grouped: true, footer: true, resizable: true, autoFocus: false, split: "50", panelWidth: "768", panelHeight: "448", position: "center", align: "center" },
    controls: [
      { name: "view", kind: "select", label: "example", options: ["lookup", "apps", "resources", "actions"] },
      { name: "presentation", kind: "select", options: ["window", "panel"] },
      { name: "previewPlacement", kind: "select", options: ["right", "bottom", "none"] },
      { name: "activateOn", kind: "select", options: ["click", "double-click"] },
      { name: "search", kind: "boolean" },
      { name: "grouped", kind: "boolean" },
      { name: "footer", kind: "boolean" },
      { name: "resizable", kind: "boolean" },
    ],
    render: (p) => <Launcher key={String(p.view)} {...(p as LauncherProps)} />,
  }),
  story("workspace-frame-01", {
    frame: "fill",
    base: { view: "editor", toolbarPlacement: "full", bottomSpan: "center", left: true, right: true, bottom: false },
    controls: [
      { name: "view", kind: "select", label: "example", options: ["editor", "explorer", "inspector", "reader"] },
      { name: "toolbarPlacement", kind: "select", options: ["full", "center"] },
      { name: "bottomSpan", kind: "select", options: ["center", "full"] },
      { name: "left", kind: "boolean" },
      { name: "right", kind: "boolean" },
      { name: "bottom", kind: "boolean" },
    ],
    render: (p) => <ProjectWorkspace key={String(p.view)} {...p} />,
  }),
  story("master-detail-01", {
    frame: "fill",
    base: { listWidth: "md" },
    controls: [{ name: "listWidth", kind: "select", options: ["sm", "md", "lg"] }],
    states: { empty: { empty: true } },
    render: (p) => <MasterDetailDemo empty={p.empty} listWidth={p.listWidth} />,
  }),
  story("metric-comparison", {
    controls: [{ name: "third", kind: "boolean", label: "Third column" }, { name: "noDifference", kind: "boolean", label: "Hide differences" }],
    states: { empty: { empty: true } },
    render: (p) => <ComparisonDemo third={p.third} noDifference={p.noDifference} empty={p.empty} />,
  }),
]
