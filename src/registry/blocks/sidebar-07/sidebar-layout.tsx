import * as React from "react"

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import type { Breadcrumb as BreadcrumbEntry } from "./sidebar-07-types"

export type SidebarLayoutProps = {
  /** An `IconSidebar` (or any `Sidebar`). */
  sidebar: React.ReactNode
  /** Trail shown in the header; the last entry is the current page. */
  breadcrumbs?: BreadcrumbEntry[]
  /** Right-aligned header actions. */
  headerActions?: React.ReactNode
  children: React.ReactNode
}

/** Page shell for sidebar-07: sidebar + inset with a breadcrumb header. */
export function SidebarLayout({ sidebar, breadcrumbs = [], headerActions, children }: SidebarLayoutProps) {
  return (
    <SidebarProvider>
      {sidebar}
      <SidebarInset>
        <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex flex-1 items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
            <Separator orientation="vertical" className="mr-2 data-vertical:h-4 data-vertical:self-auto" />
            {breadcrumbs.length > 0 && (
              <Breadcrumb>
                <BreadcrumbList>
                  {breadcrumbs.map((crumb, i) => {
                    const last = i === breadcrumbs.length - 1
                    return (
                      <React.Fragment key={`${crumb.label}-${i}`}>
                        <BreadcrumbItem className={last ? undefined : "hidden md:block"}>
                          {last ? (
                            <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                          ) : (
                            <BreadcrumbLink href={crumb.href ?? "#"}>{crumb.label}</BreadcrumbLink>
                          )}
                        </BreadcrumbItem>
                        {!last && <BreadcrumbSeparator className="hidden md:block" />}
                      </React.Fragment>
                    )
                  })}
                </BreadcrumbList>
              </Breadcrumb>
            )}
            {headerActions && <div className="ml-auto flex items-center gap-2">{headerActions}</div>}
          </div>
        </header>
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
