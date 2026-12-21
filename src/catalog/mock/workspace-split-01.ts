export type RecordKind = "Document" | "Dataset" | "Report"
export type RecordStatus = "Active" | "Draft" | "Archived"

export type RecordItem = {
  id: string
  name: string
  kind: RecordKind
  status: RecordStatus
  owner: string
  /** ISO date. */
  updated: string
  size: string
  notes: string
  activity: { id: string; text: string; time: string }[]
}

const KINDS: RecordKind[] = ["Document", "Dataset", "Report"]
const STATUSES: RecordStatus[] = ["Active", "Draft", "Archived"]
const OWNERS = ["Avery", "Jordan", "Sam", "Riley"]
const NAMES = ["Quarterly plan", "Customer survey", "Release notes", "Usage metrics", "Onboarding guide", "Audit export", "Roadmap draft", "Budget model"]

/** Placeholder records for previews only. */
export const records: RecordItem[] = Array.from({ length: 24 }, (_, i) => ({
  id: `rec-${i + 1}`,
  name: `${NAMES[i % NAMES.length]} ${Math.floor(i / NAMES.length) + 1}`,
  kind: KINDS[i % 3],
  status: STATUSES[Math.floor(i / 3) % 3],
  owner: OWNERS[i % OWNERS.length],
  updated: new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10),
  size: `${((i * 37) % 900) + 100} KB`,
  notes: `Placeholder notes for record ${i + 1}. Replace with real content from the host application.`,
  activity: [
    { id: "1", text: `${OWNERS[i % OWNERS.length]} edited this record`, time: "2h ago" },
    { id: "2", text: `${OWNERS[(i + 1) % OWNERS.length]} left a comment`, time: "Yesterday" },
    { id: "3", text: "Record created", time: "Last week" },
  ],
}))
