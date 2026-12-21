import { Sidebar, SidebarFooter, SidebarProvider } from "@/components/ui/sidebar"
import { NavUser } from "@/registry/components/nav-user/nav-user"

/** Current user with an account menu; use in a sidebar footer. */
export function Example() {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarFooter>
          <NavUser user={{ name: "Ada Lovelace", email: "ada@example.com" }} menuActions={[{ label: "Account" }, { label: "Sign out", separatorBefore: true }]} />
        </SidebarFooter>
      </Sidebar>
    </SidebarProvider>
  )
}
