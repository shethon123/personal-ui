import { cn } from "@/lib/utils"

export type StatusIndicatorProps = {
  /** The colour: success for connected or saved, warning for pending, error for failed, neutral for idle. */
  tone: "success" | "warning" | "error" | "info" | "neutral"
  /** Always shown as text, so colour is never the only signal. */
  label: string
  /** Pulse the dot for ongoing work such as connecting. Stops under reduced motion. */
  pulse?: boolean
  /** `md` (default) suits page content and toolbars; `sm` suits dense tables and status bars. */
  size?: "sm" | "md"
  className?: string
}

const SIZE = { sm: { text: "text-xs gap-1.5", dot: "size-2" }, md: { text: "text-sm gap-2", dot: "size-2.5" } }

const DOT = { success: "bg-success", warning: "bg-warning", error: "bg-destructive", info: "bg-info", neutral: "bg-muted-foreground/60" }

/** Dot and label for a state: connection (Connected, Reconnecting), saving (Unsaved changes), health. */
export function StatusIndicator({ tone, label, pulse, size = "md", className }: StatusIndicatorProps) {
  return (
    <span role="status" className={cn("inline-flex items-center text-muted-foreground", SIZE[size].text, className)}>
      <span aria-hidden className={cn("rounded-full", SIZE[size].dot, DOT[tone], pulse && "animate-pulse motion-reduce:animate-none")} />
      {label}
    </span>
  )
}
