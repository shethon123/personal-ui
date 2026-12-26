import { useState } from "react"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { SortableHeader, type SortDirection } from "@/registry/components/sortable-header/sortable-header"

const FILES = [
  { name: "budget.csv", size: 120 },
  { name: "archive.zip", size: 4800 },
  { name: "notes.txt", size: 3 },
]

/** The host keeps the sorting and sorts the rows. In `data-table`, put it in a column's `header` and set `ariaSort`. */
export function Example() {
  const [sort, setSort] = useState<{ key: "name" | "size"; direction: SortDirection }>({ key: "name", direction: "ascending" })
  const directionOf = (key: string) => (sort.key === key ? sort.direction : "none")
  const order = sort.direction === "ascending" ? 1 : -1
  const rows = [...FILES].sort((a, b) => order * (sort.key === "name" ? a.name.localeCompare(b.name) : a.size - b.size))
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead aria-sort={directionOf("name")}>
            <SortableHeader label="Name" direction={directionOf("name")} onSort={(direction) => setSort({ key: "name", direction })} />
          </TableHead>
          <TableHead aria-sort={directionOf("size")}>
            <SortableHeader label="Size (KB)" direction={directionOf("size")} firstDirection="descending" onSort={(direction) => setSort({ key: "size", direction })} />
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((f) => (
          <TableRow key={f.name}>
            <TableCell>{f.name}</TableCell>
            <TableCell className="tabular-nums">{f.size}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
