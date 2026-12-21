import { Sidebar, SidebarContent, SidebarProvider } from "@/components/ui/sidebar"
import { NavDocuments } from "@/registry/components/nav-documents/nav-documents"

/** Recent or pinned items with a per-row menu. */
export function Example() {
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarContent>
          <NavDocuments label="Recent" items={[{ id: "1", name: "Quarterly report", actions: [{ label: "Rename" }, { label: "Delete", variant: "destructive" }] }]} />
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>
  )
}
