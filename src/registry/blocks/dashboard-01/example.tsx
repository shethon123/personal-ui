import { LayoutDashboardIcon, SettingsIcon } from "lucide-react"

import { AppSidebar, DashboardLayout, SectionCards, SiteHeader } from "@/registry/blocks/dashboard-01"

/** Dashboard shell: sidebar, header and a row of metric cards. Replace the arrays with your data. */
export function Example() {
  return (
    <DashboardLayout
      sidebar={
        <AppSidebar
          brand={{ name: "My app" }}
          navMain={[
            { title: "Overview", icon: <LayoutDashboardIcon />, isActive: true, url: "#overview" },
            { title: "Settings", icon: <SettingsIcon />, url: "#settings" },
          ]}
        />
      }
      header={<SiteHeader title="Overview" />}
    >
      <SectionCards
        metrics={[
          { id: "users", label: "Users", value: "1,204", delta: "+4%", trend: "up", headline: "Growing", detail: "Last 30 days" },
          { id: "errors", label: "Errors", value: "12", delta: "-8%", trend: "down", headline: "Fewer errors", detail: "Last 30 days" },
        ]}
      />
    </DashboardLayout>
  )
}
