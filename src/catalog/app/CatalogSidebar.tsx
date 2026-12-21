import * as React from "react"
import { ChevronRightIcon } from "lucide-react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import type { NavItem } from "@/registry/blocks/dashboard-01/types"
import { NavMain } from "@/registry/components/sidebar-nav/nav-main"
import { NavSecondary } from "@/registry/components/sidebar-nav/nav-secondary"
import { cn } from "@/lib/utils"
import { categoryCounts, everything } from "./registry-data"
import { href } from "./router"
import { groups } from "./taxonomy"

const STORAGE_KEY = "personal-ui.catalog.sidebar-groups"

/** Which groups are collapsed; remembered between visits. */
function useCollapsedGroups(): [Record<string, boolean>, (id: string, open: boolean) => void, (id: string) => void] {
  const [closed, setClosed] = React.useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Record<string, boolean>
    } catch {
      return {}
    }
  })
  const update = React.useCallback((next: (c: Record<string, boolean>) => Record<string, boolean>) => {
    setClosed((c) => {
      const n = next(c)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(n))
      } catch {
        /* storage unavailable: keep in memory */
      }
      return n
    })
  }, [])
  const setOpen = React.useCallback((id: string, open: boolean) => update((c) => ({ ...c, [id]: !open })), [update])
  const reveal = React.useCallback((id: string) => update((c) => (c[id] ? { ...c, [id]: false } : c)), [update])
  return [closed, setOpen, reveal]
}

export type CatalogSidebarProps = {
  brand: { name: string; icon: React.ReactNode; href: string }
  navMain: NavItem[]
  /** Category id of the current page, if any. */
  activeCategory: string | null
  /** Hierarchy links (primitive, composite, layout). Separate from categories. */
  levels: NavItem[]
}

/** Catalog sidebar: top-level pages, then collapsible groups of categories with counts, then hierarchy levels. */
export function CatalogSidebar({ brand, navMain, activeCategory, levels }: CatalogSidebarProps) {
  const counts = React.useMemo(() => new Map(categoryCounts(everything).map((c) => [c.category, c.count])), [])
  const [closed, setOpen, reveal] = useCollapsedGroups()
  const activeGroup = groups.find((g) => g.categories.some((c) => c.id === activeCategory))?.id

  // Landing on a category (a link, the palette) opens its group.
  React.useEffect(() => {
    if (activeGroup) reveal(activeGroup)
  }, [activeGroup, reveal])

  return (
    <Sidebar collapsible="icon" variant="inset">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton className="data-[slot=sidebar-menu-button]:p-1.5!" render={<a href={brand.href} />}>
              {brand.icon}
              <span className="text-base font-semibold">{brand.name}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navMain} spacious />
        {groups.map((group) => {
          const total = group.pages ? null : group.categories.reduce((n, c) => n + (counts.get(c.id) ?? 0), 0)
          return (
            <Collapsible key={group.id} open={!closed[group.id]} onOpenChange={(open) => setOpen(group.id, open)} render={<SidebarGroup className="py-1 group-data-[collapsible=icon]:hidden" />}>
              <SidebarGroupLabel render={<CollapsibleTrigger />} className="group/trigger w-full cursor-pointer justify-between hover:text-sidebar-foreground">
                <span>{group.label}</span>
                <span className="flex items-center gap-1.5">
                  {total !== null && <span className="tabular-nums">{total}</span>}
                  <ChevronRightIcon className={cn("size-3.5 transition-transform motion-reduce:transition-none", !closed[group.id] && "rotate-90")} />
                </span>
              </SidebarGroupLabel>
              <CollapsibleContent>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.categories.map((c) => {
                      const count = counts.get(c.id) ?? 0
                      // Foundations are documentation pages that the catalog does not have yet.
                      const unavailable = group.pages || count === 0
                      return (
                        <SidebarMenuItem key={c.id}>
                          <SidebarMenuButton
                            isActive={activeCategory === c.id}
                            disabled={unavailable}
                            title={group.pages ? `${c.label}: not documented in the catalog yet` : count === 0 ? `${c.label}: no items yet` : c.description}
                            render={unavailable ? undefined : <a href={c.id === "templates" ? href.templates() : href.gallery({ category: c.id })} />}
                          >
                            <span>{c.label}</span>
                          </SidebarMenuButton>
                          {!group.pages && <SidebarMenuBadge>{count}</SidebarMenuBadge>}
                        </SidebarMenuItem>
                      )
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </CollapsibleContent>
            </Collapsible>
          )
        })}
        <NavSecondary items={levels} className="mt-auto" spacious />
      </SidebarContent>
    </Sidebar>
  )
}
