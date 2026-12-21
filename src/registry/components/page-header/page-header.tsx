import * as React from "react"

import { cn } from "@/lib/utils"

export type PageHeaderProps = {
  title: string
  description?: string
  /** `page` is the title of a screen; `section` heads a group inside a screen and is smaller. */
  variant?: "page" | "section"
  /** Small text next to the title (a count, a status badge). */
  meta?: React.ReactNode
  /** Right-aligned buttons. They wrap under the title on narrow widths. */
  actions?: React.ReactNode
  /** Page variant only: a breadcrumb above the title. */
  breadcrumb?: React.ReactNode
  /** Page variant only: tabs or a segmented control below the title. */
  tabs?: React.ReactNode
  /** Heading level to render. Default: 1 for `page`, 2 for `section`. */
  level?: 1 | 2 | 3
  className?: string
}

/** Title block for a screen or a section: title, description, meta, actions, and (for pages) breadcrumb and tabs. */
export function PageHeader({ title, description, variant = "page", meta, actions, breadcrumb, tabs, level, className }: PageHeaderProps) {
  const Heading = `h${level ?? (variant === "page" ? 1 : 2)}` as "h1" | "h2" | "h3"
  const isPage = variant === "page"
  return (
    <header className={cn("flex flex-col gap-2", className)}>
      {isPage && breadcrumb}
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-center gap-2">
            <Heading className={cn("truncate font-semibold", isPage ? "text-lg" : "text-base")}>{title}</Heading>
            {meta && <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">{meta}</span>}
          </div>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {isPage && tabs}
    </header>
  )
}
