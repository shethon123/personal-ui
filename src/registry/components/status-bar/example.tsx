import { StatusBar } from "@/registry/components/status-bar/status-bar"

/** Bottom status line: state on the left, details on the right. */
export function Example() {
  return <StatusBar start={[{ id: "state", label: "Ready", tone: "success" }]} end={[{ id: "rows", label: "1,204 rows" }]} />
}
