import { MetricComparison } from "@/registry/components/metric-comparison/metric-comparison"

/** Two runs compared on accuracy (higher is better) and loss (lower is better). */
export function Example() {
  return (
    <MetricComparison
      columns={[{ id: "a", label: "Run A" }, { id: "b", label: "Run B" }]}
      rows={[
        { id: "acc", label: "Accuracy", better: "higher", format: (v) => `${(v * 100).toFixed(1)}%`, values: { a: 0.912, b: 0.934 } },
        { id: "loss", label: "Loss", better: "lower", values: { a: 0.31, b: 0.28 } },
      ]}
    />
  )
}
