import { SidebarProvider } from "@/components/ui/sidebar"
import { SiteHeader } from "@/registry/components/site-header/site-header"

/** Header bar with the sidebar trigger; must sit inside a SidebarProvider. */
export function Example() {
  return (
    <SidebarProvider>
      <SiteHeader title="Overview" />
    </SidebarProvider>
  )
}
