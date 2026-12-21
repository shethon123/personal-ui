import * as React from "react"
import { FileIcon, FolderIcon } from "lucide-react"

import { TreeView } from "@/registry/components/tree-view/tree-view"

/** A small project tree. */
export function Example() {
  const [selected, setSelected] = React.useState<string | null>("readme")
  return (
    <TreeView
      ariaLabel="Project files"
      selectedId={selected}
      onSelect={setSelected}
      defaultExpandedIds={["src"]}
      nodes={[
        { id: "src", label: "src", icon: <FolderIcon />, children: [{ id: "app", label: "app.tsx", icon: <FileIcon /> }, { id: "index", label: "index.ts", icon: <FileIcon /> }] },
        { id: "readme", label: "README.md", icon: <FileIcon />, meta: "2 KB" },
      ]}
    />
  )
}
