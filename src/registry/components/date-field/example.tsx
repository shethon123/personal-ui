import { useState } from "react"

import { Field, FieldLabel } from "@/components/ui/field"
import { DateField } from "@/registry/components/date-field/date-field"

/** With a label and a limit. Typing 26 as the year gives 2026. */
export function Example() {
  const [date, setDate] = useState("2026-03-04")
  return (
    <Field>
      <FieldLabel htmlFor="due">Due date</FieldLabel>
      <DateField id="due" value={date} onValueChange={setDate} min="2026-01-01" max="2026-12-31" required />
    </Field>
  )
}
