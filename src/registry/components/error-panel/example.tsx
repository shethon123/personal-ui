import { ErrorPanel } from "@/registry/components/error-panel/error-panel"

/** Inline, recoverable failure with a retry. */
export function Example() {
  return <ErrorPanel message="The list could not be loaded." onRetry={() => location.reload()} />
}
