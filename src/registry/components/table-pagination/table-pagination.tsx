import type * as React from "react"
import { ChevronLeftIcon, ChevronRightIcon, ChevronsLeftIcon, ChevronsRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"

export type TablePaginationProps = {
  /** Current page, starting at 1. */
  page: number
  pageSize: number
  /** Total rows across all pages. */
  total: number
  onPageChange: (page: number) => void
  /** Provide to show a rows-per-page selector. */
  onPageSizeChange?: (pageSize: number) => void
  pageSizeOptions?: number[]
  /** Disables every control while a page is being fetched. */
  loading?: boolean
  className?: string
}

const fmt = new Intl.NumberFormat()

/** Footer for a paged table: range summary, rows-per-page and first, previous, next, last. */
export function TablePagination({ page, pageSize, total, onPageChange, onPageSizeChange, pageSizeOptions = [10, 25, 50, 100], loading, className }: TablePaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(Math.max(1, page), pages)
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1
  const to = Math.min(total, current * pageSize)
  const nav = (label: string, target: number, disabled: boolean, icon: React.ReactNode) => (
    <Button type="button" variant="outline" size="icon" aria-label={label} title={label} disabled={loading || disabled} onClick={() => onPageChange(target)}>
      {icon}
    </Button>
  )
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm", className)}>
      <span className="text-muted-foreground tabular-nums" aria-live="polite">
        {total === 0 ? "No rows" : `${fmt.format(from)}–${fmt.format(to)} of ${fmt.format(total)}`}
      </span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {onPageSizeChange && (
          <div className="flex items-center gap-2">
            <span className="whitespace-nowrap text-muted-foreground">Rows per page</span>
            <Select
              value={String(pageSize)}
              onValueChange={(v) => {
                if (v !== null) onPageSizeChange(Number(v))
              }}
              items={pageSizeOptions.map((n) => ({ label: String(n), value: String(n) }))}
              disabled={loading}
            >
              <SelectTrigger size="sm" className="w-auto min-w-16" aria-label="Rows per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          Page {fmt.format(current)} of {fmt.format(pages)}
        </span>
        <div className="flex items-center gap-1">
          {nav("First page", 1, current <= 1, <ChevronsLeftIcon />)}
          {nav("Previous page", current - 1, current <= 1, <ChevronLeftIcon />)}
          {nav("Next page", current + 1, current >= pages, <ChevronRightIcon />)}
          {nav("Last page", pages, current >= pages, <ChevronsRightIcon />)}
        </div>
      </div>
    </div>
  )
}
