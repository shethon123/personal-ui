import { KeyValueList } from "@/registry/components/key-value-list/key-value-list"

/** File details as read-only pairs. */
export function Example() {
  return (
    <KeyValueList
      items={[
        { label: "Name", value: "report.csv" },
        { label: "Size", value: "1.2 MB" },
        { label: "Path", value: "/home/ada/data/report.csv", mono: true },
        { label: "Owner" },
      ]}
    />
  )
}
