import { useState } from "react"

import { DateRangeField } from "@/registry/components/date-range-field/date-range-field"
import { inDateRange, type DateRange } from "@/registry/components/date-range-field/date-range-field-rules"

const VISITS = ["2026-03-02", "2026-03-04", "2026-04-11"]

/** Filters a list. An open side has no limit. */
export function Example() {
  const [range, setRange] = useState<DateRange>({ from: "2026-03-03", to: "" })
  return (
    <div className="flex flex-col gap-3 text-sm">
      <DateRangeField ariaLabel="Visited" value={range} onValueChange={setRange} />
      <ul>
        {VISITS.filter((day) => inDateRange(day, range)).map((day) => (
          <li key={day}>{day}</li>
        ))}
      </ul>
    </div>
  )
}
