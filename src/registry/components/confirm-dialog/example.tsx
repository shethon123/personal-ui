import { useState } from "react"

import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/registry/components/confirm-dialog/confirm-dialog"

/** Ask before a destructive action. */
export function Example() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="destructive" onClick={() => setOpen(true)}>
        Delete all
      </Button>
      <ConfirmDialog open={open} onOpenChange={setOpen} title="Delete all items?" description="This cannot be undone." confirmLabel="Delete" destructive onConfirm={() => setOpen(false)} />
    </>
  )
}
