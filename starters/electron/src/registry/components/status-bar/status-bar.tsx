import * as React from "react"

import { cn } from "@/lib/utils"

export type StatusItem = {
  id: string
  label: string
  icon?: React.ReactNode
  tone?: "default" | "success" | "warning" | "error"
  /** Makes the item a button. */
  onSelect?: () => void
}

export type StatusBarProps = {
  /** Items on the left (state of the document or task). */
  start?: StatusItem[]
  /** Items on the right (environment, theme, log count). */
  end?: StatusItem[]
  /**
   * Anything else at the right end, such as a button that opens a popover. It follows `end` in the Tab order and is
   * kept to the bar's height, so give it `h-full` or a size that small.
   */
  endContent?: React.ReactNode
  className?: string
}

const TONE: Record<NonNullable<StatusItem["tone"]>, string> = {
  default: "text-muted-foreground",
  success: "text-success",
  warning: "text-warning-foreground dark:text-warning",
  error: "text-destructive",
}

function Item({ item }: { item: StatusItem }) {
  const className = cn("inline-flex items-center gap-1.5 px-2 [&_svg]:size-3", TONE[item.tone ?? "default"])
  const content = (
    <>
      {item.icon}
      <span>{item.label}</span>
    </>
  )
  return item.onSelect ? (
    <button type="button" onClick={item.onSelect} className={cn(className, "h-full hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none")}>
      {content}
    </button>
  ) : (
    <span className={className}>{content}</span>
  )
}

/** Slim bar along the bottom of an app window. */
export function StatusBar({ start = [], end = [], endContent, className }: StatusBarProps) {
  return (
    <footer role="contentinfo" className={cn("flex h-6 shrink-0 items-center justify-between border-t bg-card text-xs", className)}>
      <div className="flex h-full items-center">
        {start.map((i) => (
          <Item key={i.id} item={i} />
        ))}
      </div>
      <div className="flex h-full items-center">
        {end.map((i) => (
          <Item key={i.id} item={i} />
        ))}
        {endContent && <div className="flex h-full items-center *:max-h-full">{endContent}</div>}
      </div>
    </footer>
  )
}
