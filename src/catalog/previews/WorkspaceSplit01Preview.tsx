import { useState } from "react"
import type { Layout } from "react-resizable-panels"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { WorkspacePane, WorkspaceSplit } from "@/registry/layouts/workspace-split-01"
import { records, type RecordItem } from "@/catalog/mock/workspace-split-01"
import { ThemeToggle } from "@/catalog/ThemeToggle"

// The layout never touches storage itself. The host injects persistence like this.
const STORAGE_KEY = "preview:workspace-split-01:layout"
function loadLayout(): Layout | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Layout) : undefined
  } catch {
    return undefined
  }
}

function Inspector({ item }: { item: RecordItem | undefined }) {
  if (!item) {
    return <p className="text-sm text-muted-foreground">Select a record to see its details.</p>
  }
  return (
    <dl className="grid gap-3 text-sm">
      <div>
        <dt className="text-muted-foreground">Name</dt>
        <dd className="font-medium">{item.name}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Kind</dt>
        <dd><Badge variant="outline">{item.kind}</Badge></dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Owner</dt>
        <dd>{item.owner}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Updated</dt>
        <dd>{item.updated}</dd>
      </div>
      <div>
        <dt className="text-muted-foreground">Notes</dt>
        <dd>{item.notes}</dd>
      </div>
    </dl>
  )
}

export function WorkspaceSplit01Preview() {
  const [selectedId, setSelectedId] = useState<string | undefined>(records[0].id)
  const [orientation, setOrientation] = useState<"horizontal" | "vertical">("horizontal")
  const [position, setPosition] = useState<"start" | "end">("end")
  const [defaultLayout] = useState(loadLayout)
  const selected = records.find((r) => r.id === selectedId)

  return (
    <div className="flex h-svh flex-col">
      <header className="flex min-h-12 shrink-0 flex-wrap items-center gap-2 border-b px-4 py-1">
        <h1 className="text-sm font-medium">workspace-split-01</h1>
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={() => setOrientation((o) => (o === "horizontal" ? "vertical" : "horizontal"))}>
            Orientation: {orientation}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPosition((p) => (p === "end" ? "start" : "end"))}>
            Detail pane: {position}
          </Button>
          <ThemeToggle />
        </div>
      </header>
      <div className="min-h-0 flex-1">
        <WorkspaceSplit
          id="preview"
          orientation={orientation}
          secondaryPosition={position}
          defaultLayout={orientation === "horizontal" && position === "end" ? defaultLayout : undefined}
          onLayoutChanged={(layout) => localStorage.setItem(STORAGE_KEY, JSON.stringify(layout))}
          toolbar={<span className="truncate text-sm text-muted-foreground">{records.length} records</span>}
          primary={
            <WorkspacePane title="Records" bodyClassName="p-1">
              <ul className="flex flex-col">
                {records.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      aria-current={r.id === selectedId ? "true" : undefined}
                      onClick={() => setSelectedId(r.id)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        r.id === selectedId && "bg-muted font-medium"
                      )}
                    >
                      <span>{r.name}</span>
                      <span className="text-xs text-muted-foreground">{r.kind}</span>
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
