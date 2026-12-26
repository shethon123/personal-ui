/** The stories that draw with recharts. They load on demand, so other previews do not download it. */
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { ChartAreaInteractive } from "@/registry/components/chart-area-interactive/chart-area-interactive"
import { DataChart } from "@/registry/components/data-chart/data-chart"

export { ChartAreaInteractive }

const CHART_DATA = [
  { month: "Jan", train: 0.92, valid: 1.05, runs: 4 },
  { month: "Feb", train: 0.71, valid: 0.88, runs: 7 },
  { month: "Mar", train: 0.55, valid: 0.74, runs: 6 },
  { month: "Apr", train: 0.42, valid: 0.66, runs: 9 },
  { month: "May", train: 0.35, valid: 0.64, runs: 11 },
  { month: "Jun", train: 0.3, valid: 0.65, runs: 8 },
]
export function ChartDemo({ type, loading, empty, legend, percent, max }: { type: "line" | "bar" | "stacked-bar" | "area"; loading?: boolean; empty?: boolean; legend?: boolean; percent?: boolean; max?: number }) {
  return (
    <div className="w-[36rem] max-w-full">
      <DataChart
        type={type}
        xKey="month"
        data={empty ? [] : CHART_DATA}
        loading={loading}
        legend={legend}
        max={max}
        valueFormatter={percent ? (v) => `${Math.round(v * 100)}%` : undefined}
        series={[{ key: "train", label: "Train loss" }, { key: "valid", label: "Validation loss" }]}
      />
    </div>
  )
}

const chartConfig = { visits: { label: "Visits", color: "var(--chart-1)" } } satisfies ChartConfig
export function ChartPrimitiveDemo({ data }: { data: { day: string; visits: number }[] }) {
  return (
    <ChartContainer config={chartConfig} className="h-40 w-full">
      <AreaChart data={data}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="day" tickLine={false} axisLine={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <Area dataKey="visits" type="natural" fill="var(--color-visits)" fillOpacity={0.2} stroke="var(--color-visits)" />
      </AreaChart>
    </ChartContainer>
  )
}
