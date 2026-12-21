import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { MenuActionItems } from "@/registry/components/menu-actions/menu-action-items"

/** Turns a typed list of actions into dropdown items. */
export function Example() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>Actions</DropdownMenuTrigger>
      <DropdownMenuContent>
        <MenuActionItems actions={[{ label: "Rename" }, { label: "Delete", variant: "destructive", separatorBefore: true }]} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
