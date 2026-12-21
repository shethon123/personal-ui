import { InspectorPanel, InspectorSection } from "@/registry/components/inspector-panel/inspector-panel"
import { KeyValueList } from "@/registry/components/key-value-list/key-value-list"

/** Details of the selected file, in collapsible sections. */
export function Example() {
  return (
    <InspectorPanel title="report.csv" subtitle="CSV file" onClose={() => {}}>
      <InspectorSection title="Details">
        <KeyValueList dividers={false} items={[{ label: "Size", value: "1.2 MB" }, { label: "Rows", value: "20,000" }]} />
      </InspectorSection>
    </InspectorPanel>
  )
}
