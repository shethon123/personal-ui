import { DataTable, type DataTableColumn } from "@/registry/components/data-table/data-table"

type Row = { id: number; name: string; status: string; hours: number }
const COLUMNS: DataTableColumn<Row>[] = [
  { id: "name", header: "Name", cell: (r) => r.name },
  { id: "status", header: "Status", cell: (r) => r.status },
  { id: "hours", header: "Hours", align: "right", cell: (r) => r.hours.toFixed(1) },
]

/** Typed table that pages once there are more than ten rows; add selectable, rowActions or onReorder as needed. */
export function Example() {
  return <DataTable data={[{ id: 1, name: "Alpha", status: "Active", hours: 12.5 }, { id: 2, name: "Beta", status: "Paused", hours: 4 }]} columns={COLUMNS} />
}
