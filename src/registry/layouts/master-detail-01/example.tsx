import * as React from "react"

import { MasterDetail } from "@/registry/layouts/master-detail-01/master-detail"

/** A list of items with the chosen one shown beside it. */
export function Example() {
  const [selected, setSelected] = React.useState<string | null>(null)
  return (
    <MasterDetail
      hasSelection={selected !== null}
      onBack={() => setSelected(null)}
      list={
        <ul>
          {["Alpha", "Beta", "Gamma"].map((n) => (
            <li key={n}>
              <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => setSelected(n)}>
                {n}
              </button>
            </li>
          ))}
        </ul>
      }
      detail={<div className="p-4 text-sm">Details of {selected}</div>}
    />
  )
}
