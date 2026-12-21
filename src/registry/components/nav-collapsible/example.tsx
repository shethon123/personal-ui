import { Sidebar, SidebarContent, SidebarProvider } from "@/components/ui/sidebar"
import { NavCollapsible } from "@/registry/components/nav-collapsible/nav-collapsible"

/** Nested navigation that expands in place. */
export function Example() {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarContent>
          <NavCollapsible label="Settings" items={[{ title: "General", isActive: true, items: [{ title: "Profile" }, { title: "Billing" }] }]} />
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>
  )
}
