import * as React from "react"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar"
import { NavDocuments, type NavDocumentsProps } from "@/registry/components/nav-documents/nav-documents"
import { NavUser, type NavUserProps } from "@/registry/components/nav-user/nav-user"
import { NavCollapsible, type NavCollapsibleProps } from "@/registry/components/nav-collapsible/nav-collapsible"
import { TeamSwitcher, type TeamSwitcherProps } from "@/registry/components/team-switcher/team-switcher"

export type IconSidebarProps = {
  teams?: TeamSwitcherProps
  nav: NavCollapsibleProps
  /** Secondary list (projects, documents...). Hidden when the sidebar is collapsed to icons. */
  secondary?: NavDocumentsProps
  user?: NavUserProps
} & Omit<React.ComponentProps<typeof Sidebar>, "children">

/** Sidebar that collapses to an icon rail. */
export function IconSidebar({ teams, nav, secondary, user, ...props }: IconSidebarProps) {
  return (
    <Sidebar collapsible="icon" {...props}>
      {teams && (
        <SidebarHeader>
          <TeamSwitcher {...teams} />
        </SidebarHeader>
      )}
      <SidebarContent>
        <NavCollapsible {...nav} />
        {secondary && <NavDocuments {...secondary} />}
      </SidebarContent>
      {user && (
        <SidebarFooter>
          <NavUser {...user} />
        </SidebarFooter>
      )}
      <SidebarRail />
    </Sidebar>
  )
}
