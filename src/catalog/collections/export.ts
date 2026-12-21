import type { Collection } from "./manifest"

export const manifestText = (collection: Collection) => `${JSON.stringify(collection, null, 2)}\n`

/** Save text as a file through the browser. */
export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }))
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const fileNameFor = (name: string) => `${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "collection"}.collection.json`
