import { useState } from "react"

import { FilterBar } from "@/registry/components/filter-bar/filter-bar"

/** Text search plus facet filters. */
export function Example() {
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  return (
    <FilterBar
      search={search}
      onSearchChange={setSearch}
      facets={[{ id: "status", label: "Status", options: [{ value: "all", label: "All" }, { value: "active", label: "Active" }] }]}
      facetValues={{ status }}
      onFacetChange={(_, value) => setStatus(value)}
    />
  )
}
