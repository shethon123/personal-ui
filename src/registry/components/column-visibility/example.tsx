import * as React from "react"

import { ColumnVisibility } from "@/registry/components/column-visibility/column-visibility"

/** Choose which columns a table shows; the name column is locked on. */
export function Example() {
  const [hidden, setHidden] = React.useState<string[]>(["owner"])
  return (
    <ColumnVisibility
      hidden={hidden}
      onHiddenChange={setHidden}
      columns={[
        { id: "name", label: "Name", locked: true },
        { id: "status", label: "Status" },
        { id: "owner", label: "Owner" },
        { id: "updated", label: "Updated" },
      ]}
    />
  )
}
