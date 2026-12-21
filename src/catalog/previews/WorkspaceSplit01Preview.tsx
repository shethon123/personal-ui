import { useMemo, useState } from "react"
import type { Layout } from "react-resizable-panels"
import { BarChart3Icon, DatabaseIcon, FileTextIcon, SearchIcon, ShareIcon, SquareArrowOutUpRightIcon, type LucideIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { WorkspacePane, WorkspaceSplit } from "@/registry/layouts/workspace-split-01"
import { records, type RecordItem, type RecordKind, type RecordStatus } from "@/catalog/mock/workspace-split-01"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"

// The layout never touches storage itself. The host injects persistence like this.
const STORAGE_KEY = "preview:workspace-split-01:layout:v2"
function loadLayout(): Layout | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Layout) : undefined
  } catch {
    return undefined
  }
}

const KIND: Record<RecordKind, { icon: LucideIcon; tint: string }> = {
  Document: { icon: FileTextIcon, tint: "bg-chart-1/10 text-chart-1" },
  Dataset: { icon: DatabaseIcon, tint: "bg-chart-2/15 text-chart-2" },
  Report: { icon: BarChart3Icon, tint: "bg-chart-3/10 text-chart-3" },
}
const STATUS_DOT: Record<RecordStatus, string> = {
  Active: "bg-success",
  Draft: "bg-warning",
  Archived: "bg-muted-foreground/50",
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

function KindTile({ kind, className }: { kind: RecordKind; className?: string }) {
  const { icon: Icon, tint } = KIND[kind]
  return (
    <span className={cn("flex shrink-0 items-center justify-center rounded-lg", tint, className)}>
      <Icon className="size-1/2" aria-hidden />
    </span>
  )
}

function StatusLabel({ status }: { status: RecordStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <span className={cn("size-1.5 rounded-full", STATUS_DOT[status])} aria-hidden />
      {status}
    </span>
  )
}

function Inspector({ item }: { item: RecordItem | undefined }) {
  if (!item) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Select a record to see its details.
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-4">
        <KindTile kind={item.kind} className="size-12" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="truncate text-lg font-semibold">{item.name}</h3>
          <div className="flex items-center gap-3">
            <Badge variant="secondary">{item.kind}</Badge>
            <StatusLabel status={item.status} />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button size="sm" variant="outline">
            <ShareIcon /> Share
          </Button>
          <Button size="sm">
            <SquareArrowOutUpRightIcon /> Open
          </Button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-3">
        {[
          ["Owner", item.owner],
          ["Updated", formatDate(item.updated)],
          ["Size", item.size],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border bg-muted/40 px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="flex flex-col gap-2">
        <h4 className="text-sm font-medium">Notes</h4>
        <p className="text-sm leading-relaxed text-muted-foreground">{item.notes}</p>
      </section>

      <section className="flex flex-col gap-3">
        <h4 className="text-sm font-medium">Activity</h4>
        <ul className="flex flex-col gap-3 border-l pl-4">
          {item.activity.map((a) => (
            <li key={a.id} className="relative text-sm">
              <span className="absolute top-1.5 -left-[1.3125rem] size-2 rounded-full border-2 border-card bg-primary" aria-hidden />
              <span>{a.text}</span>
              <span className="ml-2 text-xs text-muted-foreground">{a.time}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export function WorkspaceSplit01Preview() {
  const [selectedId, setSelectedId] = useState<string | undefined>(records[0].id)
  const [orientation, setOrientation] = useState<"horizontal" | "vertical">("horizontal")
  const [position, setPosition] = useState<"start" | "end">("end")
  const [query, setQuery] = useState("")
  const [kind, setKind] = useState<RecordKind | "All">("All")
  const [defaultLayout] = useState(loadLayout)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return records.filter((r) => (kind === "All" || r.kind === kind) && (!q || `${r.name} ${r.owner}`.toLowerCase().includes(q)))
  }, [query, kind])
  const selected = records.find((r) => r.id === selectedId)

  return (
    <div className="flex h-svh flex-col gap-3 p-3">
      <header className="flex min-h-10 shrink-0 flex-wrap items-center gap-2 px-1">
        <h1 className="text-sm font-medium">workspace-split-01</h1>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => setOrientation((o) => (o === "horizontal" ? "vertical" : "horizontal"))}>
            Orientation: {orientation}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPosition((p) => (p === "end" ? "start" : "end"))}>
            Detail pane: {position}
          </Button>
          <DensityToggle />
          <ThemeToggle />
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border bg-card">
        <WorkspaceSplit
          id="preview"
          orientation={orientation}
          secondaryPosition={position}
          defaultSecondarySize={62}
          minPrimarySize={28}
          defaultLayout={orientation === "horizontal" && position === "end" ? defaultLayout : undefined}
          onLayoutChanged={(layout) => localStorage.setItem(STORAGE_KEY, JSON.stringify(layout))}
          toolbar={<span className="truncate text-sm text-muted-foreground">{records.length} records</span>}
          primary={
            <WorkspacePane title="Records" actions={<Badge variant="secondary">{shown.length}</Badge>} bodyClassName="flex flex-col gap-0 p-0">
              <div className="flex flex-col gap-2 border-b p-3">
                <InputGroup>
                  <InputGroupAddon>
                    <SearchIcon />
                  </InputGroupAddon>
                  <InputGroupInput aria-label="Search records" placeholder="Search records" value={query} onChange={(e) => setQuery(e.target.value)} />
                </InputGroup>
                <ToggleGroup
                  multiple={false}
                  value={[kind]}
                  onValueChange={(v) => setKind((v[0] as RecordKind | "All" | undefined) ?? "All")}
                  variant="outline"
                  size="sm"
                  aria-label="Filter by kind"
                >
                  {(["All", "Document", "Dataset", "Report"] as const).map((k) => (
                    <ToggleGroupItem key={k} value={k}>
                      {k}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <ul className="min-h-0 flex-1 overflow-auto p-2">
                {shown.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted-foreground">No records match.</li>}
                {shown.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-current={r.id === selectedId ? "true" : undefined}
                      onClick={() => setSelectedId(r.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        r.id === selectedId && "bg-accent ring-1 ring-primary/20 hover:bg-accent"
                      )}
                    >
                      <KindTile kind={r.kind} className="size-9" />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={cn("truncate text-sm", r.id === selectedId ? "font-semibold text-accent-foreground" : "font-medium")}>{r.name}</span>
                        <span className="truncate text-xs text-muted-foreground">
                          {r.owner} · {formatDate(r.updated)}
                        </span>
                      </span>
                      <span className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[r.status])} role="img" aria-label={r.status} title={r.status} />
                    </button>
                  </li>
                ))}
              </ul>
            </WorkspacePane>
          }
          secondary={
            <WorkspacePane title="Details">
              <Inspector item={selected} />
            </WorkspacePane>
          }
        />
      </div>
    </div>
  )
}
