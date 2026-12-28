import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export type RangeBarsRow = {
  id: string
  label: string
  /** Null shows a dash and no bar. */
  low: number | null
  high: number | null
  /** Between the label and the bar, for example an icon or a short text. */
  detail?: ReactNode
  /** The same detail in words, for assistive tech. */
  detailText?: string
}

export type RangeBarsProps = {
  rows: RangeBarsRow[]
  ariaLabel: string
  /** Ends of the scale. Default: the lowest and highest value of all rows. */
  domain?: [number, number]
  /** Default: locale number. */
  format?: (value: number) => string
  /** With `onSelect` each row is a button and the selected one is pressed. Without it the list is only read. */
  selectedId?: string | null
  onSelect?: (id: string) => void
  loading?: boolean
  emptyMessage?: string
  className?: string
}

// Narrow: label and detail on one line, the numbers and the bar below. From 32rem of its own width: one line per row.
// The rows are subgrids, so every column is as wide as its widest cell, whatever the data.
const LIST = "grid w-full grid-cols-[auto_minmax(3rem,1fr)_auto] gap-x-2 gap-y-0.5 text-sm @lg:gap-x-4"
const COLUMNS = "@lg:grid-cols-[fit-content(40%)_auto_minmax(4rem,1fr)_auto]"
const COLUMNS_WITH_DETAIL = "@lg:grid-cols-[fit-content(30%)_fit-content(25%)_auto_minmax(4rem,1fr)_auto]"
const SUBGRID = "col-span-full grid grid-cols-subgrid"
const ROW = cn(SUBGRID, "relative h-auto min-h-8 items-center gap-x-2 gap-y-1 @lg:gap-x-4 rounded-lg border border-transparent px-2 py-1 text-left font-normal whitespace-normal tabular-nums")
const HEAD = "col-span-full flex min-w-0 items-baseline justify-between gap-2 @lg:contents"
/** The shortest bar, so that equal low and high can still be seen. */
const SHORTEST = "calc(var(--spacing) * 2)"

const finite = (value: number | null | undefined) => (typeof value === "number" && Number.isFinite(value) ? value : null)

/** The two ends of the scale, lowest first. */
function scaleOf(rows: RangeBarsRow[], domain?: [number, number]): [number, number] {
  const given = domain?.every((end) => Number.isFinite(end))
  const values = given ? domain! : rows.flatMap((row) => [row.low, row.high]).filter((value) => finite(value) !== null) as number[]
  // Not Math.min(...values): a long list would overflow the call stack.
  return values.reduce<[number, number]>(([min, max], value) => [Math.min(min, value), Math.max(max, value)], [Infinity, -Infinity])
}

/** Where a value sits on the scale in percent, held inside it. On a scale without width an equal value is in the middle. */
function position(value: number, [min, max]: [number, number]) {
  if (max > min) return Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))
  return value < min ? 0 : value > min ? 100 : 50
}

function Bar({ low, high, scale }: { low: number | null; high: number | null; scale: [number, number] }) {
  let fill: ReactNode = null
  if (low !== null && high !== null) {
    const [from, to] = [position(Math.min(low, high), scale), position(Math.max(low, high), scale)]
    fill = <span data-slot="range-bar" className="absolute inset-y-0 rounded-full bg-chart-1" style={{ left: `min(${from}%, 100% - ${SHORTEST})`, width: `max(${to - from}%, ${SHORTEST})` }} />
  }
  return (
    <span aria-hidden data-slot="range-track" className="relative block h-1.5 w-full rounded-full bg-muted-foreground/20">
      {fill}
    </span>
  )
}

export function RangeBars({ rows, ariaLabel, domain, format = (value) => value.toLocaleString(), selectedId, onSelect, loading, emptyMessage = "Nothing to compare yet.", className }: RangeBarsProps) {
  const hasDetail = rows.some((row) => row.detail != null && typeof row.detail !== "boolean")
  const list = cn(LIST, hasDetail ? COLUMNS_WITH_DETAIL : COLUMNS)

  if (loading)
    return (
      <div className={cn("@container w-full", className)}>
        <ul role="list" aria-label={ariaLabel} aria-busy className={list}>
          {Array.from({ length: rows.length || 3 }, (_, index) => (
            <li key={index} className={SUBGRID}>
              <span className={ROW}>
                <span className={HEAD}>
                  <Skeleton className="h-4 w-24 motion-reduce:animate-none" />
                  {hasDetail && <Skeleton className="h-4 w-12 motion-reduce:animate-none" />}
                </span>
                <Skeleton className="h-4 w-8 motion-reduce:animate-none" />
                <Skeleton className="h-1.5 w-full rounded-full motion-reduce:animate-none" />
                <Skeleton className="h-4 w-8 motion-reduce:animate-none" />
              </span>
            </li>
          ))}
        </ul>
      </div>
    )

  if (rows.length === 0) return <p className={cn("px-2 py-4 text-center text-sm text-muted-foreground", className)}>{emptyMessage}</p>

  const scale = scaleOf(rows, domain)
  return (
    <div className={cn("@container w-full", className)}>
      <ul role="list" aria-label={ariaLabel} className={list}>
        {rows.map((row) => {
          const low = finite(row.low)
          const high = finite(row.high)
          const shown = (value: number | null) => (value === null ? "–" : format(value))
          const spoken = (value: number | null) => (value === null ? "no value" : format(value))
          const range = low === null && high === null ? "no value" : `${spoken(low)} to ${spoken(high)}`
          const content = (
            <>
              {/* The whole row in words, said once. What is drawn beside it is hidden from assistive tech. */}
              <span className="sr-only">{[row.label, range, row.detailText].filter(Boolean).join(", ")}</span>
              <span className={HEAD}>
                <span aria-hidden data-slot="range-label" className="min-w-0 font-medium wrap-anywhere">
                  {row.label}
                </span>
                {hasDetail && (
                  <span aria-hidden={row.detailText ? true : undefined} data-slot="range-detail" className="min-w-0 text-muted-foreground wrap-anywhere">
                    {row.detail}
                  </span>
                )}
              </span>
              <span aria-hidden data-slot="range-low" className="justify-self-end whitespace-nowrap text-muted-foreground">
                {shown(low)}
              </span>
              <Bar low={low} high={high} scale={scale} />
              <span aria-hidden data-slot="range-high" className="justify-self-end font-medium whitespace-nowrap">
                {shown(high)}
              </span>
            </>
          )
          return (
            <li key={row.id} className={SUBGRID}>
              {onSelect ? (
                <Button variant={selectedId === row.id ? "secondary" : "ghost"} aria-pressed={selectedId === row.id} onClick={() => onSelect(row.id)} className={ROW}>
                  {content}
                </Button>
              ) : (
                <span className={ROW}>{content}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
