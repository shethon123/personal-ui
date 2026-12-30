import { ReviewDemo } from "./change-review-demos"
import { story, type Story } from "./types"

export const changeReviewStories: Story[] = [
  story("change-review", {
    base: { useCase: "configuration" },
    controls: [
      { name: "useCase", kind: "select", label: "Use case", options: ["configuration", "synchronization", "import"] },
      { name: "readOnly", kind: "boolean", label: "Read only" },
    ],
    states: { "read-only": { readOnly: true }, empty: { rows: [] } },
    render: (p) => <ReviewDemo key={`${p.useCase} ${p.rows?.length}`} useCase={p.useCase} readOnly={p.readOnly} rows={p.rows} />,
  }),
]
