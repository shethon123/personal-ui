import { SaveIcon } from "lucide-react"

import { WorkspaceFrame } from "@/registry/layouts/workspace-frame-01/workspace-frame"

/** An editor with files, properties and output around it. Leave out the panels you do not need. Give the parent a height. */
export function Example() {
  return (
    <div className="h-svh">
      <WorkspaceFrame
        id="example"
        toolbar={[{ id: "file", actions: [{ id: "save", label: "Save", icon: <SaveIcon />, showLabel: true, onSelect: () => {} }] }]}
        left={{ label: "Files", content: <p className="p-3 text-sm">A tree or a list.</p> }}
        right={{ label: "Properties", content: <p className="p-3 text-sm">Settings of the selection.</p> }}
        bottom={{ label: "Output", content: <p className="p-3 text-sm">A log.</p>, defaultCollapsed: true }}
        // Persist sizes yourself: pass `defaultLayout` and save what `onLayoutChange` reports.
        onLayoutChange={(layout) => console.log(layout)}
      >
        <p className="p-4 text-sm">The work itself.</p>
      </WorkspaceFrame>
    </div>
  )
}
