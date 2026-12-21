import { ArrowDownWideNarrowIcon, ArrowUpNarrowWideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export type SortOption = { value: string; label: string }
export type SortDirection = "asc" | "desc"
export type SortState = { key: string; direction: SortDirection }

export type SortSelectorProps = {
  options: SortOption[]
  value: SortState
  onValueChange: (value: SortState) => void
  /** Shown before the field. Default "Sort by". */
  label?: string
  /** Names for the two directions, for example `{ asc: "A to Z", desc: "Z to A" }` or `{ asc: "Oldest first", desc: "Newest first" }`. */
  directionLabels?: { asc: string; desc: string }
  disabled?: boolean
  size?: "default" | "sm"
  className?: string
}

/** Choose what to sort by and flip the direction. Applies nothing itself: the list or table does the sorting. */
export function SortSelector({ options, value, onValueChange, label = "Sort by", directionLabels = { asc: "Ascending", desc: "Descending" }, disabled, size = "sm", className }: SortSelectorProps) {
  const next: SortDirection = value.direction === "asc" ? "desc" : "asc"
  const Icon = value.direction === "asc" ? ArrowUpNarrowWideIcon : ArrowDownWideNarrowIcon
  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <span className="text-xs whitespace-nowrap text-muted-foreground">{label}</span>
      <Select
        value={value.key}
        onValueChange={(key) => {
          if (key !== null) onValueChange({ ...value, key })
        }}
        items={options}
        disabled={disabled}
      >
        <SelectTrigger size={size} className="w-auto min-w-32" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        type="button"
        variant="outline"
        size={size === "sm" ? "icon-sm" : "icon"}
        disabled={disabled}
        aria-label={`${directionLabels[value.direction]}. Switch to ${directionLabels[next]}`}
        title={directionLabels[value.direction]}
        onClick={() => onValueChange({ ...value, direction: next })}
      >
        <Icon />
      </Button>
    </div>
  )
}
