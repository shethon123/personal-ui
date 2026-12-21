import * as React from "react"

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"

export type SegmentedOption = {
  value: string
  label: string
  icon?: React.ReactNode
  disabled?: boolean
  /** Hide the label and show only the icon (the label stays as the accessible name). */
  iconOnly?: boolean
}

export type SegmentedControlProps = {
  options: SegmentedOption[]
  value: string
  onValueChange: (value: string) => void
  /** Names the group for assistive tech, for example "View mode". */
  ariaLabel: string
  size?: "default" | "sm"
  disabled?: boolean
  /** Stretch to the width of the container, segments sharing it equally. */
  fullWidth?: boolean
  className?: string
}

/** Pick exactly one of a few options (view mode, range, unit). One segment is always selected. */
export function SegmentedControl({ options, value, onValueChange, ariaLabel, size = "default", disabled, fullWidth, className }: SegmentedControlProps) {
  return (
    <ToggleGroup
      aria-label={ariaLabel}
      variant="outline"
      size={size}
      spacing={0}
      value={[value]}
      disabled={disabled}
      // Clicking the selected segment would clear the selection; a segmented control never has none.
      onValueChange={(next) => {
        if (next[0] !== undefined) onValueChange(next[0])
      }}
      className={cn(fullWidth && "w-full", className)}
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} disabled={o.disabled} aria-label={o.iconOnly ? o.label : undefined} title={o.iconOnly ? o.label : undefined} className={cn(fullWidth && "flex-1")}>
          {o.icon}
          {!o.iconOnly && o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
