import { useState } from "react"
import { CopyIcon, LayoutGridIcon, ListIcon, SaveIcon, TableIcon, Trash2Icon, BoldIcon, ItalicIcon } from "lucide-react"

import { DataChart } from "@/registry/components/data-chart/data-chart"
import { FilterChips, type FilterChip } from "@/registry/components/filter-chips/filter-chips"
import { TaskProgress, type TaskItem } from "@/registry/components/task-progress/task-progress"
import { TooltipProvider } from "@/components/ui/tooltip"
import { FileIcon, FolderIcon, FolderOpenIcon } from "lucide-react"
import { ColumnVisibility } from "@/registry/components/column-visibility/column-visibility"
import { PathInput } from "@/registry/components/path-input/path-input"
import { TreeView, type TreeNode } from "@/registry/components/tree-view/tree-view"
import { AppToolbar } from "@/registry/components/app-toolbar/app-toolbar"
import { KeyValueEditor, type KeyValueEntry } from "@/registry/components/key-value-editor/key-value-editor"
import { NumberInput } from "@/registry/components/number-input/number-input"
import { SegmentedControl } from "@/registry/components/segmented-control/segmented-control"
import { TablePagination } from "@/registry/components/table-pagination/table-pagination"
import { TagInput } from "@/registry/components/tag-input/tag-input"

/** Stateful wrappers so the catalog can preview controlled components. Catalog-only: never part of an item. */

export function SegmentedDemo({ disabled, size, fullWidth, icons }: { disabled?: boolean; size?: "default" | "sm"; fullWidth?: boolean; icons?: boolean }) {
  const [v, setV] = useState("list")
  return (
    <SegmentedControl
      ariaLabel="View mode"
      value={v}
      onValueChange={setV}
      disabled={disabled}
      size={size}
      fullWidth={fullWidth}
      options={[
        { value: "list", label: "List", icon: icons ? <ListIcon /> : undefined },
        { value: "grid", label: "Grid", icon: icons ? <LayoutGridIcon /> : undefined },
        { value: "table", label: "Table", icon: icons ? <TableIcon /> : undefined, disabled: false },
      ]}
    />
  )
}

export function NumberDemo({ disabled, invalid, min, max, step, unit }: { disabled?: boolean; invalid?: boolean; min?: number; max?: number; step?: number; unit?: string }) {
  const [v, setV] = useState<number | null>(8)
  return <NumberInput ariaLabel="Worker count" value={v} onValueChange={setV} disabled={disabled} invalid={invalid} min={min} max={max} step={step} unit={unit || undefined} />
}

export function TagDemo({ disabled, maxTags, initial }: { disabled?: boolean; maxTags?: number; initial?: string[] }) {
  const [tags, setTags] = useState(initial ?? ["design", "draft"])
  return (
    <div className="w-80">
      <TagInput ariaLabel="Labels" value={tags} onValueChange={setTags} disabled={disabled} maxTags={maxTags || undefined} validate={(t) => (t.length > 20 ? "Keep tags under 20 characters" : null)} />
    </div>
  )
}

export function KeyValueDemo({ disabled, initial }: { disabled?: boolean; initial?: KeyValueEntry[] }) {
  const [rows, setRows] = useState<KeyValueEntry[]>(initial ?? [{ key: "API_URL", value: "https://example.test" }, { key: "LOG_LEVEL", value: "info" }])
  return (
    <div className="w-[28rem] max-w-full">
      <KeyValueEditor value={rows} onValueChange={setRows} disabled={disabled} keyLabel="Name" addLabel="Add variable" emptyMessage="No variables yet." />
    </div>
  )
}

export function PaginationDemo({ loading, total }: { loading?: boolean; total?: number }) {
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  return (
    <div className="w-[40rem] max-w-full">
      <TablePagination page={page} pageSize={size} total={total ?? 1204} loading={loading} onPageChange={setPage} onPageSizeChange={(n) => { setSize(n); setPage(1) }} />
    </div>
  )
}

export function ToolbarDemo({ disabled }: { disabled?: boolean }) {
  const [bold, setBold] = useState(false)
  const [italic, setItalic] = useState(false)
  return (
    <TooltipProvider>
      <div className="w-[40rem] max-w-full overflow-hidden rounded-lg border">
        <AppToolbar
          ariaLabel="Editor tools"
          groups={[
            { id: "file", actions: [{ id: "save", label: "Save", icon: <SaveIcon />, shortcut: "Ctrl+S", showLabel: true, disabled }] },
            { id: "format", actions: [{ id: "bold", label: "Bold", icon: <BoldIcon />, pressed: bold, onSelect: () => setBold((b) => !b), disabled }, { id: "italic", label: "Italic", icon: <ItalicIcon />, pressed: italic, onSelect: () => setItalic((b) => !b), disabled }] },
            { id: "edit", actions: [{ id: "copy", label: "Copy", icon: <CopyIcon />, disabled }, { id: "delete", label: "Delete", icon: <Trash2Icon />, variant: "destructive", disabled }] },
          ]}
        />
      </div>
    </TooltipProvider>
  )
}

export function PathDemo({ kind, disabled, invalid, slow, browse }: { kind?: "file" | "directory"; disabled?: boolean; invalid?: boolean; slow?: boolean; browse?: boolean }) {
  const [path, setPath] = useState("")
  return (
    <div className="w-[32rem] max-w-full">
      <PathInput
        ariaLabel="Path"
        kind={kind}
        value={path}
        onValueChange={setPath}
        disabled={disabled}
        error={invalid ? "Folder does not exist" : undefined}
        onBrowse={browse === false ? undefined : () => new Promise((r) => setTimeout(() => r(kind === "directory" ? "/home/ada/exports" : "/home/ada/data/report.csv"), slow ? 60000 : 400))}
      />
    </div>
  )
}

const COLUMNS = [
  { id: "name", label: "Name", locked: true },
  { id: "status", label: "Status" },
  { id: "owner", label: "Owner" },
  { id: "updated", label: "Updated" },
]
export function ColumnsDemo({ disabled }: { disabled?: boolean }) {
  const [hidden, setHidden] = useState<string[]>(["owner"])
  return <ColumnVisibility columns={COLUMNS} hidden={hidden} onHiddenChange={setHidden} disabled={disabled} />
}

const TREE: TreeNode[] = [
  { id: "src", label: "src", icon: <FolderIcon />, children: [
    { id: "components", label: "components", icon: <FolderIcon />, children: [{ id: "button", label: "button.tsx", icon: <FileIcon />, meta: "1 KB" }, { id: "card", label: "card.tsx", icon: <FileIcon />, meta: "2 KB" }] },
    { id: "app", label: "app.tsx", icon: <FileIcon />, meta: "4 KB" },
    { id: "locked", label: "secrets.env", icon: <FileIcon />, disabled: true },
  ] },
  { id: "docs", label: "docs", icon: <FolderOpenIcon />, children: [{ id: "readme", label: "README.md", icon: <FileIcon /> }] },
  { id: "pkg", label: "package.json", icon: <FileIcon />, meta: "1 KB" },
]
export function TreeDemo({ empty, selected }: { empty?: boolean; selected?: boolean }) {
  const [sel, setSel] = useState<string | null>(selected ? "card" : null)
  return (
    <div className="w-72 rounded-lg border bg-card p-1">
      <TreeView ariaLabel="Project files" nodes={empty ? [] : TREE} selectedId={sel} onSelect={setSel} defaultExpandedIds={selected ? ["src", "components"] : ["src"]} emptyMessage="No files." />
    </div>
  )
}

// ---------------------------------------------------------------- Phase 3 demos

const CHART_DATA = [
  { month: "Jan", train: 0.92, valid: 1.05, runs: 4 },
  { month: "Feb", train: 0.71, valid: 0.88, runs: 7 },
  { month: "Mar", train: 0.55, valid: 0.74, runs: 6 },
  { month: "Apr", train: 0.42, valid: 0.66, runs: 9 },
  { month: "May", train: 0.35, valid: 0.64, runs: 11 },
  { month: "Jun", train: 0.3, valid: 0.65, runs: 8 },
]
export function ChartDemo({ type, loading, empty, legend, percent }: { type: "line" | "bar" | "stacked-bar" | "area"; loading?: boolean; empty?: boolean; legend?: boolean; percent?: boolean }) {
  return (
    <div className="w-[36rem] max-w-full">
      <DataChart
        type={type}
        xKey="month"
        data={empty ? [] : CHART_DATA}
        loading={loading}
        legend={legend}
        valueFormatter={percent ? (v) => `${Math.round(v * 100)}%` : undefined}
        series={[{ key: "train", label: "Train loss" }, { key: "valid", label: "Validation loss" }]}
      />
    </div>
  )
}

const TASKS: TaskItem[] = [
  { id: "1", label: "Import report.csv", status: "running", progress: 62, detail: "Row 12,400 of 20,000" },
  { id: "2", label: "Index documents", status: "running", detail: "Scanning…" },
  { id: "3", label: "Export model", status: "queued" },
  { id: "4", label: "Upload backup", status: "error", error: "Connection lost. Retry when online." },
  { id: "5", label: "Validate schema", status: "done", detail: "No problems found" },
]
export function TasksDemo({ empty, error }: { empty?: boolean; error?: boolean }) {
  const [tasks, setTasks] = useState<TaskItem[]>(empty ? [] : error ? TASKS.filter((t) => t.status === "error") : TASKS)
  return (
    <div className="w-[28rem] max-w-full rounded-lg border bg-card">
      <TaskProgress
        tasks={tasks}
        onCancel={(id) => setTasks((l) => l.map((t) => (t.id === id ? { ...t, status: "cancelled", detail: undefined } : t)))}
        onRetry={(id) => setTasks((l) => l.map((t) => (t.id === id ? { ...t, status: "queued", error: undefined } : t)))}
        onClearFinished={() => setTasks((l) => l.filter((t) => t.status === "running" || t.status === "queued"))}
      />
    </div>
  )
}

export function ChipsDemo({ empty }: { empty?: boolean }) {
  const [chips, setChips] = useState<FilterChip[]>(empty ? [] : [{ id: "status", label: "Status", value: "Active" }, { id: "owner", label: "Owner", value: "Ada" }, { id: "q", label: "Contains", value: "report" }])
  return (
    <div className="flex flex-col gap-2">
      <FilterChips chips={chips} onRemove={(id) => setChips((c) => c.filter((x) => x.id !== id))} onClearAll={() => setChips([])} />
      {chips.length === 0 && <span className="text-sm text-muted-foreground">No filters (the component renders nothing).</span>}
    </div>
  )
}
