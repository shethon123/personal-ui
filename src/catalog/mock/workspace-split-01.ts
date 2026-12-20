export type RecordItem = {
  id: string
  name: string
  kind: "Document" | "Dataset" | "Report"
  owner: string
  updated: string
  notes: string
}

/** Placeholder records for previews only. */
export const records: RecordItem[] = Array.from({ length: 24 }, (_, i) => {
  const kinds = ["Document", "Dataset", "Report"] as const
  return {
    id: `rec-${i + 1}`,
    name: `Record ${String(i + 1).padStart(2, "0")}`,
    kind: kinds[i % 3],
    owner: ["Avery", "Jordan", "Sam", "Riley"][i % 4],
    updated: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
    notes: `Placeholder notes for record ${i + 1}. Replace with real content from the host application.`,
  }
})
