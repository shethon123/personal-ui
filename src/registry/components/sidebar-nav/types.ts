import type * as React from "react"

/** A navigation entry. Provide `url` for links or `onSelect` for in-app handlers. */
export type NavItem = {
  title: string
  icon?: React.ReactNode
  url?: string
  isActive?: boolean
  onSelect?: () => void
}
