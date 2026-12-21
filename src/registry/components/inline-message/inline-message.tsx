import * as React from "react"
import { CheckCircle2Icon, InfoIcon, OctagonAlertIcon, TriangleAlertIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type InlineMessageProps = {
  tone?: "info" | "success" | "warning" | "error"
  title?: string
  children: React.ReactNode
  /** Adds a close button. */
  onDismiss?: () => void
  action?: { label: string; onSelect: () => void }
  className?: string
}

const TONE = {
  info: { icon: InfoIcon, box: "border-info/30 bg-info/10", icon_: "text-info" },
  success: { icon: CheckCircle2Icon, box: "border-success/30 bg-success/10", icon_: "text-success" },
  warning: { icon: TriangleAlertIcon, box: "border-warning/40 bg-warning/15", icon_: "text-warning-foreground dark:text-warning" },
  error: { icon: OctagonAlertIcon, box: "border-destructive/30 bg-destructive/10", icon_: "text-destructive" },
}

/** A note in the flow of a page or form: validation summary, warning, confirmation. Errors and warnings are announced immediately. */
export function InlineMessage({ tone = "info", title, children, onDismiss, action, className }: InlineMessageProps) {
  const t = TONE[tone]
  const Icon = t.icon
  return (
    <div role={tone === "error" || tone === "warning" ? "alert" : "status"} className={cn("flex items-start gap-2.5 rounded-lg border p-3 text-sm", t.box, className)}>
      <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", t.icon_)} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <span className="font-medium">{title}</span>}
        <span className={cn(title && "text-muted-foreground")}>{children}</span>
      </div>
      {action && (
        <Button type="button" variant="outline" size="xs" onClick={action.onSelect}>
          {action.label}
        </Button>
      )}
      {onDismiss && (
        <Button type="button" variant="ghost" size="icon-xs" aria-label="Dismiss" title="Dismiss" onClick={onDismiss}>
          <XIcon />
        </Button>
      )}
    </div>
  )
}
