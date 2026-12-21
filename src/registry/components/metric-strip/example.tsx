import { MetricStrip } from "@/registry/components/metric-strip/metric-strip"

/** Key numbers above a table or chart. */
export function Example() {
  return <MetricStrip items={[{ id: "rows", label: "Rows", value: "1,204" }, { id: "errors", label: "Errors", value: "3", tone: "warning" }]} />
}
