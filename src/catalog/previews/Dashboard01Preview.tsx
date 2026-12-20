import { useState } from "react"
import {
  BellIcon,
  ChartBarIcon,
  CircleCheckIcon,
  CircleHelpIcon,
  CircleUserRoundIcon,
  CirclePlusIcon,
  CommandIcon,
  DatabaseIcon,
  FileIcon,
  FolderIcon,
  LayoutDashboardIcon,
  ListIcon,
  LoaderIcon,
  LogOutIcon,
  MailIcon,
  PlusIcon,
  SearchIcon,
  Settings2Icon,
  ShareIcon,
  Trash2Icon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AppSidebar,
  ChartAreaInteractive,
  DashboardLayout,
  DataTable,
  DataTableRowDrawer,
  SectionCards,
  SiteHeader,
  type DataTableColumn,
} from "@/registry/blocks/dashboard-01"
import { documentRows, metrics, visitors, type DocumentRow } from "@/catalog/mock/dashboard-01"
import { ThemeToggle } from "@/catalog/ThemeToggle"

const columns: DataTableColumn<DocumentRow>[] = [
  {
    id: "header",
    label: "Header",
    header: "Header",
    hideable: false,
    cell: (row) => (
      <DataTableRowDrawer triggerLabel={row.header} title={row.header} description="Edit this section">
        <form className="flex flex-col gap-4">
          <div className="flex flex-col gap-3">
            <Label htmlFor={`h-${row.id}`}>Header</Label>
            <Input id={`h-${row.id}`} defaultValue={row.header} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-3">
              <Label htmlFor={`t-${row.id}`}>Target</Label>
              <Input id={`t-${row.id}`} defaultValue={row.target} />
            </div>
            <div className="flex flex-col gap-3">
              <Label htmlFor={`l-${row.id}`}>Limit</Label>
              <Input id={`l-${row.id}`} defaultValue={row.limit} />
            </div>
          </div>
        </form>
      </DataTableRowDrawer>
    ),
  },
  {
    id: "type",
    label: "Section type",
    header: "Section Type",
    cell: (row) => (
      <Badge variant="outline" className="px-1.5 text-muted-foreground">
        {row.type}
      </Badge>
    ),
  },
  {
    id: "status",
    label: "Status",
    header: "Status",
    cell: (row) => (
      <Badge variant="outline" className="px-1.5 text-muted-foreground">
        {row.status === "Done" ? <CircleCheckIcon className="fill-green-500 dark:fill-green-400" /> : <LoaderIcon />}
        {row.status}
      </Badge>
    ),
  },
  { id: "target", label: "Target", header: "Target", align: "right", cell: (row) => <div className="text-right">{row.target}</div> },
  { id: "limit", label: "Limit", header: "Limit", align: "right", cell: (row) => <div className="text-right">{row.limit}</div> },
  { id: "reviewer", label: "Reviewer", header: "Reviewer", cell: (row) => row.reviewer },
]

export function Dashboard01Preview() {
  const [rows, setRows] = useState(documentRows)
  const [state, setState] = useState<"ready" | "loading" | "empty">("ready")
  const shown = state === "empty" ? [] : rows

  return (
    <DashboardLayout
      sidebar={
        <AppSidebar
          brand={{ name: "Your App", icon: <CommandIcon className="size-5!" /> }}
          primaryAction={{ label: "Quick Create", icon: <CirclePlusIcon />, onSelect: () => toast("Quick create") }}
          secondaryAction={{ label: "Inbox", icon: <MailIcon /> }}
          navMain={[
            { title: "Dashboard", icon: <LayoutDashboardIcon />, isActive: true },
            { title: "Lifecycle", icon: <ListIcon /> },
            { title: "Analytics", icon: <ChartBarIcon /> },
            { title: "Projects", icon: <FolderIcon /> },
            { title: "Team", icon: <UsersIcon /> },
          ]}
          documents={{
            label: "Documents",
            items: ["Data Library", "Reports", "Word Assistant"].map((name, i) => ({
              id: name,
              name,
              icon: [<DatabaseIcon key="d" />, <FolderIcon key="f" />, <FileIcon key="i" />][i],
              actions: [
                { label: "Open", icon: <FolderIcon />, onSelect: () => toast(`Open ${name}`) },
                { label: "Share", icon: <ShareIcon /> },
                { label: "Delete", icon: <Trash2Icon />, variant: "destructive", separatorBefore: true },
              ],
            })),
            onMore: () => toast("More documents"),
          }}
          navSecondary={[
            { title: "Settings", icon: <Settings2Icon /> },
            { title: "Get Help", icon: <CircleHelpIcon /> },
            { title: "Search", icon: <SearchIcon /> },
          ]}
          user={{
            user: { name: "Jane Doe", email: "jane@example.com" },
            menuActions: [
              { label: "Account", icon: <CircleUserRoundIcon /> },
              { label: "Notifications", icon: <BellIcon /> },
              { label: "Log out", icon: <LogOutIcon />, separatorBefore: true },
            ],
          }}
        />
      }
      header={
        <SiteHeader title="Documents">
          {(["ready", "loading", "empty"] as const).map((s) => (
            <Button key={s} size="sm" variant={state === s ? "secondary" : "ghost"} onClick={() => setState(s)}>
              {s}
            </Button>
          ))}
          <ThemeToggle />
        </SiteHeader>
      }
    >
      <SectionCards metrics={state === "empty" ? [] : metrics} loading={state === "loading"} />
      <div className="px-4 lg:px-6">
        <ChartAreaInteractive
          title="Total Visitors"
          description={(range) => `Total for ${range.label.toLowerCase()}`}
          data={state === "empty" ? [] : visitors}
          series={[
            { key: "desktop", label: "Desktop" },
            { key: "mobile", label: "Mobile" },
          ]}
          mobileRange="7d"
          loading={state === "loading"}
        />
      </div>
      <DataTable
        data={shown}
        columns={columns}
        loading={state === "loading"}
        selectable
        onReorder={setRows}
        rowActions={(row) => [
          { label: "Edit" },
          { label: "Make a copy" },
          { label: "Delete", variant: "destructive", separatorBefore: true, onSelect: () => setRows((r) => r.filter((x) => x.id !== row.id)) },
        ]}
        toolbarEnd={
          <Button variant="outline" size="sm">
            <PlusIcon />
            <span className="hidden lg:inline">Add Section</span>
          </Button>
        }
      />
    </DashboardLayout>
  )
}
