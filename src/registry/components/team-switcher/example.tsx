import { BuildingIcon } from "lucide-react"

import { Sidebar, SidebarHeader, SidebarProvider } from "@/components/ui/sidebar"
import { TeamSwitcher } from "@/registry/components/team-switcher/team-switcher"

/** Switch workspace from the sidebar header. */
export function Example() {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <TeamSwitcher teams={[{ id: "acme", name: "Acme", logo: <BuildingIcon />, description: "Team" }, { id: "home", name: "Personal", logo: <BuildingIcon /> }]} />
        </SidebarHeader>
      </Sidebar>
    </SidebarProvider>
  )
}
