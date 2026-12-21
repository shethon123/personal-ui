import { DataTable, type DataTableColumn } from "@/registry/components/data-table/data-table"

type Row = { id: number; name: string; status: string }
const COLUMNS: DataTableColumn<Row>[] = [
  { id: "name", header: "Name", cell: (r) => r.name },
  { id: "status", header: "Status", cell: (r) => r.status },
]

/** Typed table with paging; add selectable, rowActions or onReorder as needed. */
export function Example() {
  return <DataTable data={[{ id: 1, name: "Alpha", status: "Active" }, { id: 2, name: "Beta", status: "Paused" }]} columns={COLUMNS} />
}
