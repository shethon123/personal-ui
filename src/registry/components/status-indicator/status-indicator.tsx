import { cn } from "@/lib/utils"

export type StatusIndicatorProps = {
  /** The colour: success for connected or saved, warning for pending, error for failed, neutral for idle. */
  tone: "success" | "warning" | "error" | "info" | "neutral"
  /** Always shown as text, so colour is never the only signal. */
  label: string
  /** Pulse the dot for ongoing work such as connecting. Stops under reduced motion. */
  pulse?: boolean
  className?: string
}

const DOT = { success: "bg-success", warning: "bg-warning", error: "bg-destructive", info: "bg-info", neutral: "bg-muted-foreground/60" }

/** Dot and label for a state: connection (Connected, Reconnecting), saving (Unsaved changes), health. */
export function StatusIndicator({ tone, label, pulse, className }: StatusIndicatorProps) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <span aria-hidden className={cn("size-2 rounded-full", DOT[tone], pulse && "animate-pulse motion-reduce:animate-none")} />
      {label}
    </span>
  )
}
