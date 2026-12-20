import * as React from "react"

import { cn } from "@/lib/utils"

export type EmptyStateProps = {
  title: string
  description?: string
  icon?: React.ReactNode
  /** Primary action(s), typically a `Button`. */
  children?: React.ReactNode
  className?: string
}

/** Centered message for "nothing here yet" and "no matches" situations. */
export function EmptyState({ title, description, icon, children, className }: EmptyStateProps) {
  return (
    <div
      data-slot="empty-state"
      className={cn("flex flex-col items-center justify-center gap-3 px-6 py-12 text-center", className)}
    >
      {icon && (
        <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground [&_svg]:size-5">
          {icon}
        </div>
      )}
      <div className="flex max-w-sm flex-col gap-1">
        <h3 className="text-sm font-medium">{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex items-center gap-2">{children}</div>}
    </div>
  )
}
