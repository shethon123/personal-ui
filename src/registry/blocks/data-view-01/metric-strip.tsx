import { Skeleton } from "@/components/ui/skeleton"

export type MetricStripItem = {
  id: string
  label: string
  /** Pre-formatted display value. */
  value: string
  hint?: string
}

export type MetricStripProps = {
  items: MetricStripItem[]
  loading?: boolean
  /** Placeholder count while loading. */
  skeletonCount?: number
}

/** Compact row of summary numbers, for the top of a data view. */
export function MetricStrip({ items, loading = false, skeletonCount = 4 }: MetricStripProps) {
  return (
    <dl
      aria-busy={loading}
      className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-lg border bg-card sm:grid-cols-4 sm:divide-y-0 [&>div]:px-4 [&>div]:py-3"
    >
      {loading
        ? Array.from({ length: skeletonCount }, (_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-6 w-20" />
            </div>
          ))
        : items.map((item) => (
            <div key={item.id} className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{item.value}</dd>
              {item.hint && <dd className="text-xs text-muted-foreground">{item.hint}</dd>}
            </div>
          ))}
    </dl>
  )
}
