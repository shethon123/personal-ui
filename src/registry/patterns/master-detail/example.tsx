import * as React from "react"
import { MicIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { ConfirmDialog } from "@/registry/components/confirm-dialog/confirm-dialog"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { KeyValueList } from "@/registry/components/key-value-list/key-value-list"
import { AppFrame } from "@/registry/layouts/app-frame-01/app-frame"
import { MasterDetail } from "@/registry/layouts/master-detail-01/master-detail"

type Recording = { id: string; title: string; place: string; length: string; notes: string }
const RECORDINGS: Recording[] = ["Dawn chorus", "Harbour bells", "Night train", "Rain on tin", "Market square", "Beehive", "Old lift", "Frozen lake", "Playground", "Wind in reeds", "Kettle", "Church organ", "Ferry engine", "Tawny owl"].map((title, i) => ({
  id: `r${i + 1}`,
  title,
  place: ["Orchard", "Quay", "Station", "Shed"][i % 4],
  length: `${2 + (i % 5)} min`,
  notes: "Recorded with two microphones, close together. The first seconds have some handling noise.",
}))

/** A list beside the chosen item. There is no navigation here; `AppFrame` can add it without changing the rest. */
export function Example({ items = RECORDINGS }: { items?: Recording[] }) {
  const [recordings, setRecordings] = React.useState(items)
  const [filter, setFilter] = React.useState("")
  const [openId, setOpenId] = React.useState<string | null>(null)
  const [asking, setAsking] = React.useState(false)
  /** Where the focus goes once the open recording is deleted. */
  const next = React.useRef<string | null>(null)
  const shown = recordings.filter((r) => r.title.toLowerCase().includes(filter.trim().toLowerCase()))
  const open = recordings.find((r) => r.id === openId)

  const ask = () => {
    next.current = null
    setAsking(true)
  }
  const remove = () => {
    const at = shown.findIndex((r) => r.id === openId)
    next.current = (shown[at + 1] ?? shown[at - 1])?.id ?? "filter"
    setRecordings(recordings.filter((r) => r.id !== openId))
    setOpenId(null)
  }

  return (
    <div className="h-svh">
      <AppFrame navigation="none" brand={{ name: "Field notes", icon: <MicIcon className="size-5" /> }} nav={[]} activeId="" onNavigate={() => {}} title="Recordings" contentWidth="full" pageScroll={false}>
        <MasterDetail
          className="bg-card"
          hasSelection={open !== undefined}
          onBack={() => setOpenId(null)}
          backLabel="Back to recordings"
          emptyDetail="Choose a recording to see its notes."
          list={
            <div className="flex h-full flex-col">
              <div className="border-b p-2">
                <Input id="filter" type="search" aria-label="Filter recordings" placeholder="Filter" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </div>
              {shown.length > 0 ? (
                <ul aria-label="Recordings" className="min-h-0 flex-1 overflow-auto">
                  {shown.map((r) => (
                    <li key={r.id}>
                      <button
                        id={r.id}
                        type="button"
                        aria-current={r.id === openId ? "true" : undefined}
                        onClick={() => setOpenId(r.id)}
                        className={cn("flex w-full flex-col gap-0.5 border-b px-3 py-2.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset", r.id === openId && "bg-accent")}
                      >
                        <span className="font-medium">{r.title}</span>
                        <span className="text-xs text-muted-foreground">{r.place}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : recordings.length > 0 ? (
                <EmptyState title="No matches" description={`No recording is called "${filter.trim()}".`}>
                  <Button size="sm" variant="outline" onClick={() => { setFilter(""); document.getElementById("filter")?.focus() }}>
                    Clear filter
                  </Button>
                </EmptyState>
              ) : (
                <EmptyState title="No recordings yet" description="They appear here when you make one." icon={<MicIcon />} />
              )}
            </div>
          }
          detail={
            open && (
              // The key starts every recording at its top.
              <article key={open.id} aria-labelledby="open-title" className="h-full overflow-auto p-4">
                <div className="flex max-w-2xl flex-col gap-4">
                  <div className="flex items-start gap-3">
                    <h2 id="open-title" className="min-w-0 flex-1 text-base font-semibold">{open.title}</h2>
                    <Button size="sm" variant="outline" onClick={ask}>
                      <Trash2Icon /> Delete
                    </Button>
                  </div>
                  <KeyValueList items={[{ label: "Place", value: open.place }, { label: "Length", value: open.length }]} />
                  <p className="text-sm leading-relaxed">{open.notes}</p>
                </div>
              </article>
            )
          }
        />
      </AppFrame>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Delete "${open?.title ?? ""}"?`}
        description="This cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={remove}
        returnFocus={() => (next.current ? document.getElementById(next.current) : null)}
      />
    </div>
  )
}
