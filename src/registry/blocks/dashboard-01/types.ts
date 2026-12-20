import type * as React from "react"

/** A single entry in a dropdown menu rendered by a dashboard-01 component. */
export type MenuAction = {
  label: string
  icon?: React.ReactNode
  onSelect?: () => void
  variant?: "default" | "destructive"
  /** Render a separator above this item. */
  separatorBefore?: boolean
}

/** A navigation entry. Provide `url` for links or `onSelect` for in-app handlers. */
export type NavItem = {
  title: string
  icon?: React.ReactNode
  url?: string
  isActive?: boolean
  onSelect?: () => void
}
