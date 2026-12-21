import * as React from "react"
import { ChevronsUpDownIcon, PlusIcon } from "lucide-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import type { Team } from "./team-switcher-types"

export type TeamSwitcherProps = {
  teams: Team[]
  /** Initially selected team id. Defaults to the first team. */
  defaultActiveId?: string
  onChange?: (team: Team) => void
  /** Shows an "Add" entry at the bottom of the menu when provided. */
  onAdd?: () => void
  menuLabel?: string
  addLabel?: string
}

export function TeamSwitcher({
  teams,
  defaultActiveId,
  onChange,
  onAdd,
  menuLabel = "Teams",
  addLabel = "Add team",
}: TeamSwitcherProps) {
  const { isMobile } = useSidebar()
  const [activeId, setActiveId] = React.useState(defaultActiveId ?? teams[0]?.id)
  const active = teams.find((t) => t.id === activeId) ?? teams[0]
  if (!active) return null

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
              />
            }
          >
            <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
              {active.logo}
            </div>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">{active.name}</span>
              {active.description && <span className="truncate text-xs">{active.description}</span>}
            </div>
            <ChevronsUpDownIcon className="ml-auto" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-fit min-w-56"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">{menuLabel}</DropdownMenuLabel>
              {teams.map((team) => (
                <DropdownMenuItem
                  key={team.id}
                  className="gap-2 p-2"
                  onClick={() => {
                    setActiveId(team.id)
                    onChange?.(team)
                  }}
                >
                  <div className="flex size-6 items-center justify-center rounded-md border">{team.logo}</div>
                  {team.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
            {onAdd && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <DropdownMenuItem className="gap-2 p-2" onClick={onAdd}>
                    <div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
                      <PlusIcon className="size-4" />
                    </div>
                    <div className="font-medium text-muted-foreground">{addLabel}</div>
                  </DropdownMenuItem>
                </DropdownMenuGroup>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
