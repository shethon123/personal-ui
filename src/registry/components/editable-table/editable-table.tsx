import * as React from "react"
import { PlusIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { FieldError } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

/** What is typed stays text; the host turns it into numbers and dates when it saves. */
export type EditableTableRow = { id: string }

export type EditableCellProps = {
  value: string
  onValueChange: (value: string) => void
  /** Accessible name: the column and the row, for example "Task, row 2". */
  ariaLabel: string
  error?: string
  disabled?: boolean
}

export type EditableTableColumn<T extends EditableTableRow> = {
  /** The field of the row this column edits. */
  id: Exclude<keyof T, "id"> & string
  label: string
  align?: "left" | "right"
  /** Tailwind width classes, for example `w-32 min-w-24`. */
  width?: string
  /** In a narrow table, where each row becomes a small form: take the whole width instead of half. */
  wide?: boolean
  placeholder?: string
  inputMode?: "text" | "decimal" | "numeric" | "email" | "tel" | "url"
  maxLength?: number
  /** Another control instead of the text box, for example a date field or a select. It shows `error` itself. */
  render?: (cell: EditableCellProps) => React.ReactNode
}

export type EditableTableProps<T extends EditableTableRow> = {
  rows: T[]
  columns: EditableTableColumn<T>[]
  onRowsChange: (rows: T[]) => void
  /** A new, empty row with its own `id`. */
  createRow: () => T
  /** Names the table for assistive technology. */
  ariaLabel: string
  /** What one row is called, for "Add row" and "Remove row 2". */
  rowName?: string
  /** Message for a field that needs correcting. */
  getError?: (row: T, columnId: EditableTableColumn<T>["id"]) => string | undefined
  /** Rows that cannot be removed below this number. */
  minRows?: number
  /** Summary under the rows, for example a total. */
  footer?: React.ReactNode
  /** Shown when there are no rows. */
  emptyMessage?: string
  disabled?: boolean
  className?: string
}

/**
 * Table whose cells are edited in place, with rows added and removed. Adding goes to the first field of the new row;
 * removing goes to the next row's button. When the table is narrow each row becomes a small form with its own labels, so
 * nothing has to be scrolled to sideways. For plain name and value pairs use `key-value-editor`.
 */
export function EditableTable<T extends EditableTableRow>({
  rows,
  columns,
  onRowsChange,
  createRow,
  ariaLabel,
  rowName = "row",
  getError,
  minRows = 0,
  footer,
  emptyMessage = "Nothing here yet.",
  disabled,
  className,
}: EditableTableProps<T>) {
  const root = React.useRef<HTMLDivElement>(null)
  const id = React.useId()
  /** Where the focus goes once the changed rows are drawn: a new row, a row's remove button, or the add button. */
  const goTo = React.useRef<{ added: string } | { removed: string | undefined } | null>(null)
  React.useEffect(() => {
    const target = goTo.current
    if (!target) return
    goTo.current = null
    const rowOf = (rowId: string | undefined) => [...(root.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])].find((r) => r.dataset.row === rowId)
    const element = "added" in target ? rowOf(target.added)?.querySelector<HTMLElement>("input, select, textarea, button") : rowOf(target.removed)?.querySelector<HTMLElement>("[data-remove]:not(:disabled)")
    ;(element ?? root.current?.querySelector<HTMLElement>("[data-add]"))?.focus()
  }, [rows])

  const add = () => {
    const row = createRow()
    goTo.current = { added: row.id }
    onRowsChange([...rows, row])
  }
  const remove = (index: number) => {
    goTo.current = { removed: (rows[index + 1] ?? rows[index - 1])?.id }
    onRowsChange(rows.filter((_, i) => i !== index))
  }
  const set = (rowId: string, field: string, value: string) => onRowsChange(rows.map((r) => (r.id === rowId ? { ...r, [field]: value } : r)))

  return (
    <div ref={root} className={cn("flex flex-col gap-3", className)}>
      <div className="@container/editable overflow-hidden rounded-lg border">
        <Table aria-label={ariaLabel} className="@max-xl/editable:block">
          <TableHeader className="bg-muted @max-xl/editable:sr-only">
            <TableRow>
              {columns.map((c) => (
                <TableHead key={c.id} className={cn(c.width, c.align === "right" && "text-right")}>
                  {c.label}
                </TableHead>
              ))}
              <TableHead className="w-12">
                <span className="sr-only">Remove</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="@max-xl/editable:block">
            {rows.length === 0 && (
              <TableRow className="@max-xl/editable:block">
                <TableCell colSpan={columns.length + 1} className="h-16 text-center text-muted-foreground @max-xl/editable:block @max-xl/editable:content-center">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row, index) => (
              <TableRow key={row.id} data-row={row.id} className="@max-xl/editable:grid @max-xl/editable:grid-cols-2 @max-xl/editable:py-2">
                {columns.map((c) => {
                  const error = getError?.(row, c.id)
                  const errorId = `${id}-${row.id}-${c.id}`
                  const cell: EditableCellProps = {
                    value: String(row[c.id] ?? ""),
                    onValueChange: (value) => set(row.id, c.id, value),
                    ariaLabel: `${c.label}, ${rowName} ${index + 1}`,
                    error,
                    disabled,
                  }
                  return (
                    <TableCell key={c.id} className={cn("align-top whitespace-normal", c.wide && "@max-xl/editable:col-span-2")}>
                      <span aria-hidden className="mb-1 hidden text-xs text-muted-foreground @max-xl/editable:block">
                        {c.label}
                      </span>
                      {c.render ? (
                        c.render(cell)
                      ) : (
                        <>
                          <Input
                            autoComplete="off"
                            aria-label={cell.ariaLabel}
                            aria-invalid={error ? true : undefined}
                            aria-describedby={error ? errorId : undefined}
                            className={c.align === "right" ? "text-right tabular-nums" : undefined}
                            placeholder={c.placeholder}
                            inputMode={c.inputMode}
                            maxLength={c.maxLength}
                            disabled={disabled}
                            value={cell.value}
                            onChange={(e) => cell.onValueChange(e.target.value)}
                          />
                          {error && (
                            <FieldError id={errorId} className="mt-1 text-xs">
                              {error}
                            </FieldError>
                          )}
                        </>
                      )}
                    </TableCell>
                  )
                })}
                <TableCell className="align-top @max-xl/editable:col-start-2 @max-xl/editable:self-end @max-xl/editable:text-right">
                  <Button type="button" variant="ghost" size="icon" data-remove aria-label={`Remove ${rowName} ${index + 1}`} disabled={disabled || rows.length <= minRows} onClick={() => remove(index)}>
                    <Trash2Icon />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
          {footer && (
            <TableFooter className="@max-xl/editable:block">
              <TableRow className="@max-xl/editable:block">
                <TableCell colSpan={columns.length + 1} className="@max-xl/editable:block">
                  {footer}
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
      <Button type="button" variant="outline" size="sm" data-add className="self-start" disabled={disabled} onClick={add}>
        <PlusIcon data-icon="inline-start" /> Add {rowName}
      </Button>
    </div>
  )
}
