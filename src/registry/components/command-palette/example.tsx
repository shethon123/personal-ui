import { useState } from "react"

import { CommandPalette } from "@/registry/components/command-palette/command-palette"

/** Ctrl/Cmd+K opens it; each command is a label and a callback. */
export function Example() {
  const [open, setOpen] = useState(false)
  return <CommandPalette open={open} onOpenChange={setOpen} commands={[{ id: "new", label: "New file", group: "File", onSelect: () => setOpen(false) }]} />
}
