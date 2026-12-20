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

export type Team = {
  id: string
  name: string
  logo: React.ReactNode
  /** Secondary line, such as a plan or role. */
  description?: string
}

export type Breadcrumb = {
  label: string
  href?: string
}
