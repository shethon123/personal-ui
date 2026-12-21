import { ChartAreaInteractive } from "@/registry/components/chart-area-interactive/chart-area-interactive"

const DATA = Array.from({ length: 30 }, (_, i) => ({ date: `2026-01-${String(i + 1).padStart(2, "0")}`, visits: 100 + ((i * 37) % 60) }))

/** Time series with a range selector. */
export function Example() {
  return <ChartAreaInteractive title="Visits" data={DATA} series={[{ key: "visits", label: "Visits" }]} />
}
