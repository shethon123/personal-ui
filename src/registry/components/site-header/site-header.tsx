import * as React from "react"

import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

export type SiteHeaderProps = {
  title: string
  /** Right-aligned actions (search, theme toggle, buttons). */
  children?: React.ReactNode
}

/**
 * Top bar of a page with a sidebar trigger and a title. Height is 12 spacing units (so it follows density); a
 * layout can override it by setting `--header-height` on an ancestor (dashboard-01's layout does).
 */
export function SiteHeader({ title, children }: SiteHeaderProps) {
  return (
    <header className="flex h-[var(--header-height,calc(var(--spacing)*12))] shrink-0 items-center gap-2 border-b transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-[var(--header-height,calc(var(--spacing)*12))]">
      <div className="flex w-full items-center gap-1 px-4 lg:gap-2 lg:px-6">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mx-2 h-4 data-vertical:self-auto" />
        <h1 className="text-base font-medium">{title}</h1>
        {children && <div className="ml-auto flex items-center gap-2">{children}</div>}
      </div>
    </header>
  )
}
