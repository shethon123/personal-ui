import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type SortDirection = "ascending" | "descending"

export type SortableHeaderProps = {
  label: string
  /** How the data is sorted by this column now; `none` when it is sorted by another one. */
  direction: SortDirection | "none"
  onSort: (direction: SortDirection) => void
  /** The direction of the first press. Dates and amounts are often most useful `descending`. Later presses alternate. */
  firstDirection?: SortDirection
  disabled?: boolean
  className?: string
}

const ICON = { none: ChevronsUpDownIcon, ascending: ArrowUpIcon, descending: ArrowDownIcon }

/**
 * Column heading that sorts by its column. The host sorts the data, and sets `aria-sort` on the header cell to the same
 * `direction` (`ariaSort` in `data-table`), which is how a screen reader tells it.
 */
export function SortableHeader({ label, direction, onSort, firstDirection = "ascending", disabled, className }: SortableHeaderProps) {
  const Icon = ICON[direction]
  const next = direction === "none" ? firstDirection : direction === "ascending" ? "descending" : "ascending"
  return (
    // The negative margin lines the label up with the cells below it.
    <Button type="button" variant="ghost" size="sm" disabled={disabled} className={cn("-mx-2 px-2", className)} onClick={() => onSort(next)}>
      {label}
      <Icon aria-hidden className={direction === "none" ? "text-muted-foreground" : undefined} />
    </Button>
  )
}
