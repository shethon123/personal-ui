import * as React from "react"

import { NumberInput } from "@/registry/components/number-input/number-input"

/** A bounded numeric setting with stepper buttons and a unit. */
export function Example() {
  const [value, setValue] = React.useState<number | null>(8)
  return <NumberInput ariaLabel="Worker count" value={value} onValueChange={setValue} min={1} max={64} unit="workers" />
}
