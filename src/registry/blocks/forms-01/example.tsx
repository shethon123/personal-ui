import { useState } from "react"

import { FileUpload, ParameterPanel, SettingsSection, type ParameterValue, type UploadItem } from "@/registry/blocks/forms-01"

/** A settings page section with typed controls, and a validated file drop zone. */
export function Example() {
  const [values, setValues] = useState<Record<string, ParameterValue>>({ volume: 40, mode: "fast", notify: true })
  const [files, setFiles] = useState<UploadItem[]>([])

  return (
    <>
      <SettingsSection title="Preferences" description="Applied to new sessions.">
        <ParameterPanel
          parameters={[
            { id: "volume", type: "number", label: "Volume", min: 0, max: 100, unit: "%" },
            { id: "mode", type: "select", label: "Mode", options: [{ value: "fast", label: "Fast" }, { value: "careful", label: "Careful" }] },
            { id: "notify", type: "boolean", label: "Notifications" },
          ]}
          values={values}
          onChange={(id, value) => setValues((v) => ({ ...v, [id]: value }))}
        />
      </SettingsSection>
      <SettingsSection title="Data files">
        <FileUpload
          items={files}
          accept=".csv"
          maxSizeBytes={1_000_000}
          onAddFiles={(added) => setFiles((f) => [...f, ...added.map((file, i) => ({ id: `${Date.now()}-${i}`, name: file.name, size: file.size, status: "done" as const }))])}
          onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))}
        />
      </SettingsSection>
    </>
  )
}
