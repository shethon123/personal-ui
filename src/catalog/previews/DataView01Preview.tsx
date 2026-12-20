import { useEffect, useState } from "react"
import { PlusIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DataView, type DataViewColumn, type DataViewFacet } from "@/registry/blocks/data-view-01"
import { tasks, type Task } from "@/catalog/mock/data-view-01"
import { ThemeToggle } from "@/catalog/ThemeToggle"

const columns: DataViewColumn<Task>[] = [
  { id: "title", label: "Title", header: "Title", sortValue: (t) => t.title, cell: (t) => <span className="font-medium">{t.title}</span> },
  { id: "status", label: "Status", header: "Status", sortValue: (t) => t.status, cell: (t) => <Badge variant="outline">{t.status}</Badge> },
  {
    id: "priority",
    label: "Priority",
    header: "Priority",
    sortValue: (t) => ["Low", "Medium", "High"].indexOf(t.priority),
    cell: (t) => <Badge variant={t.priority === "High" ? "destructive" : "secondary"}>{t.priority}</Badge>,
  },
  { id: "assignee", label: "Assignee", header: "Assignee", sortValue: (t) => t.assignee, cell: (t) => t.assignee },
  { id: "estimate", label: "Estimate", header: "Estimate (h)", align: "right", sortValue: (t) => t.estimate, cell: (t) => <div className="text-right tabular-nums">{t.estimate}</div> },
  { id: "updated", label: "Updated", header: "Updated", sortValue: (t) => t.updated, cell: (t) => <span className="tabular-nums">{t.updated}</span> },
]

const facets: DataViewFacet<Task>[] = [
  { id: "status", label: "statuses", options: ["Open", "In progress", "Done"].map((v) => ({ value: v, label: v })), getValue: (t) => t.status },
  { id: "priority", label: "priorities", options: ["Low", "Medium", "High"].map((v) => ({ value: v, label: v })), getValue: (t) => t.priority },
  { id: "assignee", label: "assignees", options: ["Avery", "Jordan", "Sam", "Riley", "Morgan"].map((v) => ({ value: v, label: v })), getValue: (t) => t.assignee },
]

type Mode = "ready" | "loading" | "error" | "empty"

export function DataView01Preview() {
  const [mode, setMode] = useState<Mode>("loading")

  // Simulated fetch: the loading state shows briefly on first load and on retry.
  const load = () => {
    setMode("loading")
    setTimeout(() => setMode("ready"), 600)
  }
  useEffect(() => {
    const t = setTimeout(() => setMode("ready"), 400)
    return () => clearTimeout(t)
  }, [])

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 py-4">
      <header className="flex flex-wrap items-center gap-2 px-4 lg:px-6">
        <h1 className="text-base font-medium">Tasks</h1>
        <div className="ml-auto flex items-center gap-1">
          {(["ready", "loading", "error", "empty"] as const).map((m) => (
            <Button key={m} size="sm" variant={mode === m ? "secondary" : "ghost"} onClick={() => setMode(m)}>
              {m}
            </Button>
          ))}
          <ThemeToggle />
        </div>
      </header>
      <DataView
        data={mode === "empty" ? [] : tasks}
        columns={columns}
        facets={facets}
        getSearchText={(t) => `${t.title} ${t.assignee}`}
        searchPlaceholder="Search title or assignee"
        loading={mode === "loading"}
        error={mode === "error" ? { message: "The task list could not be loaded.", onRetry: load } : null}
        emptyState={{
          title: "No tasks yet",
          description: "Tasks you create will show up here.",
          action: (
            <Button size="sm">
              <PlusIcon /> New task
            </Button>
          ),
        }}
        defaultSort={{ columnId: "updated", direction: "desc" }}
        selectable
        metrics={(rows) => {
          const done = rows.filter((r) => r.status === "Done").length
          const hours = rows.reduce((sum, r) => sum + r.estimate, 0)
          return [
            { id: "total", label: "Tasks", value: String(rows.length) },
            { id: "open", label: "Open", value: String(rows.filter((r) => r.status === "Open").length) },
            { id: "done", label: "Done", value: rows.length ? `${Math.round((done / rows.length) * 100)}%` : "0%", hint: `${done} of ${rows.length}` },
            { id: "hours", label: "Estimated hours", value: String(hours) },
          ]
        }}
      />
    </div>
  )
}
