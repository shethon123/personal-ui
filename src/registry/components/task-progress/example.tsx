import { TaskProgress } from "@/registry/components/task-progress/task-progress"

/** Three tasks in different states, with cancel and retry. */
export function Example() {
  return (
    <TaskProgress
      onCancel={() => {}}
      onRetry={() => {}}
      tasks={[
        { id: "1", label: "Import report.csv", status: "running", progress: 62, detail: "Row 12,400 of 20,000" },
        { id: "2", label: "Export model", status: "queued" },
        { id: "3", label: "Upload backup", status: "error", error: "Connection lost" },
      ]}
    />
  )
}
