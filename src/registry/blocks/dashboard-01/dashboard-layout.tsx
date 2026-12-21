import * as React from "react"

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"

export type DashboardLayoutProps = {
  /** An `AppSidebar` (or any `Sidebar`). */
  sidebar: React.ReactNode
  /** A `SiteHeader`. */
  header: React.ReactNode
  children: React.ReactNode
  /** Start with the sidebar open (default) or collapsed. Pair with `collapsible="icon"` on the sidebar. */
  defaultSidebarOpen?: boolean
}

/**
 * Page shell for dashboard-01: sidebar + inset content area.
 * Provides the `main` container-query scope and the `--header-height` token
 * that the block's components depend on.
 */
export function DashboardLayout({ sidebar, header, children, defaultSidebarOpen = true }: DashboardLayoutProps) {
  return (
    <SidebarProvider
      defaultOpen={defaultSidebarOpen}
      style={
        {
          "--sidebar-width": "18rem", // fixed: does not scale with density
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      {sidebar}
      <SidebarInset>
        {header}
        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">{children}</div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
