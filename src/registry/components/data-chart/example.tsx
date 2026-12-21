import { DataChart } from "@/registry/components/data-chart/data-chart"

/** Two series as a line chart; change `type` for bar, stacked-bar or area. */
export function Example() {
  return (
    <DataChart
      type="line"
      xKey="month"
      series={[{ key: "loss", label: "Loss" }, { key: "accuracy", label: "Accuracy" }]}
      data={[
        { month: "Jan", loss: 0.9, accuracy: 0.52 },
        { month: "Feb", loss: 0.6, accuracy: 0.68 },
        { month: "Mar", loss: 0.4, accuracy: 0.8 },
      ]}
    />
  )
}
