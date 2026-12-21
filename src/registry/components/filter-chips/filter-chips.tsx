import { XIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type FilterChip = {
  id: string
  /** What is filtered, for example "Status". */
  label: string
  /** The chosen value, for example "Active". */
  value?: string
}

export type FilterChipsProps = {
  chips: FilterChip[]
  onRemove: (id: string) => void
  /** Shows "Clear all" when there are two or more chips. */
  onClearAll?: () => void
  className?: string
}

/** The active filters as removable chips, shown under a search or filter bar. Renders nothing when there are none. */
export function FilterChips({ chips, onRemove, onClearAll, className }: FilterChipsProps) {
  if (chips.length === 0) return null
  return (
    <ul aria-label="Active filters" className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {chips.map((c) => (
        <li key={c.id}>
          <Badge variant="secondary" className="h-6 gap-1 pr-1 font-normal">
            <span className="text-muted-foreground">{c.label}</span>
            {c.value && <span className="font-medium">{c.value}</span>}
            <button type="button" aria-label={`Remove filter ${c.label}${c.value ? `: ${c.value}` : ""}`} className="rounded-sm p-0.5 hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" onClick={() => onRemove(c.id)}>
              <XIcon className="size-3" />
            </button>
          </Badge>
        </li>
      ))}
      {onClearAll && chips.length > 1 && (
        <li>
          <Button type="button" variant="ghost" size="xs" onClick={onClearAll}>
            Clear all
          </Button>
        </li>
      )}
    </ul>
  )
}
