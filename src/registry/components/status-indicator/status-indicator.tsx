import { cn } from "@/lib/utils"

export type StatusIndicatorProps = {
  /** The colour: success for connected or saved, warning for pending, error for failed, neutral for idle. */
  tone: "success" | "warning" | "error" | "info" | "neutral"
  /** Always shown as text, so colour is never the only signal. */
  label: string
  /** Announce label changes (`role="status"`). Default true; pass false for rows of a list or table. */
  live?: boolean
  /** Replaces the dot, in the tone's colour and hidden from assistive technology: the label still says the state. */
  icon?: React.ReactNode
  /** Pulse the dot or icon for ongoing work such as connecting. Stops under reduced motion. */
  pulse?: boolean
  /** `md` (default) suits page content and toolbars; `sm` suits dense tables and status bars. */
  size?: "sm" | "md"
  className?: string
}

const SIZE = { sm: { text: "text-xs gap-1.5", dot: "size-2" }, md: { text: "text-sm gap-2", dot: "size-2.5" } }

const ICON = { success: "text-success", warning: "text-warning-foreground dark:text-warning", error: "text-destructive", info: "text-info", neutral: "text-muted-foreground" }

const DOT = { success: "bg-success", warning: "bg-warning", error: "bg-destructive", info: "bg-info", neutral: "bg-muted-foreground/60" }

/** Dot and label for a state: connection (Connected, Reconnecting), saving (Unsaved changes), health. */
export function StatusIndicator({ tone, label, pulse, size = "md", live = true, icon, className }: StatusIndicatorProps) {
  return (
    <span role={live ? "status" : undefined} className={cn("inline-grid grid-cols-[auto_auto] content-center items-start justify-start text-muted-foreground", SIZE[size].text, className)}>
      {/* One line high, so the dot stays beside the first line of a label that wraps. The grid centres both in a taller row. */}
      <span aria-hidden className={cn("flex h-[1lh] shrink-0 items-center", pulse && "animate-pulse motion-reduce:animate-none")}>
        {icon ? <span className={cn("flex [&_svg]:size-[1em]", ICON[tone])}>{icon}</span> : <span className={cn("shrink-0 rounded-full", SIZE[size].dot, DOT[tone])} />}
      </span>
      {label}
    </span>
  )
}
