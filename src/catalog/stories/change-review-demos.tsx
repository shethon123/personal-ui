import { useEffect, useState } from "react"

import { ChangeReview, type ChangeReviewRow } from "@/registry/components/change-review/change-review"

/**
 * Stateful wrapper so the catalog can preview the change review. Catalog-only: never part of the item. The window event
 * `change-review-demo` stands in for data that arrives on its own, without moving the focus.
 */

export type ReviewUseCase = "configuration" | "synchronization" | "import"

const row = (id: string, label: string, current: string, proposed: string, state: ChangeReviewRow["state"], more: Partial<ChangeReviewRow> = {}): ChangeReviewRow => ({
  id,
  label,
  current,
  proposed,
  state,
  apply: state !== "unchanged",
  ...more,
})

const CASES: Record<ReviewUseCase, { ariaLabel: string; currentLabel: string; proposedLabel: string; rows: ChangeReviewRow[] }> = {
  configuration: {
    ariaLabel: "Configuration changes",
    currentLabel: "Running",
    proposedLabel: "After saving",
    rows: [
      row("timeout", "Request timeout", "30 s", "60 s", "changed", { editable: true }),
      row("retries", "Retries", "", "3", "new", { editable: true }),
      row("proxy", "Proxy address", "http://proxy.internal:8080", "", "removed", { apply: false, note: "Requests will go out directly." }),
      row("level", "Log level", "info", "info", "unchanged"),
    ],
  },
  synchronization: {
    ariaLabel: "Synchronization conflicts",
    currentLabel: "This device",
    proposedLabel: "Server",
    rows: [
      row("title", "Document title", "Roadmap draft", "Roadmap 2027", "changed", { note: "Edited on both sides." }),
      row("owner", "Owner", "Grace", "Linus", "changed", { apply: false }),
      row("due", "Due date", "", "2027-02-01", "new"),
      row("tags", "Tags", "planning", "planning", "unchanged"),
    ],
  },
  import: {
    ariaLabel: "Profile import",
    currentLabel: "Your profile",
    proposedLabel: "Imported file",
    rows: [
      row("name", "Display name", "A. Lovelace", "Ada Lovelace", "changed", { editable: true }),
      row("job", "Job title", "", "Analyst", "new", { editable: true }),
      row("phone", "Phone", "555 0134", "", "removed", { apply: false, note: "Not in the imported file." }),
      row("email", "Email", "ada@example.com", "ada@example.com", "unchanged"),
    ],
  },
}

type ReviewDemoProps = {
  useCase: ReviewUseCase
  readOnly?: boolean
  /** Other data for the preview route. */
  rows?: ChangeReviewRow[]
}

export function ReviewDemo({ useCase, readOnly, rows: given }: ReviewDemoProps) {
  const data = CASES[useCase]
  const first = given ?? data.rows
  const [rows, setRows] = useState(first)
  const [calls, setCalls] = useState<string[]>([])

  useEffect(() => {
    const arrive = (event: Event) => {
      const { id, proposed, remove } = (event as CustomEvent<{ id: string; proposed?: string; remove?: boolean }>).detail
      setRows((all) => (remove ? all.filter((r) => r.id !== id) : all.map((r) => (r.id === id ? { ...r, proposed: proposed! } : r))))
    }
    window.addEventListener("change-review-demo", arrive)
    return () => window.removeEventListener("change-review-demo", arrive)
  }, [])

  const patch = (call: string, id: string, change: Partial<ChangeReviewRow>) => {
    setCalls((all) => [...all, call])
    setRows((all) => all.map((r) => (r.id === id ? { ...r, ...change } : r)))
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-2">
      <ChangeReview
        ariaLabel={data.ariaLabel}
        currentLabel={data.currentLabel}
        proposedLabel={data.proposedLabel}
        readOnly={readOnly}
        rows={rows}
        onApplyChange={(id, apply) => patch(`${apply ? "select" : "clear"} ${id}`, id, { apply })}
        onApplyAll={(apply) => {
          setCalls((all) => [...all, apply ? "select all" : "clear all"])
          setRows((all) => all.map((r) => (r.state === "unchanged" ? r : { ...r, apply })))
        }}
        onEdit={(id, proposed) => patch(`edit ${id}=${proposed}`, id, { proposed, edited: true })}
        onRestore={(id) => patch(`restore ${id}`, id, { proposed: first.find((r) => r.id === id)!.proposed, edited: false })}
      />
      <p className="px-2 text-sm wrap-anywhere text-muted-foreground" data-testid="review-calls">
        {calls.length === 0 ? "No calls yet" : `Calls: ${calls.join(", ")}`}
      </p>
    </div>
  )
}
