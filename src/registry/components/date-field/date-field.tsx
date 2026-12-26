import * as React from "react"

import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { completeYear, dateProblem } from "@/registry/components/date-field/date-field-rules"

export type DateFieldProps = {
  /** `YYYY-MM-DD`, or "" for no date. */
  value: string
  onValueChange: (value: string) => void
  /** Earliest date allowed, as `YYYY-MM-DD`. Without limits, years from 1900 to 2099 are accepted. */
  min?: string
  /** Latest date allowed, as `YYYY-MM-DD`. */
  max?: string
  required?: boolean
  /** The host's own message, for example after a failed submit. Shown instead of the field's. */
  error?: string
  /** For the `htmlFor` of a label. Give either this with a label, or `ariaLabel`. */
  id?: string
  name?: string
  ariaLabel?: string
  disabled?: boolean
  className?: string
}

/**
 * Date field on the browser's own date input, so it follows the reader's date order and has the browser's calendar. It
 * completes years typed with two digits, and on leaving the field says what is wrong: an unfinished date (which the browser
 * silently reports as empty), a day that does not exist, or one outside the limits. Check with `dateProblem` on submit.
 */
export function DateField({ value, onValueChange, min, max, required, error, id, name, ariaLabel, disabled, className }: DateFieldProps) {
  const ownId = React.useId()
  const errorId = `${id ?? ownId}-error`
  // Nothing is wrong yet while someone is still typing.
  const [left, setLeft] = React.useState<{ unfinished: boolean } | null>(null)
  const problem = error ?? (left && (left.unfinished ? "Enter a complete date." : dateProblem(value, { min, max, required })))

  return (
    <div className={cn("flex w-44 max-w-full flex-col gap-1", className)}>
      <Input
        type="date"
        id={id}
        name={name}
        aria-label={ariaLabel}
        aria-invalid={problem ? true : undefined}
        aria-describedby={problem ? errorId : undefined}
        required={required}
        disabled={disabled}
        min={min}
        // Without a latest year, browsers let the year grow to six digits.
        max={max ?? "9999-12-31"}
        className="scheme-light dark:scheme-dark"
        value={value}
        onFocus={() => setLeft(null)}
        onChange={(e) => onValueChange(e.target.value)}
        onBlur={(e) => {
          const full = completeYear(value, { min, max })
          if (full !== value) onValueChange(full)
          setLeft({ unfinished: e.target.validity.badInput })
        }}
      />
      {problem && (
        <FieldError id={errorId} className="text-xs">
          {problem}
        </FieldError>
      )}
    </div>
  )
}
