import * as React from "react"

import { FieldLabel } from "@/components/ui/field"
import { cn } from "@/lib/utils"
import { DateField } from "@/registry/components/date-field/date-field"
import { rangeProblem, type DateRange } from "@/registry/components/date-range-field/date-range-field-rules"

export type DateRangeFieldProps = {
  /** Dates as `YYYY-MM-DD`; "" leaves that side open. */
  value: DateRange
  onValueChange: (value: DateRange) => void
  /** Names the pair for screen readers. Default "Date range". */
  ariaLabel?: string
  fromLabel?: string
  toLabel?: string
  /** Earliest date allowed on both sides, as `YYYY-MM-DD`. */
  min?: string
  /** Latest date allowed on both sides, as `YYYY-MM-DD`. */
  max?: string
  disabled?: boolean
  className?: string
}

/**
 * From and To, each a `DateField`: for a filter above a list, or the period of a report. Says so when the end is before the
 * start. Filter with `inDateRange`, which includes both days and ignores a date that is still being typed.
 */
export function DateRangeField({ value, onValueChange, ariaLabel = "Date range", fromLabel = "From", toLabel = "To", min, max, disabled, className }: DateRangeFieldProps) {
  const id = React.useId()
  const problem = rangeProblem(value) ?? undefined
  return (
    <div role="group" aria-label={ariaLabel} className={cn("flex flex-wrap items-start gap-x-3 gap-y-2", className)}>
      {(["from", "to"] as const).map((side) => (
        <div key={side} className="flex min-w-0 items-start gap-2">
          <FieldLabel htmlFor={`${id}-${side}`} className="h-8 items-center">
            {side === "from" ? fromLabel : toLabel}
          </FieldLabel>
          <DateField
            id={`${id}-${side}`}
            value={value[side]}
            onValueChange={(date) => onValueChange({ ...value, [side]: date })}
            min={min}
            max={max}
            error={side === "to" ? problem : undefined}
            disabled={disabled}
          />
        </div>
      ))}
    </div>
  )
}
