import { WorkspacePane, WorkspaceSplit } from "@/registry/layouts/workspace-split-01"

/** Two resizable panes. The secondary pane collapses from the toolbar. Give the parent a height. */
export function Example() {
  return (
    <div className="h-96 overflow-hidden rounded-xl border">
      <WorkspaceSplit
        id="example"
        primary={<WorkspacePane title="Items">A list or editor.</WorkspacePane>}
        secondary={<WorkspacePane title="Details">The selected item.</WorkspacePane>}
        secondaryLabel="details"
        defaultSecondarySize={40}
        // Persist sizes yourself: pass `defaultLayout` and save what `onLayoutChanged` reports.
        onLayoutChanged={(layout) => console.log(layout)}
      />
    </div>
  )
}
