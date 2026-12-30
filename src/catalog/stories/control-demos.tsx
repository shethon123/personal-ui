import { Input } from "@/components/ui/input"
import { useState } from "react"
import { CopyIcon, LayoutGridIcon, ListIcon, SaveIcon, TableIcon, Trash2Icon, BoldIcon, ItalicIcon } from "lucide-react"

import { FilterChips, type FilterChip } from "@/registry/components/filter-chips/filter-chips"
import { TaskProgress, type TaskItem } from "@/registry/components/task-progress/task-progress"
import { MasterDetail } from "@/registry/layouts/master-detail-01/master-detail"
import { SortSelector, type SortState } from "@/registry/components/sort-selector/sort-selector"
import { MetricComparison } from "@/registry/components/metric-comparison/metric-comparison"
import { TooltipProvider } from "@/components/ui/tooltip"
import { FileIcon, FolderIcon, FolderOpenIcon } from "lucide-react"
import { ColumnVisibility } from "@/registry/components/column-visibility/column-visibility"
import { PathInput } from "@/registry/components/path-input/path-input"
import { TreeView, type TreeNode } from "@/registry/components/tree-view/tree-view"
import { AppToolbar } from "@/registry/components/app-toolbar/app-toolbar"
import { KeyValueEditor, type KeyValueEntry } from "@/registry/components/key-value-editor/key-value-editor"
import { AudioPlayer } from "@/registry/components/audio-player/audio-player"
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

export function ToolbarDemo({ disabled, size, end }: { disabled?: boolean; size?: "sm" | "default" | "lg"; end?: boolean }) {
  // Nothing to save until the formatting changes, so Save disables itself once used.
  const [saved, setSaved] = useState(false)
  const [bold, setBold] = useState(false)
  const [italic, setItalic] = useState(false)
  return (
    <TooltipProvider>
      <div className="w-[40rem] max-w-full overflow-hidden rounded-lg border">
        <AppToolbar
          ariaLabel="Editor tools"
          size={size}
          end={end ? <Input aria-label="Find in document" placeholder="Find" className="h-7 w-40" /> : undefined}
          groups={[
            { id: "file", actions: [{ id: "save", label: "Save", icon: <SaveIcon />, shortcut: "Ctrl+S", showLabel: true, onSelect: () => setSaved(true), disabled: disabled || saved }] },
            { id: "format", actions: [{ id: "bold", label: "Bold", icon: <BoldIcon />, pressed: bold, onSelect: () => { setBold((b) => !b); setSaved(false) }, disabled }, { id: "italic", label: "Italic", icon: <ItalicIcon />, pressed: italic, onSelect: () => { setItalic((b) => !b); setSaved(false) }, disabled }] },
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

// ---------------------------------------------------------------- layout and sort demos

const FILES = [
  { id: "report", name: "report.csv", size: "1.2 MB", rows: "20,000" },
  { id: "users", name: "users.json", size: "340 KB", rows: "4,100" },
  { id: "logs", name: "server.log", size: "8.4 MB", rows: "92,310" },
  { id: "notes", name: "notes.md", size: "2 KB", rows: "48" },
]
export function MasterDetailDemo({ empty, listWidth, startSelected }: { empty?: boolean; listWidth?: "sm" | "md" | "lg"; startSelected?: boolean }) {
  const [selected, setSelected] = useState<string | null>(startSelected ? "users" : null)
  const file = FILES.find((f) => f.id === selected)
  return (
    <div className="h-full overflow-hidden rounded-lg border bg-card">
      <MasterDetail
        listWidth={listWidth}
        hasSelection={!empty && !!file}
        onBack={() => setSelected(null)}
        backLabel="Back to files"
        emptyDetail="Select a file to see its details."
        list={
          <ul aria-label="Files">
            {FILES.map((f) => (
              <li key={f.id}>
                <button type="button" aria-current={f.id === selected ? "true" : undefined} onClick={() => setSelected(f.id)} className={`flex w-full flex-col items-start gap-0.5 border-b px-3 py-2.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset ${f.id === selected ? "bg-accent" : ""}`}>
                  <span className="text-sm font-medium">{f.name}</span>
                  <span className="text-xs text-muted-foreground">{f.size}</span>
                </button>
              </li>
            ))}
          </ul>
        }
        detail={
          <div className="flex flex-col gap-2 p-4">
            <h3 className="text-base font-semibold">{file?.name}</h3>
            <p className="text-sm text-muted-foreground">{file?.rows} rows · {file?.size}</p>
          </div>
        }
      />
    </div>
  )
}

export function SortDemo({ disabled, size }: { disabled?: boolean; size?: "default" | "sm" }) {
  const [sort, setSort] = useState<SortState>({ key: "updated", direction: "desc" })
  return (
    <SortSelector
      value={sort}
      onValueChange={setSort}
      disabled={disabled}
      size={size}
      options={[{ value: "name", label: "Name" }, { value: "updated", label: "Last updated" }, { value: "size", label: "Size" }]}
      directionLabels={sort.key === "name" ? { asc: "A to Z", desc: "Z to A" } : { asc: "Oldest first", desc: "Newest first" }}
    />
  )
}

export function ComparisonDemo({ third, noDifference, empty }: { third?: boolean; noDifference?: boolean; empty?: boolean }) {
  const columns = [{ id: "a", label: "Run A" }, { id: "b", label: "Run B" }, ...(third ? [{ id: "c", label: "Run C" }] : [])]
  return (
    <div className="w-[34rem] max-w-full">
      <MetricComparison
        columns={empty ? [columns[0]] : columns}
        showDifference={!noDifference}
        rows={[
          { id: "acc", label: "Accuracy", better: "higher", format: (v) => `${(v * 100).toFixed(1)}%`, values: { a: 0.912, b: 0.934, c: 0.9 } },
          { id: "loss", label: "Loss", better: "lower", values: { a: 0.31, b: 0.28, c: 0.35 } },
          { id: "dur", label: "Duration (min)", better: "lower", values: { a: 42, b: 42, c: null } },
          { id: "params", label: "Parameters", better: "none", format: (v) => `${(v / 1e6).toFixed(1)}M`, values: { a: 12_000_000, b: 24_000_000, c: 12_000_000 } },
        ]}
      />
    </div>
  )
}

/** A 30 second quiet tone built in the browser, so the preview needs no audio file. Catalog-only. */
function makeToneUrl(): string {
  const rate = 8000
  const seconds = 30
  const n = rate * seconds
  const buf = new ArrayBuffer(44 + n * 2)
  const v = new DataView(buf)
  const text = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  text(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); text(8, "WAVE"); text(12, "fmt ")
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, n * 2, true)
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * 220 * i) / rate) * 3000), true)
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }))
}

export function AudioDemo({ empty, unavailable, suspended, broken }: { empty?: boolean; unavailable?: boolean; suspended?: boolean; broken?: boolean }) {
  const [tone] = useState(makeToneUrl)
  return (
    <div className="w-[28rem] max-w-full">
      <AudioPlayer
        src={empty ? null : broken ? "/missing-audio.mp3" : tone}
        duration={30}
        unavailable={unavailable ? "No preview for this format" : undefined}
        suspended={suspended ? "Playback stopped while saving" : undefined}
      />
    </div>
  )
}
