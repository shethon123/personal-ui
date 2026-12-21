import { HomeIcon, SettingsIcon } from "lucide-react"

import { Sidebar, SidebarContent, SidebarProvider } from "@/components/ui/sidebar"
import { NavMain } from "@/registry/components/sidebar-nav/nav-main"

/** Navigation entries with an active state; use inside a Sidebar. */
export function Example() {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarContent>
          <NavMain items={[{ title: "Home", icon: <HomeIcon />, isActive: true }, { title: "Settings", icon: <SettingsIcon /> }]} />
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>
  )
}
