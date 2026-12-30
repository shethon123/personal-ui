import * as React from "react"
import { MinusIcon, PencilIcon, PlusIcon, Undo2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/registry/components/empty-state/empty-state"

export type ChangeReviewState = "unchanged" | "new" | "changed" | "removed"

export type ChangeReviewRow = {
  id: string
  /** What is compared, for example "Request timeout". Also names the row's controls. */
  label: string
  /** The value now; `""` when there is none. */
  current: string
  /** The value after applying; `""` when there is none. */
  proposed: string
  /** How the two differ. The host decides it; values are not compared here. */
  state: ChangeReviewState
  /** Whether this change is selected to be applied. Ignored on unchanged rows. */
  apply: boolean
  /** Anything to know before deciding, for example where the value comes from. */
  note?: string
  /** The proposed value can be typed over (needs `onEdit`). */
  editable?: boolean
  /** The proposed value was typed by the user; shows the restore button (needs `onRestore`). */
  edited?: boolean
}

export type ChangeReviewProps = {
  rows: ChangeReviewRow[]
  onApplyChange: (id: string, apply: boolean) => void
  /** Select or clear every row that differs. Unchanged rows are not concerned. */
  onApplyAll: (apply: boolean) => void
  /** Called on blur or Enter with the typed value, never per keystroke. */
  onEdit?: (id: string, value: string) => void
  /** Put back the value that was first proposed. The host keeps it. */
  onRestore?: (id: string) => void
  /** Show the review without letting anything be changed. */
  readOnly?: boolean
  /** Names the table for assistive technology. */
  ariaLabel: string
  /** Column heading for what is there now, for example "This device". */
  currentLabel?: string
  /** Column heading for what would replace it, for example "Server". */
  proposedLabel?: string
  /** Shown when there are no rows. */
  emptyMessage?: string
  className?: string
}

const STATES = {
  new: { word: "New", Icon: PlusIcon, tone: "text-success" },
  changed: { word: "Changed", Icon: PencilIcon, tone: "text-info" },
  removed: { word: "Removed", Icon: MinusIcon, tone: "text-destructive" },
}

const value = (text: string) =>
  text || (
    <>
      <span aria-hidden>—</span>
      <span className="sr-only">Not set</span>
    </>
  )

/** The column name in front of a value, where the row is stacked and the headings are hidden. */
const Caption = ({ children }: { children: React.ReactNode }) => (
  <span aria-hidden className="mb-1 hidden text-xs text-muted-foreground @max-xl/review:block">
    {children}
  </span>
)

/**
 * The text box holds what is typed until it is committed, so data that arrives meanwhile does not replace it. Blur and
 * Enter commit, Escape drops. If the box goes away first (the row is gone, the review is closed or turns read-only),
 * what was typed is dropped: nothing is called for a screen that is no longer there.
 */
function ProposedInput({ row, onEdit, onRestore }: { row: ChangeReviewRow } & Required<Pick<ChangeReviewProps, "onEdit">> & Pick<ChangeReviewProps, "onRestore">) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const input = React.useRef<HTMLInputElement>(null)
  const commit = () => {
    if (draft === null) return
    setDraft(null)
    if (draft !== row.proposed) onEdit(row.id, draft)
  }
  return (
    <div className="flex items-center gap-1">
      <Input
        ref={input}
        autoComplete="off"
        aria-label={`${row.label}, proposed value`}
        value={draft ?? row.proposed}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === "Enter") {
            e.preventDefault()
            commit()
          } else if (e.key === "Escape" && draft !== null) {
            // With nothing typed, Escape is left to whatever is around, such as a dialog.
            e.preventDefault()
            e.stopPropagation()
            setDraft(null)
          }
        }}
      />
      {row.edited && onRestore && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Restore ${row.label}`}
          title="Restore the proposed value"
          onClick={() => {
            // The button goes away once restored, so the focus moves to the value it restored.
            input.current?.focus()
            setDraft(null)
            onRestore(row.id)
          }}
        >
          <Undo2Icon />
        </Button>
      )}
    </div>
  )
}

/**
 * Current values beside proposed ones, with a choice per row of what to apply: settings before saving, sync conflicts,
 * imports. Controlled: the host owns the rows and does the applying. When narrow each row is stacked, so nothing is
 * scrolled to sideways. To edit a list of records use `editable-table`; to compare numbers, `metric-comparison`.
 */
export function ChangeReview({
  rows,
  onApplyChange,
  onApplyAll,
  onEdit,
  onRestore,
  readOnly,
  ariaLabel,
  currentLabel = "Current",
  proposedLabel = "Proposed",
  emptyMessage = "Nothing to review.",
  className,
}: ChangeReviewProps) {
  const id = React.useId()
  const changes = rows.filter((r) => r.state !== "unchanged")
  const selected = changes.filter((r) => r.apply).length
  const all = changes.length > 0 && selected === changes.length

  if (rows.length === 0) return <EmptyState title={emptyMessage} className={cn("rounded-lg border", className)} />

  return (
    <div className={cn("@container/review overflow-hidden rounded-lg border", className)}>
      <div className="flex items-center gap-3 border-b bg-muted px-2 py-2 text-sm">
        <Checkbox aria-label="Apply all changes" checked={all} indeterminate={selected > 0 && !all} disabled={readOnly || changes.length === 0} onCheckedChange={(checked) => onApplyAll(checked)} />
        <span className="font-medium tabular-nums">
          {changes.length} {changes.length === 1 ? "change" : "changes"} · {selected} selected
        </span>
      </div>
      {/* The roles are spelled out because `display: block` and `grid` can drop them in the stacked layout. */}
      <Table role="table" aria-label={ariaLabel} className="table-fixed @max-xl/review:block">
        <TableHeader role="rowgroup" className="@max-xl/review:sr-only">
          <TableRow role="row">
            <TableHead role="columnheader" className="w-9">
              <span className="sr-only">Apply</span>
            </TableHead>
            <TableHead role="columnheader" className="w-1/5">
              Item
            </TableHead>
            <TableHead role="columnheader" className="whitespace-normal">
              {currentLabel}
            </TableHead>
            <TableHead role="columnheader" className="whitespace-normal">
              {proposedLabel}
            </TableHead>
            <TableHead role="columnheader" className="w-28">
              State
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody role="rowgroup" className="@max-xl/review:block">
          {rows.map((row, index) => {
            const state = row.state === "unchanged" ? null : STATES[row.state]
            // Not from the row's id: a space in it would split what aria-describedby points at.
            const noteId = `${id}-${index}-note`
            return (
              <TableRow
                key={row.id}
                role="row"
                data-state-kind={row.state}
                className={cn("@max-xl/review:grid @max-xl/review:grid-cols-[2.25rem_minmax(0,1fr)_auto] @max-xl/review:py-2", !state && "text-muted-foreground")}
              >
                <TableCell role="cell" className="py-3 align-top @max-xl/review:row-span-3 @max-xl/review:py-1">
                  {state && (
                    <Checkbox
                      aria-label={`Apply ${row.label}`}
                      aria-describedby={row.note ? noteId : undefined}
                      checked={row.apply}
                      disabled={readOnly}
                      onCheckedChange={(checked) => onApplyChange(row.id, checked)}
                    />
                  )}
                </TableCell>
                <TableHead role="rowheader" scope="row" className={cn("h-auto py-3 align-top wrap-anywhere whitespace-normal @max-xl/review:py-1", !state && "font-normal text-muted-foreground")}>
                  {row.label}
                  {row.note && (
                    <span id={noteId} className="mt-1 block text-xs font-normal text-muted-foreground">
                      {row.note}
                    </span>
                  )}
                </TableHead>
                <TableCell role="cell" className="py-3 align-top wrap-anywhere whitespace-normal @max-xl/review:col-span-2 @max-xl/review:col-start-2 @max-xl/review:row-start-2 @max-xl/review:py-1">
                  <Caption>{currentLabel}</Caption>
                  {value(row.current)}
                </TableCell>
                <TableCell role="cell" className="py-2 align-top wrap-anywhere whitespace-normal @max-xl/review:col-span-2 @max-xl/review:col-start-2 @max-xl/review:row-start-3 @max-xl/review:py-1">
                  <Caption>{proposedLabel}</Caption>
                  {row.editable && onEdit && !readOnly ? <ProposedInput row={row} onEdit={onEdit} onRestore={onRestore} /> : <div className="py-1">{value(row.proposed)}</div>}
                </TableCell>
                <TableCell role="cell" className="py-3 align-top @max-xl/review:col-start-3 @max-xl/review:row-start-1 @max-xl/review:py-1">
                  {state ? (
                    <span className="flex items-center gap-1.5">
                      <state.Icon aria-hidden className={cn("size-4 shrink-0", state.tone)} />
                      {state.word}
                    </span>
                  ) : (
                    <span className="sr-only">Unchanged</span>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
