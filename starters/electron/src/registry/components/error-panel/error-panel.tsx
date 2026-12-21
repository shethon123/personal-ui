import { TriangleAlertIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export type ErrorPanelProps = {
  title?: string
  /** What went wrong, in words a user can act on. */
  message: string
  /** Shows a retry button when provided. */
  onRetry?: () => void
  retryLabel?: string
  /** Technical detail (error code, request id) shown in a monospace block. */
  details?: string
  className?: string
}

/** Inline, non-modal error with an optional retry. Announced to assistive tech. */
export function ErrorPanel({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Try again",
  details,
  className,
}: ErrorPanelProps) {
  return (
    <div
      role="alert"
      data-slot="error-panel"
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-medium">{title}</h3>
          <p className="text-sm text-muted-foreground">{message}</p>
        </div>
      </div>
      {details && (
        <pre className="max-w-full overflow-auto rounded-md bg-muted px-3 py-2 font-mono text-xs">{details}</pre>
      )}
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  )
}
