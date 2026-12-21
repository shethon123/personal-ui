import * as React from "react"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { SPACIOUS_BUTTON, SPACIOUS_MENU } from "./nav-styles"
import type { NavItem } from "@/registry/components/sidebar-nav/sidebar-nav-types"

export type NavSecondaryProps = {
  items: NavItem[]
  spacious?: boolean
} & Omit<React.ComponentPropsWithoutRef<typeof SidebarGroup>, "children">

export function NavSecondary({ items, spacious = false, ...props }: NavSecondaryProps) {
  return (
    <SidebarGroup {...props}>
      <SidebarGroupContent>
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
