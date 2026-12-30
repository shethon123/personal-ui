import { useState } from "react"

import { WorkspacePane, WorkspaceSplit } from "@/registry/layouts/workspace-split-01"

const KEY = "example-split"

/** Two resizable panes. The secondary pane collapses from the toolbar. Give the parent a height. */
export function Example() {
  // The split never touches storage: read the saved layout once and save what the user changes.
  const [saved] = useState(() => {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Record<string, number>) : undefined
  })
  return (
    <div className="h-96 overflow-hidden rounded-xl border">
      <WorkspaceSplit
        id="example"
        primary={<WorkspacePane title="Items">A list or editor.</WorkspacePane>}
        secondary={<WorkspacePane title="Details">The selected item.</WorkspacePane>}
        secondaryLabel="details"
        defaultSecondarySize={40}
        minSecondarySize="240px"
        defaultLayout={saved}
        onLayoutChanged={(layout, { isUserInteraction }) => {
          if (isUserInteraction) localStorage.setItem(KEY, JSON.stringify(layout))
        }}
      />
    </div>
  )
}
