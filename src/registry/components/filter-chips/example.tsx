import { FilterChips } from "@/registry/components/filter-chips/filter-chips"

/** Two active filters. */
export function Example() {
  return <FilterChips chips={[{ id: "status", label: "Status", value: "Active" }, { id: "owner", label: "Owner", value: "Ada" }]} onRemove={() => {}} onClearAll={() => {}} />
}
