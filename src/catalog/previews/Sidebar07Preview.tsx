import { useState } from "react"
import {
  AudioLinesIcon,
  BookOpenIcon,
  BotIcon,
  CircleUserRoundIcon,
  FolderIcon,
  FrameIcon,
  GalleryVerticalEndIcon,
  LogOutIcon,
  MapIcon,
  PieChartIcon,
  Settings2Icon,
  ShareIcon,
  TerminalIcon,
  TerminalSquareIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { IconSidebar, SidebarLayout, type NavGroupItem, type Team } from "@/registry/blocks/sidebar-07"
import { navGroups, projectNames } from "@/catalog/mock/sidebar-07"
import { ThemeToggle } from "@/catalog/ThemeToggle"

const teams: Team[] = [
  { id: "a", name: "Workspace A", description: "Enterprise", logo: <GalleryVerticalEndIcon /> },
  { id: "b", name: "Workspace B", description: "Startup", logo: <AudioLinesIcon /> },
  { id: "c", name: "Workspace C", description: "Free", logo: <TerminalIcon /> },
]

const icons = [<TerminalSquareIcon key="t" />, <BotIcon key="b" />, <BookOpenIcon key="o" />, <Settings2Icon key="s" />]
const projectIcons = [<FrameIcon key="f" />, <PieChartIcon key="p" />, <MapIcon key="m" />]

export function Sidebar07Preview() {
  const [current, setCurrent] = useState("Overview")

  const nav: NavGroupItem[] = navGroups.map((group, i) => ({
    ...group,
    icon: icons[i],
    items: group.items?.map((item) => ({
      ...item,
      isActive: item.title === current,
      onSelect: () => setCurrent(item.title),
    })),
  }))

  return (
    <SidebarLayout
      sidebar={
        <IconSidebar
          teams={{ teams, onChange: (t) => toast(`Switched to ${t.name}`), onAdd: () => toast("Add team") }}
          nav={{ label: "Platform", items: nav }}
          secondary={{
            label: "Projects",
            items: projectNames.map((name, i) => ({
              id: name,
              name,
              icon: projectIcons[i],
              actions: [
                { label: "View", icon: <FolderIcon /> },
                { label: "Share", icon: <ShareIcon /> },
                { label: "Delete", icon: <Trash2Icon />, variant: "destructive", separatorBefore: true },
              ],
            })),
            onMore: () => toast("More projects"),
          }}
          user={{
            user: { name: "Jane Doe", email: "jane@example.com" },
            menuActions: [
              { label: "Account", icon: <CircleUserRoundIcon /> },
              { label: "Log out", icon: <LogOutIcon />, separatorBefore: true },
            ],
          }}
        />
      }
      breadcrumbs={[{ label: "Platform", href: "#sidebar-07" }, { label: current }]}
      headerActions={<ThemeToggle />}
    >
      <div className="grid auto-rows-min gap-4 md:grid-cols-3">
        {["One", "Two", "Three"].map((n) => (
          <Card key={n}>
            <CardHeader>
              <CardTitle>Panel {n}</CardTitle>
              <CardDescription>Placeholder content for {current}</CardDescription>
            </CardHeader>
            <CardContent className="aspect-video rounded-xl bg-muted/50" />
          </Card>
        ))}
      </div>
      <div className="min-h-64 flex-1 rounded-xl bg-muted/50" />
    </SidebarLayout>
  )
}
