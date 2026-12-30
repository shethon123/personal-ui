import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { StatusBar } from "@/registry/components/status-bar/status-bar"
import { TaskProgress, type TaskItem } from "@/registry/components/task-progress/task-progress"

const TASKS: TaskItem[] = [
  { id: "1", label: "Import january.csv", status: "done" },
  { id: "2", label: "Import february.csv", status: "done" },
  { id: "3", label: "Import march.csv", status: "done" },
  { id: "4", label: "Import april.csv", status: "error", error: "Row 214 has a date that cannot be read." },
  { id: "5", label: "Import may.csv", status: "running", progress: 40 },
  { id: "6", label: "Import june.csv", status: "queued" },
  { id: "7", label: "Import july.csv", status: "queued" },
  { id: "8", label: "Import august.csv", status: "queued" },
]

/** Bottom status line: state on the left, details and the progress of a batch on the right. */
export function Example() {
  const [tasks, setTasks] = useState(TASKS)
  const done = tasks.filter((t) => t.status === "done").length
  const failed = tasks.filter((t) => t.status === "error").length
  const finished = done + failed
  const summary = [done && `${done} done`, failed && `${failed} failed`].filter(Boolean).join(", ")
  const retryFailed = () => setTasks((list) => list.map((t) => (t.status === "error" ? { ...t, status: "queued", error: undefined } : t)))
  return (
    <StatusBar
      start={[{ id: "state", label: "Ready", tone: "success" }]}
      end={[{ id: "rows", label: "1,204 rows" }]}
      endContent={
        <Popover>
          <PopoverTrigger render={<Button variant="ghost" size="xs" className="h-full tabular-nums" />}>
            {finished} of {tasks.length} · {Math.round((finished / tasks.length) * 100)}%
          </PopoverTrigger>
          <PopoverContent side="top" align="end" className="w-80 max-w-[calc(100vw-1rem)] gap-0 p-0">
            <PopoverTitle className="sr-only">Tasks</PopoverTitle>
            <TaskProgress tasks={tasks} className="max-h-72 overflow-y-auto" />
            <div className="flex items-center gap-2 border-t px-3 py-2 text-xs">
              <span>{summary}</span>
              {/* Stays when there is nothing left to retry, so that keyboard focus is not lost. */}
              <Button type="button" variant="outline" size="xs" className="ml-auto" disabled={failed === 0} focusableWhenDisabled onClick={retryFailed}>
                Retry failed
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      }
    />
  )
}
