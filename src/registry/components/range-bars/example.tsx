import { useState } from "react"

import { RangeBars } from "@/registry/components/range-bars/range-bars"

/** Fastest and slowest response per service; choosing one is up to the app. */
export function Example() {
  const [selected, setSelected] = useState<string | null>("search")
  return (
    <RangeBars
      ariaLabel="Response times"
      rows={[
        { id: "auth", label: "Sign-in", low: 40, high: 180 },
        { id: "search", label: "Search", low: 90, high: 620 },
        { id: "export", label: "Export", low: 300, high: null },
      ]}
      format={(ms) => `${ms.toLocaleString()} ms`}
      selectedId={selected}
      onSelect={setSelected}
    />
  )
}
