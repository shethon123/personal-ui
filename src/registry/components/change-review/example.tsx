import { useState } from "react"

import { ChangeReview, type ChangeReviewRow } from "@/registry/components/change-review/change-review"

const IMPORTED: ChangeReviewRow[] = [
  { id: "name", label: "Display name", current: "A. Lovelace", proposed: "Ada Lovelace", state: "changed", apply: true, editable: true },
  { id: "title", label: "Job title", current: "", proposed: "Analyst", state: "new", apply: true, editable: true },
  { id: "phone", label: "Phone", current: "555 0134", proposed: "", state: "removed", apply: false, note: "Not in the imported file." },
  { id: "email", label: "Email", current: "ada@example.com", proposed: "ada@example.com", state: "unchanged", apply: false },
]

/** A profile import: choose what to take over and correct it first. The host keeps the file's values for restoring. */
export function Example() {
  const [rows, setRows] = useState(IMPORTED)
  const patch = (id: string, change: Partial<ChangeReviewRow>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...change } : r)))
  return (
    <ChangeReview
      ariaLabel="Profile import"
      currentLabel="Your profile"
      proposedLabel="Imported file"
      rows={rows}
      onApplyChange={(id, apply) => patch(id, { apply })}
      onApplyAll={(apply) => setRows((all) => all.map((r) => (r.state === "unchanged" ? r : { ...r, apply })))}
      onEdit={(id, proposed) => patch(id, { proposed, edited: true })}
      onRestore={(id) => patch(id, { proposed: IMPORTED.find((r) => r.id === id)!.proposed, edited: false })}
    />
  )
}
