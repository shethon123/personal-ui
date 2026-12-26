import { Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts"

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

export type DataChartSeries = {
  key: string
  label: string
  /** Any CSS colour. Defaults to the theme's chart colours in order (chart-1 to chart-5). */
  color?: string
}

export type DataChartProps = {
  /** `stacked-bar` stacks the series; `bar` groups them. */
  type: "line" | "bar" | "stacked-bar" | "area"
  data: Record<string, string | number>[]
  series: DataChartSeries[]
  /** Key of the category (x axis) value in each row. */
  xKey: string
  /** Formats axis and tooltip values, for example `(v) => `${v}%``. */
  valueFormatter?: (value: number) => string
  /**
   * Top of the value axis, for values with a natural limit, for example 100 for percentages. Without it the axis ends just
   * above the highest value, which makes a half-full disk look nearly full. A higher value still raises the axis.
   */
  max?: number
  /** Shows a legend. Default: only when there is more than one series. */
  legend?: boolean
  loading?: boolean
  emptyMessage?: string
  /** Size the chart with a height class. Default `h-64`. */
  className?: string
}

const PALETTE = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"]

/** One chart for the common cases, with the shared grid, axes, tooltip and legend styling. Loading and empty states included. */
export function DataChart({ type, data, series, xKey, valueFormatter, max, legend, loading, emptyMessage = "No data to chart.", className }: DataChartProps) {
  const size = cn("h-64 w-full", className)
  if (loading) return <Skeleton aria-busy className={size} />
  if (data.length === 0 || series.length === 0) {
    return <div className={cn("flex items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground", size)}>{emptyMessage}</div>
  }

  const config: ChartConfig = Object.fromEntries(series.map((s, i) => [s.key, { label: s.label, color: s.color ?? PALETTE[i % PALETTE.length] }]))
  const common = (
    <>
      <CartesianGrid vertical={false} />
      <XAxis dataKey={xKey} tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
      <YAxis tickLine={false} axisLine={false} tickMargin={4} width={40} tickFormatter={valueFormatter} domain={max === undefined ? undefined : [0, max]} />
      <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="dot" formatter={valueFormatter ? (v, name) => (<span className="flex w-full justify-between gap-4"><span className="text-muted-foreground">{config[String(name)]?.label ?? name}</span><span className="font-mono font-medium tabular-nums">{valueFormatter(Number(v))}</span></span>) : undefined} />} />
      {(legend ?? series.length > 1) && <ChartLegend content={<ChartLegendContent />} />}
    </>
  )
  const color = (k: string) => `var(--color-${k})`

  return (
    <ChartContainer config={config} className={size}>
      {type === "line" ? (
        <LineChart data={data}>
          {common}
          {series.map((s) => (
            <Line key={s.key} dataKey={s.key} type="monotone" stroke={color(s.key)} strokeWidth={2} dot={false} />
          ))}
        </LineChart>
      ) : type === "area" ? (
        <AreaChart data={data}>
          {common}
          {series.map((s) => (
            <Area key={s.key} dataKey={s.key} type="monotone" stroke={color(s.key)} fill={color(s.key)} fillOpacity={0.15} strokeWidth={2} />
          ))}
        </AreaChart>
      ) : (
        <BarChart data={data}>
          {common}
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} fill={color(s.key)} radius={type === "stacked-bar" ? 0 : 3} stackId={type === "stacked-bar" ? "a" : undefined} />
          ))}
        </BarChart>
      )}
    </ChartContainer>
  )
}
