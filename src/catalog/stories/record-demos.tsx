import { useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ConfirmDialog } from "@/registry/components/confirm-dialog/confirm-dialog"
import { CreateCombobox, type CreateComboboxOption } from "@/registry/components/create-combobox/create-combobox"
import { DataTable } from "@/registry/components/data-table/data-table"
import { CopyButton, type CopyButtonProps } from "@/registry/components/copy-button/copy-button"
import { DateField } from "@/registry/components/date-field/date-field"
import { DateRangeField } from "@/registry/components/date-range-field/date-range-field"
import { inDateRange } from "@/registry/components/date-range-field/date-range-field-rules"
import { EditableTable, type EditableTableColumn } from "@/registry/components/editable-table/editable-table"
import { LongText } from "@/registry/components/long-text/long-text"
import { SortableHeader, type SortDirection } from "@/registry/components/sortable-header/sortable-header"
import { StatusIndicator } from "@/registry/components/status-indicator/status-indicator"

/** Stateful wrappers so the catalog can preview these components. Catalog-only: never part of an item. */

const FILES = Array.from({ length: 24 }, (_, i) => ({ id: i + 1, name: `report-${String(i + 1).padStart(2, "0")}.csv`, size: ((i * 37) % 90) + 4, owner: ["Ada", "Grace", "Linus"][i % 3], changed: `2026-0${(i % 9) + 1}-14`, done: false }))
type SortKey = "name" | "size" | "changed"

/** A table that uses the parts together: sorting, columns that make room, a wide row menu, and edits that keep the page. */
export function ResponsiveTableDemo({ pageSize }: { pageSize: number }) {
  const [files, setFiles] = useState(FILES)
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({ key: "name", direction: "ascending" })
  const directionOf = (key: SortKey): SortDirection | "none" => (sort.key === key ? sort.direction : "none")
  const header = (key: SortKey, label: string, first?: SortDirection) => ({
    id: key,
    label,
    ariaSort: directionOf(key),
    header: <SortableHeader label={label} direction={directionOf(key)} firstDirection={first} onSort={(direction) => setSort({ key, direction })} />,
  })
  const order = sort.direction === "ascending" ? 1 : -1
  const data = [...files].sort((a, b) => order * (sort.key === "size" ? a.size - b.size : a[sort.key].localeCompare(b[sort.key])))
  return (
    <DataTable
      data={data}
      resultKey={JSON.stringify(sort)}
      initialPageSize={pageSize}
      columns={[
        { ...header("name", "Name"), hideable: false, cell: (f) => f.name },
        { ...header("size", "Size", "descending"), priority: 1, cell: (f) => <span className="tabular-nums">{f.size} KB</span> },
        { ...header("changed", "Changed", "descending"), priority: 2, cell: (f) => f.changed },
        { id: "owner", label: "Owner", header: "Owner", priority: 3, cell: (f) => f.owner },
        { id: "status", label: "Status", header: "Status", cell: (f) => <StatusIndicator size="sm" tone={f.done ? "success" : "neutral"} label={f.done ? "Reviewed" : "Open"} /> },
      ]}
      rowMenuLabel={(f) => `Actions for ${f.name}`}
      rowActions={(f) => [
        { label: f.done ? "Mark as not reviewed" : "Mark as reviewed", onSelect: () => setFiles((all) => all.map((x) => (x.id === f.id ? { ...x, done: !x.done } : x))) },
        { label: "Open in the default application" },
      ]}
    />
  )
}

const PEOPLE = ["Ada", "Grace", "Linus"].map((name, i) => ({ id: i + 1, name }))

/** A host that filters the rows itself and acts on the reported selection. */
export function HostFilterDemo({ sync }: { sync: boolean }) {
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<typeof PEOPLE>([])
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex items-center gap-2 px-6">
        <Input aria-label="Filter names" className="w-48" value={query} onChange={(e) => setQuery(e.target.value)} />
        <Button variant="outline" size="sm" onClick={() => setLoading((l) => !l)}>{loading ? "Finish loading" : "Reload"}</Button>
        <output aria-label="Host selection">{selected.map((p) => p.name).join(", ") || "none"}</output>
      </div>
      <DataTable
        selectable
        syncSelection={sync}
        loading={loading}
        data={loading ? [] : PEOPLE.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))}
        columns={[{ id: "name", header: "Name", cell: (p) => p.name }]}
        onSelectionChange={setSelected}
      />
    </div>
  )
}

export function SortableDemo({ label, disabled, sorted }: { label: string; disabled?: boolean; sorted?: boolean }) {
  const [direction, setDirection] = useState<SortDirection | "none">(sorted ? "descending" : "none")
  return (
    <Table className="w-56">
      <TableHeader>
        <TableRow>
          <TableHead aria-sort={direction}>
            <SortableHeader label={label} direction={direction} onSort={setDirection} disabled={disabled} />
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {(direction === "descending" ? [3, 2, 1] : [1, 2, 3]).map((n) => (
          <TableRow key={n}>
            <TableCell>Item {n}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function LongTextDemo({ text, lines }: { text: string; lines: 1 | 2 | 3 | 4 }) {
  return (
    <div className="flex w-64 max-w-full flex-col gap-4 text-sm">
      <LongText text={text} lines={lines} />
      <LongText text={text} lines={lines} render={<Button variant="link" className="h-auto justify-start p-0" />} />
      <LongText text="Short text needs no tooltip" lines={lines} />
    </div>
  )
}

/** A year still being typed in the Properties panel is no limit yet. */
const fullYear = (year?: number) => (year && year >= 1000 && year <= 9999 ? year : undefined)
export function DateDemo({ disabled, required, minYear, maxYear, initial, error }: { disabled?: boolean; required?: boolean; minYear?: number; maxYear?: number; initial: string; error?: string }) {
  const [date, setDate] = useState(initial)
  const [first, last] = [fullYear(minYear), fullYear(maxYear)]
  return <DateField ariaLabel="Due date" value={date} onValueChange={setDate} disabled={disabled} required={required} error={error} min={first ? `${first}-01-01` : undefined} max={last ? `${last}-12-31` : undefined} />
}

/** The text can be edited, to see that "Copied" goes away with it. */
export function CopyDemo({ refuse, ...props }: Omit<CopyButtonProps, "value"> & { refuse?: boolean }) {
  const [text, setText] = useState("0045-XY-118")
  return (
    <div className="flex items-center gap-2">
      <Input aria-label="Order number" className="w-40 font-mono" value={text} onChange={(e) => setText(e.target.value)} />
      <CopyButton value={text} {...props} writeText={refuse ? () => Promise.reject(new Error("refused")) : undefined} />
    </div>
  )
}

const VISITS = ["2026-03-02", "2026-03-04", "2026-03-04T18:30", "2026-04-11", "2026-05-20"]
export function DateRangeDemo({ disabled, invalid, list }: { disabled?: boolean; invalid?: boolean; list?: boolean }) {
  const [range, setRange] = useState({ from: "2026-03-03", to: invalid ? "2026-02-01" : "" })
  return (
    <div className="flex flex-col gap-3 text-sm">
      <DateRangeField ariaLabel="Visited" value={range} onValueChange={setRange} disabled={disabled} />
      {list && (
        <p role="status" className="text-muted-foreground">
          {VISITS.filter((day) => inDateRange(day, range)).length} of {VISITS.length} visits
        </p>
      )}
    </div>
  )
}

const PROJECTS: CreateComboboxOption[] = [
  { id: "1", label: "Website", description: "Design and content" },
  { id: "2", label: "Mobile app", keywords: ["phone"] },
  { id: "3", label: "Research" },
]
export function ComboboxDemo({ disabled, invalid, loading, empty, creatable = true }: { disabled?: boolean; invalid?: boolean; loading?: boolean; empty?: boolean; creatable?: boolean }) {
  const [options, setOptions] = useState(empty ? [] : PROJECTS)
  const [value, setValue] = useState<string | null>(null)
  const create = async (label: string) => {
    if (label.length < 2) throw new Error("Use at least two characters.")
    const id = crypto.randomUUID()
    setOptions((all) => [...all, { id, label }])
    setValue(id)
  }
  return <CreateCombobox ariaLabel="Project" options={options} value={value} onSelect={(o) => setValue(o.id)} onCreate={creatable ? create : undefined} disabled={disabled} invalid={invalid} loading={loading} />
}

type Entry = { id: string; date: string; task: string; hours: string; project: string; notes: string }
const ENTRY_COLUMNS: EditableTableColumn<Entry>[] = [
  { id: "date", label: "Date", width: "w-48", render: ({ value, onValueChange, ariaLabel, disabled }) => <DateField className="w-full" value={value} onValueChange={onValueChange} ariaLabel={ariaLabel} disabled={disabled} /> },
  { id: "task", label: "Task", width: "min-w-48", wide: true, placeholder: "What was done" },
  { id: "hours", label: "Hours", width: "w-28", align: "right", inputMode: "decimal" },
  { id: "project", label: "Project", width: "min-w-28" },
  { id: "notes", label: "Notes", width: "min-w-28" },
]
export function EditableDemo({ columnCount = 3, disabled, empty, invalid }: { columnCount?: number; disabled?: boolean; empty?: boolean; invalid?: boolean }) {
  const [rows, setRows] = useState<Entry[]>(
    empty
      ? []
      : [
          { id: "1", date: "2026-03-02", task: "Review", hours: "1.5", project: "Website", notes: "" },
          { id: "2", date: "2026-03-03", task: "Interviews", hours: invalid ? "two" : "2", project: "Research", notes: "" },
        ]
  )
  return (
    <div className="w-[44rem] max-w-full">
      <EditableTable
        ariaLabel="Time entries"
        rowName="entry"
        rows={rows}
        columns={ENTRY_COLUMNS.slice(0, Math.max(1, columnCount))}
        onRowsChange={setRows}
        createRow={() => ({ id: crypto.randomUUID(), date: "", task: "", hours: "", project: "", notes: "" })}
        getError={(row, column) => (column === "hours" && row.hours && Number.isNaN(Number(row.hours)) ? "Enter a number." : undefined)}
        footer={columnCount >= 3 && <div className="text-right tabular-nums">Total: {rows.reduce((sum, r) => sum + (Number(r.hours) || 0), 0)} hours</div>}
        disabled={disabled}
      />
    </div>
  )
}

export function ThreeWayDemo({ openNow }: { openNow: boolean }) {
  const [open, setOpen] = useState(openNow)
  const [answer, setAnswer] = useState("nothing yet")
  const closed = answer !== "nothing yet"
  const reopen = useRef<HTMLButtonElement>(null)
  return (
    <div className="flex flex-col items-start gap-2 text-sm">
      {closed ? (
        <Button key="reopen" ref={reopen} variant="outline" onClick={() => setAnswer("nothing yet")}>
          Reopen document
        </Button>
      ) : (
        <Button key="close" onClick={() => setOpen(true)}>
          Close document
        </Button>
      )}
      <span role="status">Answer: {answer}</span>
      <ConfirmDialog open={open} onOpenChange={setOpen} returnFocus={() => reopen.current} title="Save changes to notes.txt?" description="Your changes are lost if you don't save them." confirmLabel="Save" onConfirm={() => setAnswer("save")} alternative={{ label: "Don't save", destructive: true, onSelect: () => setAnswer("don't save") }} />
    </div>
  )
}
