import { Columns3Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

export type ColumnOption = {
  id: string
  label: string
  /** Cannot be hidden (for example the name column). */
  locked?: boolean
}

export type ColumnVisibilityProps = {
  columns: ColumnOption[]
  /** Ids of the columns that are hidden. */
  hidden: string[]
  onHiddenChange: (hidden: string[]) => void
  label?: string
  disabled?: boolean
  size?: "default" | "sm"
}

/** Menu of checkboxes to show or hide table columns. The menu stays open while you toggle. */
export function ColumnVisibility({ columns, hidden, onHiddenChange, label = "Columns", disabled, size = "sm" }: ColumnVisibilityProps) {
  const shown = columns.filter((c) => !hidden.includes(c.id)).length
  const toggle = (id: string, visible: boolean) => onHiddenChange(visible ? hidden.filter((h) => h !== id) : [...hidden, id])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size={size} disabled={disabled} />}>
        <Columns3Icon data-icon="inline-start" />
        {label}
        <span className="text-muted-foreground tabular-nums">
          {shown}/{columns.length}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Show columns</DropdownMenuLabel>
          {columns.map((c) => (
            <DropdownMenuCheckboxItem key={c.id} checked={!hidden.includes(c.id)} disabled={c.locked} closeOnClick={false} onCheckedChange={(v) => toggle(c.id, v)}>
              {c.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <div className="px-1 pb-1">
          <Button type="button" variant="ghost" size="sm" className="w-full justify-start" disabled={hidden.length === 0} onClick={() => onHiddenChange([])}>
            Show all
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
