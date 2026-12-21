import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { SPACIOUS_BUTTON, SPACIOUS_MENU } from "./nav-styles"
import type { NavItem } from "@/registry/components/sidebar-nav/sidebar-nav-types"

export type NavMainAction = {
  label: string
  icon?: React.ReactNode
  onSelect?: () => void
}

export type NavMainProps = {
  items: NavItem[]
  /** Prominent button above the navigation list (for example "Create"). */
  primaryAction?: NavMainAction
  /** Compact icon button next to the primary action. Hidden when the sidebar collapses. */
  secondaryAction?: NavMainAction
  /** Taller, more widely spaced rows. */
  spacious?: boolean
}

export function NavMain({ items, primaryAction, secondaryAction, spacious = false }: NavMainProps) {
  return (
    <SidebarGroup>
      <SidebarGroupContent className="flex flex-col gap-2">
        {primaryAction && (
          <SidebarMenu>
            <SidebarMenuItem className="flex items-center gap-2">
              <SidebarMenuButton
                tooltip={primaryAction.label}
                onClick={primaryAction.onSelect}
                className="min-w-8 bg-primary text-primary-foreground duration-200 ease-linear hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
              >
                {primaryAction.icon}
                <span>{primaryAction.label}</span>
              </SidebarMenuButton>
              {secondaryAction && (
                <Button
                  size="icon"
                  className="size-8 group-data-[collapsible=icon]:opacity-0"
                  variant="outline"
                  onClick={secondaryAction.onSelect}
                >
                  {secondaryAction.icon}
                  <span className="sr-only">{secondaryAction.label}</span>
                </Button>
              )}
            </SidebarMenuItem>
          </SidebarMenu>
        )}
        <SidebarMenu className={spacious ? SPACIOUS_MENU : undefined}>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                size={spacious ? "lg" : "default"}
                className={spacious ? SPACIOUS_BUTTON : undefined}
                tooltip={item.title}
                isActive={item.isActive}
                onClick={item.onSelect}
                render={item.url ? <a href={item.url} /> : undefined}
              >
                {item.icon}
                <span>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
