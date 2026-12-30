import { useState, type ReactNode } from "react"

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Button } from "@/components/ui/button"
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarProvider } from "@/components/ui/sidebar"
import { CommandPalette } from "@/registry/components/command-palette/command-palette"
import { ConfirmDialog } from "@/registry/components/confirm-dialog/confirm-dialog"
import { useDesktop } from "@/registry/components/desktop-adapter/use-desktop"
import { FileUpload, type UploadItem } from "@/registry/components/file-upload/file-upload"
import { DateRangeField } from "@/registry/components/date-range-field/date-range-field"
import type { DateRange } from "@/registry/components/date-range-field/date-range-field-rules"
import { ALL, FilterBar } from "@/registry/components/filter-bar/filter-bar"
import { ParameterPanel, type Parameter, type ParameterValue } from "@/registry/components/parameter-panel/parameter-panel"

const PARAMETERS: Parameter[] = [
  { id: "temperature", type: "number", label: "Temperature", min: 0, max: 2, step: 0.1, description: "Higher is more varied." },
  { id: "mode", type: "select", label: "Mode", options: [{ value: "fast", label: "Fast" }, { value: "precise", label: "Precise" }] },
  { id: "stream", type: "boolean", label: "Stream output" },
  { id: "name", type: "text", label: "Run name", placeholder: "My run" },
]

/** Sidebar parts need a provider and a sidebar around them; this gives each a fixed-height stage. */
export function SidebarStage({ children, footer, header }: { children?: ReactNode; footer?: ReactNode; header?: ReactNode }) {
  return (
    <SidebarProvider className="h-full min-h-0">
      <Sidebar collapsible="none" className="h-full border-r">
        {header && <SidebarHeader>{header}</SidebarHeader>}
        {children && <SidebarContent>{children}</SidebarContent>}
        {footer && <SidebarFooter>{footer}</SidebarFooter>}
      </Sidebar>
    </SidebarProvider>
  )
}

export function Runtime() {
  const d = useDesktop()
  return <p className="text-sm">Host runtime: <strong>{d.runtime}</strong>. Components call <code className="font-mono text-xs">useDesktop()</code>; the host provides the adapter.</p>
}

export function UploadDemo({ disabled, error }: { disabled?: boolean; error?: boolean }) {
  const [items, setItems] = useState<UploadItem[]>(error ? [{ id: "a", name: "notes.csv", size: 2048, status: "error", error: "Upload failed" }] : [])
  return (
    <FileUpload
      items={items}
      disabled={disabled}
      accept=".csv"
      maxSizeBytes={5_000_000}
      onAddFiles={(files) => setItems((cur) => [...cur, ...files.map((f) => ({ id: `${f.name}${cur.length}`, name: f.name, size: f.size, status: "done" as const }))])}
      onRemove={(id) => setItems((cur) => cur.filter((i) => i.id !== id))}
    />
  )
}

export function ParametersDemo({ disabled, invalid }: { disabled?: boolean; invalid?: boolean }) {
  const [values, setValues] = useState<Record<string, ParameterValue>>({ temperature: 0.7, mode: "fast", stream: true, name: "" })
  return (
    <ParameterPanel
      parameters={PARAMETERS.map((p) => ({ ...p, disabled }))}
      values={values}
      errors={invalid ? { name: "A run name is required" } : undefined}
      onChange={(id, v) => setValues((cur) => ({ ...cur, [id]: v }))}
      onReset={() => setValues({ temperature: 0.7, mode: "fast", stream: true, name: "" })}
    />
  )
}

export function PaletteDemo({ open }: { open: boolean }) {
  const [isOpen, setOpen] = useState(open)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Open palette
      </Button>
      <CommandPalette open={isOpen} onOpenChange={setOpen} hotkey={null} commands={[{ id: "new", label: "New file", group: "File", shortcut: "Ctrl N", onSelect: () => setOpen(false) }, { id: "theme", label: "Toggle theme", group: "View", onSelect: () => setOpen(false) }]} />
    </>
  )
}

export function ConfirmDemo({ openNow, destructive }: { openNow: boolean; destructive: boolean }) {
  const [open, setOpen] = useState(openNow)
  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}>Delete all</Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Delete all items?" description="This cannot be undone." confirmLabel="Delete" destructive={destructive} onConfirm={() => setOpen(false)} />
    </>
  )
}

const NO_DATES: DateRange = { from: "", to: "" }

export function FilterDemo({ placeholder, dates, chips }: { placeholder: string; dates?: boolean; chips?: boolean }) {
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(ALL)
  const [range, setRange] = useState(NO_DATES)
  const [kind, setKind] = useState(ALL)
  return (
    <FilterBar
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={placeholder}
      facets={[{ id: "status", label: "Status", allLabel: "All statuses", options: [{ value: "active", label: "Active", count: 12 }, { value: "paused", label: "Paused", count: 3 }] }, ...(chips ? [{ id: "kind", label: "Kind", allLabel: "All kinds", display: "chips" as const, options: [{ value: "invoice", label: "Invoices", count: 8 }, { value: "contract", label: "Contracts", count: 4 }, { value: "letter", label: "Correspondence waiting for a countersignature", count: 3 }] }] : [])]}
      facetValues={{ status, kind }}
      onFacetChange={(id, v) => (id === "kind" ? setKind(v) : setStatus(v))}
      onClear={() => {
        setSearch("")
        setStatus(ALL)
        setKind(ALL)
        setRange(NO_DATES)
      }}
      otherFiltersActive={range.from !== "" || range.to !== ""}
      shownCount={12}
      totalCount={15}
    >
      {dates && <DateRangeField value={range} onValueChange={setRange} />}
    </FilterBar>
  )
}

export function CommandDemo({ placeholder, initial, empty }: { placeholder: string; initial: string; empty: boolean }) {
  const [query, setQuery] = useState(initial)
  return (
    <Command className="rounded-lg border">
      <CommandInput placeholder={placeholder} value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>No results.</CommandEmpty>
        {!empty && (
          <CommandGroup heading="Suggestions">
            <CommandItem>Open file</CommandItem>
            <CommandItem>Toggle theme</CommandItem>
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  )
}
