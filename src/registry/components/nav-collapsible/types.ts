import type * as React from "react"

export type NavSubItem = {
  title: string
  url?: string
  isActive?: boolean
  onSelect?: () => void
}

/** A top-level entry that expands to reveal sub-items. */
export type NavGroupItem = {
  title: string
  icon?: React.ReactNode
  /** Starts expanded. */
  isActive?: boolean
  items?: NavSubItem[]
}
