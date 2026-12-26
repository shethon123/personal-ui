import * as React from "react"

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type LongTextProps = {
  text: string
  /** Most lines shown. Default 2. */
  lines?: 1 | 2 | 3 | 4
  /**
   * The control the text belongs to, such as a link button: it shows the full text when it gets the focus. Without one,
   * text that does not fit becomes a tab stop itself.
   */
  render?: React.ReactElement
  /** Side the full text appears on. */
  side?: "top" | "right" | "bottom" | "left"
  className?: string
}

const CLAMP = { 1: "line-clamp-1", 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4" }

/**
 * Text of any length in a few lines, also without spaces to break at. What does not fit is shown in full on hover and on
 * keyboard focus; text that fits gets neither a tooltip nor a tab stop. Screen readers always read all of it.
 */
export function LongText({ text, lines = 2, render, side, className }: LongTextProps) {
  const [clipped, setClipped] = React.useState(false)
  const measure = React.useCallback((el: HTMLElement | null) => {
    if (!el) return
    const observer = new ResizeObserver(() => setClipped(el.scrollHeight > el.clientHeight + 1))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    <Tooltip disabled={!clipped}>
      <TooltipTrigger render={render ?? <span tabIndex={clipped ? 0 : undefined} className={cn("block min-w-0 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)} />}>
        {/* The key measures again when the text or the number of lines changes. */}
        <span key={`${lines} ${text}`} ref={measure} className={cn("min-w-0 text-left wrap-anywhere whitespace-normal", CLAMP[lines])}>
          {text}
        </span>
      </TooltipTrigger>
      <TooltipContent side={side} className="block max-w-sm wrap-anywhere">
        {text}
      </TooltipContent>
    </Tooltip>
  )
}
