import * as React from "react"

import { SortSelector, type SortState } from "@/registry/components/sort-selector/sort-selector"

/** Sort a list by name, date or size. */
export function Example() {
  const [sort, setSort] = React.useState<SortState>({ key: "updated", direction: "desc" })
  return (
    <SortSelector
      value={sort}
      onValueChange={setSort}
      options={[{ value: "name", label: "Name" }, { value: "updated", label: "Last updated" }, { value: "size", label: "Size" }]}
      directionLabels={{ asc: "Oldest first", desc: "Newest first" }}
    />
  )
}
