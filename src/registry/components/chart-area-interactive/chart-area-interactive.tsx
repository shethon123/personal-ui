import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

import { useIsMobile } from "@/hooks/use-mobile"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { DEFAULT_RANGES, type ChartRange } from "./chart-ranges"

export type ChartSeries = {
  key: string
  label: string
  /**
   * Any CSS colour, drawn as a solid line. Defaults to the theme's chart colours in order (chart-1 to chart-5); from the
   * third on the line also gets its own dashes, because chart-3 looks like chart-1 to people with colour blindness.
   */
  color?: string
}

export type ChartAreaInteractiveProps = {
  title: string
  description?: string | ((range: ChartRange) => string)
  /** Rows containing an ISO date under `xKey` and a number under each series key. */
  data: Record<string, string | number>[]
  series: ChartSeries[]
  xKey?: string
  ranges?: ChartRange[]
  defaultRange?: string
  /** Range used on narrow screens. Falls back to `defaultRange`. */
  mobileRange?: string
  loading?: boolean
  emptyMessage?: string
}

/** Default look of each series, in order. `chart-1` is the theme's primary colour. */
const SERIES_STYLES: { color: string; dash?: string }[] = [
  { color: "var(--chart-1)" },
  { color: "var(--chart-2)" },
  { color: "var(--chart-3)", dash: "2 2" },
  { color: "var(--chart-4)", dash: "6 3" },
  { color: "var(--chart-5)", dash: "7 2 1 2" },
]

const styleOf = (s: ChartSeries, index: number) => (s.color ? { color: s.color, dash: undefined } : SERIES_STYLES[index % SERIES_STYLES.length])

/** Shows a dashed line as itself in the legend and tooltip, where a solid one has a square. */
const dashIcon = (color: string, dash: string) =>
  function DashIcon() {
    return (
      <svg viewBox="0 0 12 12" aria-hidden className="shrink-0">
        <line x1="0" y1="6" x2="12" y2="6" stroke={color} strokeWidth="3" strokeDasharray={dash} />
      </svg>
    )
  }

const formatDate = (value: string | number) =>
  new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric" })

export function ChartAreaInteractive({
  title,
  description,
  data,
  series,
  xKey = "date",
  ranges = DEFAULT_RANGES,
  defaultRange = ranges[0]?.value,
  mobileRange,
  loading = false,
  emptyMessage = "No data for this period.",
}: ChartAreaInteractiveProps) {
  const isMobile = useIsMobile()
  const uid = React.useId().replace(/:/g, "")
  const [selected, setSelected] = React.useState<string | null>(null)

  const rangeValue = selected ?? (isMobile && mobileRange ? mobileRange : defaultRange)
  const range = ranges.find((r) => r.value === rangeValue) ?? ranges[0]

  const filtered = React.useMemo(() => {
    if (!range || data.length === 0) return []
    const times = data.map((row) => new Date(row[xKey]).getTime())
    const end = Math.max(...times)
    const start = end - range.days * 86_400_000
    return data.filter((_, i) => times[i] >= start)
  }, [data, range, xKey])

  const config = React.useMemo(
    () =>
      Object.fromEntries(
        series.map((s, i) => {
          const { color, dash } = styleOf(s, i)
          return [s.key, { label: s.label, color, icon: dash ? dashIcon(color, dash) : undefined }]
        })
      ) satisfies ChartConfig,
    [series]
  )

  const descriptionText = range
    ? typeof description === "function"
      ? description(range)
      : (description ?? range.label)
    : undefined

  return (
    <Card className="@container/card">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {descriptionText && <CardDescription>{descriptionText}</CardDescription>}
        {ranges.length > 1 && (
          <CardAction>
            <ToggleGroup
              multiple={false}
              value={range ? [range.value] : []}
              onValueChange={(value) => setSelected(value[0] ?? range?.value ?? null)}
              variant="outline"
              className="hidden *:data-[slot=toggle-group-item]:px-4! @[767px]/card:flex"
            >
              {ranges.map((r) => (
                <ToggleGroupItem key={r.value} value={r.value}>
                  {r.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Select
              value={range?.value}
              onValueChange={(value) => {
                if (value !== null) setSelected(value)
              }}
              items={ranges.map((r) => ({ label: r.label, value: r.value }))}
            >
              <SelectTrigger
                className="flex w-40 **:data-[slot=select-value]:block **:data-[slot=select-value]:truncate @[767px]/card:hidden"
                size="sm"
                aria-label="Select a time range"
              >
                <SelectValue placeholder="Select a range" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {ranges.map((r) => (
                  <SelectItem key={r.value} value={r.value} className="rounded-lg">
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="px-2 pt-4 sm:px-6 sm:pt-6">
        {loading ? (
          <Skeleton aria-busy className="h-[250px] w-full" />
        ) : filtered.length === 0 ? (
          <div className="flex h-[250px] items-center justify-center text-sm text-muted-foreground">
            {emptyMessage}
          </div>
        ) : (
          <ChartContainer config={config} className="aspect-auto h-[250px] w-full">
            <AreaChart data={filtered}>
              <defs>
                {series.map((s) => (
                  <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={`var(--color-${s.key})`} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={`var(--color-${s.key})`} stopOpacity={0.02} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey={xKey}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={32}
                tickFormatter={formatDate}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent labelFormatter={(label) => formatDate(String(label))} indicator="dot" />}
              />
              {series.length > 1 && <ChartLegend itemSorter={null} content={<ChartLegendContent className="flex-wrap gap-y-1" />} />}
              {series.map((s, i) => (
                <Area
                  key={s.key}
                  dataKey={s.key}
                  type="natural"
                  fill={`url(#${uid}-${s.key})`}
                  stroke={`var(--color-${s.key})`}
                  strokeDasharray={styleOf(s, i).dash}
                  stackId="a"
                />
              ))}
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  )
}
