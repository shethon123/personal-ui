import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

export type ComparisonColumn = {
  id: string
  /** What is compared: a run, a version, a dataset. */
  label: string
}

export type ComparisonRow = {
  id: string
  label: string
  /** Value per column id. `null` or a missing id shows an em dash and no difference. */
  values: Record<string, number | null | undefined>
  /** Which direction is an improvement; decides the colour of the difference. `none` leaves it neutral. */
  better?: "higher" | "lower" | "none"
  /** Formats a value, for example `(v) => `${(v * 100).toFixed(1)}%``. Default: locale number. */
  format?: (value: number) => string
}

export type MetricComparisonProps = {
  columns: ComparisonColumn[]
  rows: ComparisonRow[]
  /** Column the others are compared against. Default: the first. */
  baselineId?: string
  /** Show the difference to the baseline under each value. Default true. */
  showDifference?: boolean
  /** Shown when there are no rows or fewer than two columns. */
  emptyMessage?: string
  className?: string
}

const fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })

type Delta = { text: string; tone: "better" | "worse" | "neutral"; word: string }

function delta(row: ComparisonRow, value: number, base: number): Delta {
  const diff = value - base
  const format = row.format ?? ((v: number) => fmt.format(v))
  if (diff === 0) return { text: "no change", tone: "neutral", word: "" }
  const sign = diff > 0 ? "+" : "−"
  const pct = base !== 0 ? ` (${sign}${Math.abs((diff / base) * 100).toFixed(1)}%)` : ""
  const improved = row.better === "higher" ? diff > 0 : row.better === "lower" ? diff < 0 : null
  return {
    text: `${sign}${format(Math.abs(diff))}${pct}`,
    tone: improved === null ? "neutral" : improved ? "better" : "worse",
    word: improved === null ? "" : improved ? "better" : "worse",
  }
}

const TONE = { better: "text-success", worse: "text-destructive", neutral: "text-muted-foreground" }

/** Side-by-side values for two or more items with the difference to a baseline: runs, versions, before and after. */
export function MetricComparison({ columns, rows, baselineId, showDifference = true, emptyMessage = "Pick two or more items to compare.", className }: MetricComparisonProps) {
  if (columns.length < 2 || rows.length === 0) return <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>
  const baseline = columns.find((c) => c.id === baselineId)?.id ?? columns[0].id
  return (
    <div className={cn("overflow-x-auto rounded-lg border", className)}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Metric</TableHead>
            {columns.map((c) => (
              <TableHead key={c.id} className="text-right">
                {c.label}
                {c.id === baseline && showDifference && <span className="ml-1.5 text-xs font-normal text-muted-foreground">baseline</span>}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const base = row.values[baseline]
            return (
              <TableRow key={row.id}>
                <TableCell className="font-medium">{row.label}</TableCell>
                {columns.map((c) => {
                  const v = row.values[c.id]
                  if (v === null || v === undefined) {
                    return (
                      <TableCell key={c.id} className="text-right text-muted-foreground">
                        —
                      </TableCell>
                    )
                  }
                  const d = showDifference && c.id !== baseline && typeof base === "number" ? delta(row, v, base) : null
                  return (
                    <TableCell key={c.id} className="text-right tabular-nums">
                      <div>{(row.format ?? ((x: number) => fmt.format(x)))(v)}</div>
                      {d && (
                        <div className={cn("text-xs", TONE[d.tone])}>
                          {d.text}
                          {d.word && <span className="sr-only"> ({d.word})</span>}
                        </div>
                      )}
                    </TableCell>
                  )
                })}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
