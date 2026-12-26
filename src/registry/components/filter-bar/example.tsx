import { useState } from "react"

import { ALL, FilterBar } from "@/registry/components/filter-bar/filter-bar"

/** Text search plus facet filters. */
export function Example() {
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(ALL)
  return (
    <FilterBar
      search={search}
      onSearchChange={setSearch}
      facets={[{ id: "status", label: "Status", allLabel: "All statuses", options: [{ value: "active", label: "Active" }, { value: "paused", label: "Paused" }] }]}
      facetValues={{ status }}
      onFacetChange={(_, value) => setStatus(value)}
    />
  )
}
