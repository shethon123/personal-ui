import type * as React from "react"

export type Team = {
  id: string
  name: string
  logo: React.ReactNode
  /** Secondary line, such as a plan or role. */
  description?: string
}
