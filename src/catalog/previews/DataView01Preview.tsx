import { useEffect, useState } from "react"
import {
  BookOpenIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
  EyeIcon,
  FlaskConicalIcon,
  ListChecksIcon,
  MapIcon,
  PencilLineIcon,
  PlusIcon,
  RocketIcon,
  WrenchIcon,
  ListFilterIcon,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { cn } from "@/lib/utils"
import { DataView, type DataViewColumn, type DataViewFacet } from "@/registry/blocks/data-view-01"
import { ConfirmDialog } from "@/registry/blocks/feedback-01"
import { tasks, type Task } from "@/catalog/mock/data-view-01"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"

const VERB_ICON: Record<string, LucideIcon> = {
  Draft: PencilLineIcon,
  Review: EyeIcon,
  Refactor: WrenchIcon,
  Document: BookOpenIcon,
  Test: FlaskConicalIcon,
  Plan: MapIcon,
  Ship: RocketIcon,
  Triage: ListFilterIcon,
}
const TINTS = ["bg-chart-1/10 text-chart-1", "bg-chart-2/15 text-chart-2", "bg-chart-3/10 text-chart-3", "bg-chart-4/20 text-foreground", "bg-chart-5/10 text-chart-5"]
const AVATAR_TINTS = ["bg-chart-1/20", "bg-chart-2/25", "bg-chart-3/20", "bg-chart-4/30", "bg-chart-5/20"]
const PRIORITY_DOT = { High: "bg-destructive", Medium: "bg-warning", Low: "bg-muted-foreground/50" } as const
const STATUS_PILL = {
  Open: "bg-muted text-muted-foreground",
  "In progress": "bg-info/10 text-info",
  Done: "bg-success/10 text-success",
} as const
const PEOPLE = ["Avery", "Jordan", "Sam", "Riley", "Morgan"]

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

function TaskTile({ title }: { title: string }) {
  const verb = title.split(" ")[0]
  const Icon = VERB_ICON[verb] ?? ListChecksIcon
  const tint = TINTS[Object.keys(VERB_ICON).indexOf(verb) % TINTS.length] ?? TINTS[0]
  return (
    <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", tint)} aria-hidden>
      <Icon className="size-4" />
    </span>
  )
}

function Avatar({ name }: { name: string }) {
  const tint = AVATAR_TINTS[PEOPLE.indexOf(name) % AVATAR_TINTS.length]
  return (
    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-foreground", tint)} aria-hidden>
      {name.slice(0, 2).toUpperCase()}
    </span>
  )
}

const columns: DataViewColumn<Task>[] = [
  {
    id: "title",
    label: "Task",
    header: "Task",
    sortValue: (t) => t.title,
    cell: (t) => (
      <span className="flex items-center gap-3">
        <TaskTile title={t.title} />
        <span className="truncate font-medium">{t.title}</span>
      </span>
    ),
  },
  {
    id: "status",
    label: "Status",
    header: "Status",
    width: "w-36",
    sortValue: (t) => t.status,
    cell: (t) => <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", STATUS_PILL[t.status])}>{t.status}</span>,
  },
  {
    id: "priority",
    label: "Priority",
    header: "Priority",
    width: "w-32",
    sortValue: (t) => ["Low", "Medium", "High"].indexOf(t.priority),
    cell: (t) => (
      <span className="inline-flex items-center gap-2 text-sm">
        <span className={cn("size-2 rounded-full", PRIORITY_DOT[t.priority])} aria-hidden />
        {t.priority}
      </span>
    ),
  },
  {
    id: "assignee",
    label: "Assignee",
    header: "Assignee",
    width: "w-44",
    sortValue: (t) => t.assignee,
    cell: (t) => (
      <span className="flex items-center gap-2">
        <Avatar name={t.assignee} />
        {t.assignee}
      </span>
    ),
  },
  {
    id: "estimate",
    label: "Estimate",
    header: "Estimate",
    align: "right",
    width: "w-28",
    sortValue: (t) => t.estimate,
    cell: (t) => <div className="text-right tabular-nums">{t.estimate} h</div>,
  },
  {
    id: "updated",
    label: "Updated",
    header: "Updated",
    width: "w-28",
    sortValue: (t) => t.updated,
    cell: (t) => <span className="text-muted-foreground tabular-nums">{formatDate(t.updated)}</span>,
  },
]

const facets: DataViewFacet<Task>[] = [
  { id: "status", label: "status", display: "chips", options: ["Open", "In progress", "Done"].map((v) => ({ value: v, label: v })), getValue: (t) => t.status },
  { id: "priority", label: "priorities", options: ["Low", "Medium", "High"].map((v) => ({ value: v, label: v })), getValue: (t) => t.priority },
  { id: "assignee", label: "assignees", options: PEOPLE.map((v) => ({ value: v, label: v })), getValue: (t) => t.assignee },
]

type Mode = "ready" | "loading" | "error" | "empty"

export function DataView01Preview() {
  const [mode, setMode] = useState<Mode>("loading")
  const [rows, setRows] = useState(tasks)
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null)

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
    <div className="mx-auto my-4 flex max-w-6xl flex-col gap-5 rounded-xl border bg-card py-5">
      <header className="flex flex-wrap items-start gap-3 px-4 lg:px-6">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold">Tasks</h1>
          <p className="text-sm text-muted-foreground">Track work across your team.</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <ToggleGroup
            multiple={false}
            value={[mode]}
            onValueChange={(v) => v[0] && setMode(v[0] as Mode)}
            variant="outline"
            size="sm"
            aria-label="Preview state"
          >
            {(["ready", "loading", "error", "empty"] as const).map((m) => (
              <ToggleGroupItem key={m} value={m}>
                {m}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <DensityToggle />
          <ThemeToggle />
          <Button onClick={() => toast("New task")}>
            <PlusIcon /> New task
          </Button>
        </div>
      </header>
      <DataView
        data={mode === "empty" ? [] : rows}
        columns={columns}
        facets={facets}
        getSearchText={(t) => `${t.title} ${t.assignee}`}
        searchPlaceholder="Search tasks"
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
        rowActions={(t) => [
          { label: "Edit", onSelect: () => toast(`Edit "${t.title}"`) },
          { label: "Duplicate", onSelect: () => toast(`Duplicated "${t.title}"`) },
          { label: "Delete", variant: "destructive", separatorBefore: true, onSelect: () => setPendingDelete(t) },
        ]}
        metrics={(rows) => {
          const done = rows.filter((r) => r.status === "Done").length
          const hours = rows.reduce((sum, r) => sum + r.estimate, 0)
          return [
            { id: "total", label: "Tasks", value: String(rows.length), icon: <ListChecksIcon />, tone: "primary" },
            { id: "open", label: "Open", value: String(rows.filter((r) => r.status === "Open").length), icon: <CircleDashedIcon />, tone: "warning" },
            { id: "done", label: "Done", value: rows.length ? `${Math.round((done / rows.length) * 100)}%` : "0%", hint: `${done} of ${rows.length}`, icon: <CircleCheckIcon />, tone: "success" },
            { id: "hours", label: "Estimated hours", value: String(hours), icon: <ClockIcon />, tone: "info" },
          ]
        }}
      />
      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={`Delete "${pendingDelete?.title ?? ""}"?`}
        description="This removes the task from the list. This demo cannot undo it."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (!pendingDelete) return
          setRows((list) => list.filter((r) => r.id !== pendingDelete.id))
          toast(`Deleted "${pendingDelete.title}"`)
        }}
      />
    </div>
  )
}
