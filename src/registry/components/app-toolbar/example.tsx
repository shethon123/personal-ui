import { CopyIcon, SaveIcon, Trash2Icon } from "lucide-react"

import { AppToolbar } from "@/registry/components/app-toolbar/app-toolbar"

/** Editor toolbar: file actions, then edit actions, with a destructive one at the end. */
export function Example() {
  return (
    <AppToolbar
      ariaLabel="Editor tools"
      groups={[
        { id: "file", actions: [{ id: "save", label: "Save", icon: <SaveIcon />, shortcut: "Ctrl+S", showLabel: true }] },
        { id: "edit", actions: [{ id: "copy", label: "Copy", icon: <CopyIcon /> }, { id: "delete", label: "Delete", icon: <Trash2Icon />, variant: "destructive" }] },
      ]}
    />
  )
}
