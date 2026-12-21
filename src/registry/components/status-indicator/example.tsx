import { StatusIndicator } from "@/registry/components/status-indicator/status-indicator"

/** Connection state. */
export function Example() {
  return <StatusIndicator tone="warning" label="Reconnecting" pulse />
}
