import { useState } from "react"
import { CopyIcon, LayoutGridIcon, ListIcon, SaveIcon, TableIcon, Trash2Icon, BoldIcon, ItalicIcon } from "lucide-react"

import { TooltipProvider } from "@/components/ui/tooltip"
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
