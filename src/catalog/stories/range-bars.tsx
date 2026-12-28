import { RangeDemo } from "./range-bars-demos"
import { story, type Story } from "./types"

export const rangeBarsStories: Story[] = [
  story("range-bars", {
    base: { useCase: "services", selectable: true },
    controls: [
      { name: "useCase", kind: "select", label: "Use case", options: ["services", "prices", "salaries"] },
      { name: "selectable", kind: "boolean", label: "Selectable" },
      { name: "loading", kind: "boolean" },
    ],
    states: { loading: { loading: true }, empty: { rows: [] } },
    render: (p) => <RangeDemo key={p.useCase} useCase={p.useCase} selectable={p.selectable} loading={p.loading} rows={p.rows} domain={p.domain} />,
  }),
]
