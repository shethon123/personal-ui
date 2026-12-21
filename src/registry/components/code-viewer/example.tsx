import { CodeViewer } from "@/registry/components/code-viewer/code-viewer"

/** A JSON snippet with one line emphasised. */
export function Example() {
  return <CodeViewer label="config.json" code={JSON.stringify({ name: "demo", retries: 3 }, null, 2)} highlightLines={[3]} />
}
