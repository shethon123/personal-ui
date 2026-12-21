import * as React from "react"
import { MoreHorizontalIcon } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { MenuActionItems } from "@/registry/components/menu-actions/menu-action-items"
import type { MenuAction } from "@/registry/components/menu-actions/menu-actions-types"

export type NavDocumentItem = {
  id: string
  name: string
  icon?: React.ReactNode
  url?: string
  onSelect?: () => void
  /** Per-item overflow menu. Omit to hide the menu button. */
  actions?: MenuAction[]
}

export type NavDocumentsProps = {
  label: string
  items: NavDocumentItem[]
  /** Renders a trailing "More" entry when provided. */
  onMore?: () => void
  moreLabel?: string
}

export function NavDocuments({ label, items, onMore, moreLabel = "More" }: NavDocumentsProps) {
  const { isMobile } = useSidebar()
  return (
    <SidebarGroup className="group-data-[collapsible=icon]:hidden">
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <SidebarMenuItem key={item.id}>
            <SidebarMenuButton
              onClick={item.onSelect}
              render={item.url ? <a href={item.url} /> : undefined}
            >
              {item.icon}
              <span>{item.name}</span>
            </SidebarMenuButton>
            {item.actions && item.actions.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<SidebarMenuAction showOnHover className="aria-expanded:bg-muted" />}
                >
                  <MoreHorizontalIcon />
                  <span className="sr-only">More actions for {item.name}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  className="w-32"
                  side={isMobile ? "bottom" : "right"}
                  align={isMobile ? "end" : "start"}
                >
                  <MenuActionItems actions={item.actions} />
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </SidebarMenuItem>
        ))}
        {onMore && (
          <SidebarMenuItem>
            <SidebarMenuButton className="text-sidebar-foreground/70" onClick={onMore}>
              <MoreHorizontalIcon className="text-sidebar-foreground/70" />
              <span>{moreLabel}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )}
      </SidebarMenu>
    </SidebarGroup>
  )
}
