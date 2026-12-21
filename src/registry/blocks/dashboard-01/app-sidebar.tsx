import * as React from "react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { NavDocuments, type NavDocumentsProps } from "@/registry/components/nav-documents/nav-documents"
import { NavMain, type NavMainProps } from "@/registry/components/sidebar-nav/nav-main"
import { NavSecondary } from "@/registry/components/sidebar-nav/nav-secondary"
import { NavUser, type NavUserProps } from "@/registry/components/nav-user/nav-user"
import type { NavItem } from "./dashboard-01-types"

export type AppSidebarProps = {
  brand: { name: string; icon?: React.ReactNode; href?: string }
  navMain: NavItem[]
  primaryAction?: NavMainProps["primaryAction"]
  secondaryAction?: NavMainProps["secondaryAction"]
  documents?: Omit<NavDocumentsProps, "items"> & { items: NavDocumentsProps["items"] }
  navSecondary?: NavItem[]
  user?: NavUserProps
  /** Taller rows and wider gaps in the navigation lists. */
  spacious?: boolean
} & Omit<React.ComponentProps<typeof Sidebar>, "children">

export function AppSidebar({
  brand,
  navMain,
  primaryAction,
  secondaryAction,
  documents,
  navSecondary,
  user,
  spacious = false,
  ...props
}: AppSidebarProps) {
  return (
    <Sidebar collapsible="offcanvas" variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5!"
              render={<a href={brand.href ?? "#"} />}
            >
              {brand.icon}
              <span className="text-base font-semibold">{brand.name}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} primaryAction={primaryAction} secondaryAction={secondaryAction} spacious={spacious} />
        {documents && <NavDocuments {...documents} />}
        {navSecondary && <NavSecondary items={navSecondary} className="mt-auto" spacious={spacious} />}
      </SidebarContent>
      {user && (
        <SidebarFooter>
          <NavUser {...user} />
        </SidebarFooter>
      )}
    </Sidebar>
  )
}
