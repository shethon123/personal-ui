import * as React from "react"

import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"

export type MetricTone = "primary" | "success" | "warning" | "info"

export type MetricStripItem = {
  id: string
  label: string
  /** Pre-formatted display value. */
  value: string
  hint?: string
  /** Shown in a tinted tile beside the value. */
  icon?: React.ReactNode
  tone?: MetricTone
}

export type MetricStripProps = {
  items: MetricStripItem[]
  loading?: boolean
  /** Placeholder count while loading. */
  skeletonCount?: number
}

const TONE: Record<MetricTone, string> = {
  primary: "bg-primary/10 text-primary",
  success: "bg-success/10 text-success",
  warning: "bg-warning/15 text-warning-foreground dark:text-warning",
  info: "bg-info/10 text-info",
}

/** Compact row of summary numbers, for the top of a data view. Four side by side where there is room, else two by two. */
export function MetricStrip({ items, loading = false, skeletonCount = 4 }: MetricStripProps) {
  const List = loading ? "div" : "dl" // the placeholders are not terms and values
  // The strip's own width decides, not the window's: a sidebar can leave it little. Each cell draws the line above and before
  // it, and the frame hides the outermost ones. Two by two, a last one alone fills its row, or the line would stop halfway.
  return (
    <div className="@container/metrics w-full overflow-hidden rounded-lg border bg-card">
      <List
        aria-busy={loading}
        className="-mt-px -ml-px grid grid-cols-2 @2xl/metrics:grid-cols-4 [&>div]:border-t [&>div]:border-l [&>div]:px-4 [&>div]:py-3 [&>div:last-child:nth-child(odd)]:col-span-2 @2xl/metrics:[&>div:last-child:nth-child(odd)]:col-span-1"
      >
        {loading
          ? Array.from({ length: skeletonCount }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-lg" />
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-5 w-12" />
                </div>
              </div>
            ))
          : items.map((item) => (
              // The term and value sit directly in this group, as a description list needs; the icon is placed beside them.
              <div key={item.id} className="relative flex min-w-0 flex-col justify-center">
                <dt className={cn("text-xs text-muted-foreground", item.icon && "pl-12")}>
                  {item.icon && (
                    <span
                      className={cn(
                        "absolute top-1/2 left-4 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg [&_svg]:size-4",
                        TONE[item.tone ?? "primary"]
                      )}
                      aria-hidden
                    >
                      {item.icon}
                    </span>
                  )}
                  {item.label}
                </dt>
                <dd className={cn("flex flex-wrap items-baseline gap-x-2", item.icon && "pl-12")}>
                  <span className="text-xl leading-tight font-semibold tabular-nums">{item.value}</span>
                  {item.hint && <span className="text-xs text-muted-foreground">{item.hint}</span>}
                </dd>
              </div>
            ))}
      </List>
    </div>
  )
}
