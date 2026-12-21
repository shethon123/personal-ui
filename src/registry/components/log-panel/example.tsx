import { LogPanel } from "@/registry/components/log-panel/log-panel"

/** Filterable output with level badges. */
export function Example() {
  return <LogPanel entries={[{ id: "1", time: "12:00:00", level: "info", source: "renderer", message: "Loaded 1,204 rows" }]} />
}
