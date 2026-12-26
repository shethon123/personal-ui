import { useState } from "react"

import { EditableTable, type EditableTableColumn } from "@/registry/components/editable-table/editable-table"

type Entry = { id: string; task: string; hours: string }

const COLUMNS: EditableTableColumn<Entry>[] = [
  { id: "task", label: "Task", width: "min-w-48", wide: true, placeholder: "What was done" },
  { id: "hours", label: "Hours", width: "w-28", align: "right", inputMode: "decimal" },
]
const createRow = (): Entry => ({ id: crypto.randomUUID(), task: "", hours: "" })

/** Time entries with a check and a total. Cells hold text; the host reads the numbers. */
export function Example() {
  const [rows, setRows] = useState<Entry[]>([{ id: "1", task: "Review", hours: "1.5" }, createRow()])
  return (
    <EditableTable
      ariaLabel="Time entries"
      rowName="entry"
      rows={rows}
      columns={COLUMNS}
      onRowsChange={setRows}
      createRow={createRow}
      getError={(row, column) => (column === "hours" && row.hours && Number.isNaN(Number(row.hours)) ? "Enter a number." : undefined)}
      footer={<div className="text-right tabular-nums">Total: {rows.reduce((sum, r) => sum + (Number(r.hours) || 0), 0)} hours</div>}
    />
  )
}
