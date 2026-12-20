import * as React from "react"

import { cn } from "@/lib/utils"

export type WorkspacePaneProps = {
  title: string
  /** Right-aligned header controls. */
  actions?: React.ReactNode
  children: React.ReactNode
  className?: string
  /** Class for the scrolling body (for example to remove padding). */
  bodyClassName?: string
}

/** A titled, scrollable pane. Use it as `primary` or `secondary` content of `WorkspaceSplit`. */
export function WorkspacePane({ title, actions, children, className, bodyClassName }: WorkspacePaneProps) {
  const titleId = React.useId()
  return (
    <section aria-labelledby={titleId} className={cn("flex h-full min-h-0 flex-col bg-background", className)}>
      <header className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
        <h2 id={titleId} className="truncate text-sm font-medium">
          {title}
        </h2>
        {actions && <div className="ml-auto flex items-center gap-1">{actions}</div>}
      </header>
      <div className={cn("min-h-0 flex-1 overflow-auto p-3", bodyClassName)}>{children}</div>
    </section>
  )
}
