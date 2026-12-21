import { InboxIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/registry/components/empty-state/empty-state"

/** Shown when a list has no items yet. */
export function Example() {
  return (
    <EmptyState title="No items yet" description="Create one to get started." icon={<InboxIcon />}>
      <Button size="sm">New item</Button>
    </EmptyState>
  )
}
