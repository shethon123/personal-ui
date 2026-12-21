import * as React from "react"

import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import type { MenuAction } from "@/registry/components/menu-actions/menu-actions-types"

export function MenuActionItems({ actions }: { actions: MenuAction[] }) {
  return (
    <>
      {actions.map((action) => (
        <React.Fragment key={action.label}>
          {action.separatorBefore && <DropdownMenuSeparator />}
          <DropdownMenuItem variant={action.variant} onClick={action.onSelect}>
            {action.icon}
            <span>{action.label}</span>
          </DropdownMenuItem>
        </React.Fragment>
      ))}
    </>
  )
}
