import type * as React from "react"

/** A single entry in a dropdown menu. */
export type MenuAction = {
  label: string
  icon?: React.ReactNode
  onSelect?: () => void
  variant?: "default" | "destructive"
  /** Render a separator above this item. */
  separatorBefore?: boolean
}
