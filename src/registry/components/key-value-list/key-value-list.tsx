import * as React from "react"

import { cn } from "@/lib/utils"

export type KeyValueItem = {
  label: string
  /** Empty, null or undefined shows an em dash. */
  value?: React.ReactNode
  /** Monospace, for ids, paths and hashes. */
  mono?: boolean
}

export type KeyValueListProps = {
  items: KeyValueItem[]
  /** `inline`: label left, value right, in one row. `stacked`: label above value. */
  layout?: "inline" | "stacked"
  /** Hairlines between rows. */
  dividers?: boolean
  /** Show placeholder rows instead of values. */
  loading?: boolean
  /** Shown when `items` is empty. */
  emptyMessage?: string
  className?: string
}

/** Read-only label and value pairs for a record, file or selection (a description list). */
export function KeyValueList({ items, layout = "inline", dividers = true, loading, emptyMessage = "No details.", className }: KeyValueListProps) {
  if (!loading && items.length === 0) return <p className="text-sm text-muted-foreground">{emptyMessage}</p>
  return (
    <dl aria-busy={loading || undefined} className={cn("text-sm", dividers && "divide-y", className)}>
      {(loading ? Array.from({ length: 4 }, (): KeyValueItem => ({ label: "" })) : items).map((item, i) => (
        <div key={loading ? i : item.label} className={cn("py-2", layout === "inline" ? "grid grid-cols-[minmax(6rem,1fr)_2fr] items-baseline gap-3" : "flex flex-col gap-0.5")}>
          {loading ? (
            <>
              <dt><span className="block h-3.5 w-16 animate-pulse rounded bg-muted motion-reduce:animate-none" /></dt>
              <dd><span className="block h-3.5 w-32 animate-pulse rounded bg-muted motion-reduce:animate-none" /></dd>
            </>
          ) : (
            <>
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className={cn("min-w-0 break-words", item.mono && "font-mono text-xs")}>{item.value === undefined || item.value === null || item.value === "" ? <span className="text-muted-foreground">—</span> : item.value}</dd>
            </>
          )}
        </div>
      ))}
    </dl>
  )
}
