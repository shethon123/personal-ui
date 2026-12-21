import { useState } from "react"
import { InboxIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ConfirmDialog, EmptyState, ErrorPanel } from "@/registry/blocks/feedback-01"

/** The three feedback patterns: nothing here yet, something failed, are you sure. */
export function Example({ failed = false, items = [] as string[] }) {
  const [confirming, setConfirming] = useState(false)

  if (failed) return <ErrorPanel message="The list could not be loaded." onRetry={() => location.reload()} />
  if (items.length === 0) {
    return (
      <EmptyState title="No items yet" description="Create one to get started." icon={<InboxIcon />}>
        <Button size="sm">New item</Button>
      </EmptyState>
    )
  }
  return (
    <>
      <Button variant="destructive" onClick={() => setConfirming(true)}>
        Delete all
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Delete all items?"
        description="This cannot be undone."
        confirmLabel="Delete"
        destructive
        onConfirm={() => console.log("deleted")}
      />
    </>
  )
}
