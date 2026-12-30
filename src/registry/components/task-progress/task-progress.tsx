import { CheckCircle2Icon, CircleDashedIcon, CircleSlashIcon, LoaderCircleIcon, RotateCcwIcon, TriangleAlertIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { cn } from "@/lib/utils"

export type TaskStatus = "queued" | "running" | "done" | "error" | "cancelled"

export type TaskItem = {
  id: string
  label: string
  status: TaskStatus
  /** 0 to 100. Leave out while running for an indeterminate bar. */
  progress?: number
  /** One line under the label: the current step, a count, a file name. */
  detail?: string
  /** Shown instead of `detail` when status is `error`. */
  error?: string
}

export type TaskProgressProps = {
  tasks: TaskItem[]
  /** Shows a cancel button on queued and running tasks. */
  onCancel?: (id: string) => void
  /** Shows a retry button on failed and cancelled tasks. */
  onRetry?: (id: string) => void
  /** Shows "Clear finished" when any task is done, failed or cancelled. */
  onClearFinished?: () => void
  emptyMessage?: string
  className?: string
}

const STATUS_LABEL: Record<TaskStatus, string> = { queued: "Queued", running: "Running", done: "Done", error: "Failed", cancelled: "Cancelled" }

function StatusIcon({ status }: { status: TaskStatus }) {
  const base = "size-4 shrink-0"
  switch (status) {
    case "running":
      return <LoaderCircleIcon aria-hidden className={cn(base, "animate-spin text-primary motion-reduce:animate-none")} />
    case "done":
      return <CheckCircle2Icon aria-hidden className={cn(base, "text-success")} />
    case "error":
      return <TriangleAlertIcon aria-hidden className={cn(base, "text-destructive")} />
    case "cancelled":
      return <CircleSlashIcon aria-hidden className={cn(base, "text-muted-foreground")} />
    default:
      return <CircleDashedIcon aria-hidden className={cn(base, "text-muted-foreground")} />
  }
}

/** Queue of background tasks with per-task progress, cancel and retry. Presentational: the app owns the work. */
export function TaskProgress({ tasks, onCancel, onRetry, onClearFinished, emptyMessage = "No tasks.", className }: TaskProgressProps) {
  if (tasks.length === 0) return <p className={cn("px-3 py-4 text-center text-sm text-muted-foreground", className)}>{emptyMessage}</p>
  const count = (s: TaskStatus) => tasks.filter((t) => t.status === s).length
  const finished = count("done") + count("error") + count("cancelled")
  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground" aria-live="polite">
        <span className="tabular-nums">
          {count("running")} running · {count("queued")} queued · {count("done")} done{count("error") > 0 && ` · ${count("error")} failed`}
        </span>
        {onClearFinished && finished > 0 && (
          <Button type="button" variant="ghost" size="xs" className="ml-auto" onClick={onClearFinished}>
            Clear finished
          </Button>
        )}
      </div>
      <ul className="divide-y border-t">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-start gap-3 px-3 py-2.5">
            <StatusIcon status={t.status} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-baseline gap-2">
                <span className="truncate text-sm font-medium">{t.label}</span>
                <span className="sr-only">{STATUS_LABEL[t.status]}</span>
                {t.status === "running" && t.progress !== undefined && <span className="ml-auto text-xs text-muted-foreground tabular-nums">{Math.round(t.progress)}%</span>}
              </div>
              {t.status === "running" &&
                (t.progress === undefined ? (
                  <div role="progressbar" aria-label={`${t.label} progress`} className="relative h-1 w-full overflow-hidden rounded-full bg-muted">
                    <div className="absolute inset-y-0 w-1/3 animate-pulse rounded-full bg-primary motion-reduce:animate-none" />
                  </div>
                ) : (
                  <Progress value={t.progress} aria-label={`${t.label} progress`} />
                ))}
              {(t.status === "error" ? (t.error ?? t.detail) : t.detail) && <span className={cn("text-xs", t.status === "error" ? "wrap-anywhere text-destructive" : "truncate text-muted-foreground")}>{t.status === "error" ? (t.error ?? t.detail) : t.detail}</span>}
            </div>
            {onCancel && (t.status === "running" || t.status === "queued") && (
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Cancel ${t.label}`} title="Cancel" onClick={() => onCancel(t.id)}>
                <XIcon />
              </Button>
            )}
            {onRetry && (t.status === "error" || t.status === "cancelled") && (
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Retry ${t.label}`} title="Retry" onClick={() => onRetry(t.id)}>
                <RotateCcwIcon />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
