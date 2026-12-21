import { useState } from "react"

import { ParameterPanel, type Parameter, type ParameterValue } from "@/registry/components/parameter-panel/parameter-panel"

const PARAMETERS: Parameter[] = [
  { id: "temperature", type: "number", label: "Temperature", min: 0, max: 2, step: 0.1 },
  { id: "stream", type: "boolean", label: "Stream output" },
]

/** Parameters described as data; the panel renders the right control for each. */
export function Example() {
  const [values, setValues] = useState<Record<string, ParameterValue>>({ temperature: 0.7, stream: true })
  return <ParameterPanel parameters={PARAMETERS} values={values} onChange={(id, value) => setValues((v) => ({ ...v, [id]: value }))} />
}
