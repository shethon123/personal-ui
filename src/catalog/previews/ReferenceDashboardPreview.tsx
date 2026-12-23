import { useEffect, useState } from "react"
import {
  ChartBarIcon,
  CircleHelpIcon,
  CircleUserRoundIcon,
  FolderIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ListIcon,
  LogOutIcon,
  PlusIcon,
  SearchIcon,
  Settings2Icon,
  UsersIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"
import {
  AppSidebar,
  ChartAreaInteractive,
  DashboardLayout,
  SectionCards,
  SiteHeader,
} from "@/registry/blocks/dashboard-01"
import { DataView, type DataViewColumn } from "@/registry/blocks/data-view-01"
import { activity, metrics, visitors } from "@/catalog/mock/dashboard-01"
import { tasks, type Task } from "@/catalog/mock/data-view-01"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"
import { useDensity } from "@/components/density-provider"
import { useTheme } from "@/components/theme-provider"

const TONE = { success: "bg-success", info: "bg-info", warning: "bg-warning" } as const
const STATUS_TONE = { Done: "bg-success", "In progress": "bg-info", Open: "bg-muted-foreground/50" } as const

const columns: DataViewColumn<Task>[] = [
  { id: "title", label: "Title", header: "Title", sortValue: (t) => t.title, cell: (t) => <span className="font-medium">{t.title}</span> },
  {
    id: "status",
    label: "Status",
    header: "Status",
    sortValue: (t) => t.status,
    cell: (t) => (
      <span className="inline-flex items-center gap-2">
        <span className={cn("size-1.5 rounded-full", STATUS_TONE[t.status])} aria-hidden />
        {t.status}
      </span>
    ),
  },
  { id: "assignee", label: "Assignee", header: "Assignee", sortValue: (t) => t.assignee, cell: (t) => t.assignee },
  { id: "updated", label: "Updated", header: "Updated", align: "right", sortValue: (t) => t.updated, cell: (t) => <div className="text-right tabular-nums text-muted-foreground">{t.updated}</div> },
]

const PAGES = [
  { label: "Dashboard", hash: "reference-dashboard" },
  { label: "Dashboard (collapsed sidebar)", hash: "reference-dashboard-collapsed" },
  { label: "Data view", hash: "data-view-01" },
  { label: "Split workspace", hash: "workspace-split-01" },
  { label: "Settings form", hash: "forms-01" },
  { label: "Icon sidebar", hash: "sidebar-07" },
]

function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { resolvedTheme, setTheme } = useTheme()
  const { density, setDensity } = useDensity()
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Command palette" description="Jump to a screen">
      <Command>
        <CommandInput placeholder="Type a command or search" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup heading="Go to">
            {PAGES.map((page) => (
              <CommandItem
                key={page.hash}
                onSelect={() => {
                  window.location.hash = page.hash
                  onOpenChange(false)
                }}
              >
                {page.label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Preferences">
            <CommandItem
              onSelect={() => {
                setTheme(resolvedTheme === "dark" ? "light" : "dark")
                onOpenChange(false)
              }}
            >
              Switch to {resolvedTheme === "dark" ? "light" : "dark"} theme
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setDensity(density === "compact" ? "comfortable" : "compact")
                onOpenChange(false)
              }}
            >
              Switch to {density === "compact" ? "comfortable" : "compact"} density
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

export function ReferenceDashboardPreview({ collapsed = false }: { collapsed?: boolean }) {
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        e.stopPropagation()
        setPaletteOpen((o) => !o)
      }
    }
    // Capture phase, so this wins over dev-only overlays that also bind Ctrl+K.
    document.addEventListener("keydown", onKey, true)
    return () => document.removeEventListener("keydown", onKey, true)
  }, [])

  return (
    <>
      <DashboardLayout
        defaultSidebarOpen={!collapsed}
        sidebar={
          <AppSidebar
            collapsible="icon"
            spacious
            brand={{
              name: "Your App",
              icon: (
                <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <LayersIcon className="size-3.5" />
                </span>
              ),
            }}
            navMain={[
              { title: "Overview", icon: <LayoutDashboardIcon />, isActive: true },
              { title: "Tasks", icon: <ListIcon /> },
              { title: "Reports", icon: <ChartBarIcon /> },
              { title: "Projects", icon: <FolderIcon /> },
              { title: "Team", icon: <UsersIcon /> },
            ]}
            navSecondary={[
              { title: "Settings", icon: <Settings2Icon /> },
              { title: "Help", icon: <CircleHelpIcon /> },
            ]}
            user={{
              user: { name: "Jane Doe", email: "jane@example.com" },
              menuActions: [
                { label: "Account", icon: <CircleUserRoundIcon /> },
                { label: "Log out", icon: <LogOutIcon />, separatorBefore: true },
              ],
            }}
          />
        }
        header={
          <SiteHeader title="Overview">
            <Button
              variant="outline"
              size="sm"
              className="w-56 justify-start gap-2 font-normal text-muted-foreground"
              onClick={() => setPaletteOpen(true)}
            >
              <SearchIcon />
              <span>Search</span>
              <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
            </Button>
            <DensityToggle />
            <ThemeToggle />
            <Button size="sm">
              <PlusIcon />
              New
            </Button>
          </SiteHeader>
        }
      >
        <SectionCards metrics={metrics} />

        <div className="grid gap-4 px-4 lg:px-6 @3xl/main:grid-cols-3">
          <div className="@3xl/main:col-span-2">
            <ChartAreaInteractive
              title="Total visitors"
              description={(range) => `Total for ${range.label.toLowerCase()}`}
              data={visitors}
              series={[
                { key: "desktop", label: "Desktop" },
                { key: "mobile", label: "Mobile", color: "var(--chart-2)" },
              ]}
              mobileRange="7d"
            />
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Recent activity</CardTitle>
              <CardDescription>What changed in your workspace</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="flex flex-col gap-4">
                {activity.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 text-sm">
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", TONE[item.tone])} aria-hidden />
                    <div className="flex flex-1 flex-col gap-0.5">
                      <span>{item.text}</span>
                      <span className="text-xs text-muted-foreground">{item.time}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>

        <DataView
          data={tasks}
          columns={columns}
          getSearchText={(t) => `${t.title} ${t.assignee}`}
          searchPlaceholder="Search tasks"
          facets={[
            {
              id: "status",
              label: "statuses",
              options: ["Open", "In progress", "Done"].map((v) => ({ value: v, label: v })),
              getValue: (t) => t.status,
            },
          ]}
          defaultSort={{ columnId: "updated", direction: "desc" }}
          initialPageSize={5}
          pageSizeOptions={[5, 10, 20]}
        />
      </DashboardLayout>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  )
}

export function ReferenceDashboardCollapsedPreview() {
  return <ReferenceDashboardPreview collapsed />
}
