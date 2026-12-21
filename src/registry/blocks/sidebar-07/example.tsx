import { FolderIcon, HomeIcon } from "lucide-react"

import { IconSidebar, SidebarLayout } from "@/registry/blocks/sidebar-07"

/** Icon-collapsible sidebar with expandable sections, plus a breadcrumb header. */
export function Example() {
  return (
    <SidebarLayout
      breadcrumbs={[{ label: "Home", href: "#" }, { label: "Projects" }]}
      sidebar={
        <IconSidebar
          nav={{
            label: "Navigate",
            items: [
              { title: "Home", icon: <HomeIcon />, isActive: true, items: [{ title: "Overview", url: "#overview" }] },
              { title: "Files", icon: <FolderIcon />, items: [{ title: "Recent", url: "#recent" }, { title: "Shared", url: "#shared" }] },
            ],
          }}
        />
      }
    >
      <p className="text-sm text-muted-foreground">Page content goes here.</p>
    </SidebarLayout>
  )
}
