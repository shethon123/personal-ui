import { useState } from "react"

import { FileUpload, type UploadItem } from "@/registry/components/file-upload/file-upload"

/** Drag and drop with validation; the caller owns the upload itself. */
export function Example() {
  const [items, setItems] = useState<UploadItem[]>([])
  return (
    <FileUpload
      items={items}
      accept=".csv"
      maxSizeBytes={5_000_000}
      onAddFiles={(files) => setItems((cur) => [...cur, ...files.map((f) => ({ id: f.name, name: f.name, size: f.size, status: "done" as const }))])}
      onRemove={(id) => setItems((cur) => cur.filter((i) => i.id !== id))}
    />
  )
}
