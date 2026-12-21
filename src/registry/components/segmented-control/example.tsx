import * as React from "react"

import { SegmentedControl } from "@/registry/components/segmented-control/segmented-control"

/** Switch between a few views; one option is always selected. */
export function Example() {
  const [view, setView] = React.useState("list")
  return (
    <SegmentedControl
      ariaLabel="View mode"
      value={view}
      onValueChange={setView}
      options={[
        { value: "list", label: "List" },
        { value: "grid", label: "Grid" },
        { value: "table", label: "Table" },
      ]}
    />
  )
}
