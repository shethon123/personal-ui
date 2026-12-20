import { useState } from "react"
import { toast } from "sonner"
import { LayoutDashboardIcon, SettingsIcon, TableIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader,
  SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar"
import { ThemeToggle } from "@/catalog/ThemeToggle"

const NAV = [
  { label: "Dashboard", icon: LayoutDashboardIcon },
  { label: "Data", icon: TableIcon },
  { label: "Settings", icon: SettingsIcon },
]

export function CheckpointDemo() {
  const [active, setActive] = useState("Dashboard")
  const [name, setName] = useState("")

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="px-4 py-3 font-semibold">Personal UI</SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Workspace</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {NAV.map(({ label, icon: Icon }) => (
                  <SidebarMenuItem key={label}>
                    <SidebarMenuButton
                      isActive={active === label}
                      tooltip={label}
                      onClick={() => setActive(label)}
                    >
                      <Icon />
                      <span>{label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-12 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <h1 className="text-sm font-medium">{active}</h1>
          <div className="ml-auto"><ThemeToggle /></div>
        </header>

        <main className="flex flex-col gap-6 p-6">
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">Button</h2>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => toast.success("Button clicked")}>Default</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button disabled>Disabled</Button>
            </div>
          </section>

          <section className="flex max-w-sm flex-col gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">Input</h2>
            <Input
              aria-label="Name"
              placeholder="Type a name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input aria-label="Disabled input" placeholder="Disabled" disabled />
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">Dialog</h2>
            <div>
              <Dialog>
                <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Save this name?</DialogTitle>
                    <DialogDescription>
                      {name ? `You entered "${name}".` : "You haven't entered a name yet."}
                    </DialogDescription>
                  </DialogHeader>
                  <DialogFooter>
                    <Button onClick={() => toast.info("Saved (demo)")}>Save</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </section>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
