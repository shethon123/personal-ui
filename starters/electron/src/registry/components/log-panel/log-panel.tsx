import * as React from "react"
import { ScrollTextIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import type { LogEntry, LogLevel } from "@/registry/components/desktop-adapter/desktop-adapter-types"

export type LogPanelProps = {
  entries: LogEntry[]
  /** Shows a clear button when provided. */
  onClear?: () => void
  className?: string
}

const RANK: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 }
const LEVEL_STYLE: Record<LogLevel, string> = {
  debug: "text-muted-foreground",
  info: "text-info",
  warn: "text-warning-foreground dark:text-warning",
  error: "text-destructive",
}
type Filter = "all" | "warn" | "error"

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour12: false })

/** Scrolling, filterable log. New entries keep the view pinned to the bottom unless the user scrolled up. */
export function LogPanel({ entries, onClear, className }: LogPanelProps) {
  const [filter, setFilter] = React.useState<Filter>("all")
  const listRef = React.useRef<HTMLDivElement>(null)
  const pinned = React.useRef(true)
  const shown = entries.filter((e) => filter === "all" || RANK[e.level] >= RANK[filter])

  React.useEffect(() => {
    const el = listRef.current
    if (el && pinned.current) el.scrollTop = el.scrollHeight
  }, [shown.length])

  return (
    <section aria-label="Log" className={cn("flex h-full min-h-0 flex-col bg-card", className)}>
      <header className="flex h-9 shrink-0 items-center gap-2 border-b px-3">
        <h2 className="text-sm font-medium">Log</h2>
        <span className="text-xs text-muted-foreground tabular-nums">{shown.length}</span>
        <div className="ml-auto flex items-center gap-2">
          <ToggleGroup multiple={false} value={[filter]} onValueChange={(v) => setFilter((v[0] as Filter | undefined) ?? "all")} variant="outline" size="sm" aria-label="Log level">
            <ToggleGroupItem value="all">All</ToggleGroupItem>
            <ToggleGroupItem value="warn">Warnings</ToggleGroupItem>
            <ToggleGroupItem value="error">Errors</ToggleGroupItem>
          </ToggleGroup>
          {onClear && (
            <Button variant="ghost" size="sm" onClick={onClear}>
              <Trash2Icon /> Clear
            </Button>
          )}
        </div>
      </header>
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }}
        className="min-h-0 flex-1 overflow-auto font-mono text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
      >
        {shown.length === 0 ? (
          <EmptyState title="No log entries" description={filter === "all" ? "Events from the app will appear here." : "Nothing at this level yet."} icon={<ScrollTextIcon />} />
        ) : (
          <ul>
            {shown.map((e) => (
              <li key={e.id} className="flex gap-3 px-3 py-1 hover:bg-muted/50">
                <span className="shrink-0 text-muted-foreground tabular-nums">{time(e.time)}</span>
                <span className={cn("w-12 shrink-0 uppercase", LEVEL_STYLE[e.level])}>{e.level}</span>
                <span className="w-14 shrink-0 text-muted-foreground">{e.source}</span>
                <span className="min-w-0 break-words whitespace-pre-wrap">{e.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
