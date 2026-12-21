import * as React from "react"

import { TablePagination } from "@/registry/components/table-pagination/table-pagination"

/** Page controls under a table of 1,204 rows. */
export function Example() {
  const [page, setPage] = React.useState(1)
  const [size, setSize] = React.useState(25)
  return <TablePagination page={page} pageSize={size} total={1204} onPageChange={setPage} onPageSizeChange={(n) => { setSize(n); setPage(1) }} />
}
