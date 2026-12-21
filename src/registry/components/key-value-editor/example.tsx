import * as React from "react"

import { KeyValueEditor, type KeyValueEntry } from "@/registry/components/key-value-editor/key-value-editor"

/** Environment variables: add, edit and remove rows; duplicate keys are flagged. */
export function Example() {
  const [entries, setEntries] = React.useState<KeyValueEntry[]>([{ key: "API_URL", value: "https://example.test" }])
  return <KeyValueEditor value={entries} onValueChange={setEntries} keyLabel="Name" addLabel="Add variable" />
}
