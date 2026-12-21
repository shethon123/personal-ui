import { DataView, type DataViewColumn } from "@/registry/blocks/data-view-01"

type Row = { id: number; name: string; status: "Open" | "Done"; hours: number }
const rows: Row[] = [
  { id: 1, name: "Write report", status: "Open", hours: 3 },
  { id: 2, name: "Review design", status: "Done", hours: 1 },
]

const columns: DataViewColumn<Row>[] = [
  { id: "name", header: "Name", sortValue: (r) => r.name, cell: (r) => r.name },
  { id: "status", header: "Status", sortValue: (r) => r.status, cell: (r) => r.status },
  { id: "hours", header: "Hours", align: "right", sortValue: (r) => r.hours, cell: (r) => r.hours },
]

/** Search box, filters, sortable columns, pagination and loading/error/empty states, all from `data` and `columns`. */
export function Example({ loading = false }) {
  return (
    <DataView
      data={rows}
      columns={columns}
      loading={loading}
      getSearchText={(r) => r.name}
      searchPlaceholder="Search tasks"
      facets={[{ id: "status", label: "statuses", display: "chips", options: [{ value: "Open", label: "Open" }, { value: "Done", label: "Done" }], getValue: (r) => r.status }]}
      metrics={(shown) => [{ id: "total", label: "Tasks", value: String(shown.length) }]}
      emptyState={{ title: "No tasks yet" }}
    />
  )
}
