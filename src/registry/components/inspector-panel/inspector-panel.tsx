import * as React from "react"
import { ChevronRightIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn } from "@/lib/utils"

export type InspectorPanelProps = {
  title: string
  subtitle?: string
  /** Adds a close button. */
  onClose?: () => void
  /** Header actions, for example a menu button. */
  actions?: React.ReactNode
  /** Shown instead of the body when nothing is selected. */
  empty?: boolean
  emptyMessage?: string
  /** Pinned below the scrolling body (Apply, Reset). */
  footer?: React.ReactNode
  children?: React.ReactNode
  className?: string
}

/** Side panel that shows the details or settings of the current selection. Header and footer stay put; the body scrolls. */
export function InspectorPanel({ title, subtitle, onClose, actions, empty, emptyMessage = "Select an item to see its details.", footer, children, className }: InspectorPanelProps) {
  return (
    <aside aria-label={title} className={cn("flex h-full min-h-0 flex-col bg-card", className)}>
      <header className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="truncate text-sm font-semibold">{title}</h2>
          {subtitle && <span className="truncate text-xs text-muted-foreground">{subtitle}</span>}
        </div>
        {actions}
        {onClose && (
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Close ${title}`} title="Close" onClick={onClose}>
            <XIcon />
          </Button>
        )}
      </header>
      {empty ? (
        <p className="p-4 text-center text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col divide-y">{children}</div>
        </ScrollArea>
      )}
      {footer && <footer className="flex shrink-0 items-center justify-end gap-2 border-t px-3 py-2">{footer}</footer>}
    </aside>
  )
}

/** A titled, collapsible group inside an `InspectorPanel`. */
export function InspectorSection({ title, defaultOpen = true, children }: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  return (
    <Collapsible defaultOpen={defaultOpen} className="group/section">
      <CollapsibleTrigger className="flex h-8 w-full items-center gap-1.5 px-3 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRightIcon aria-hidden className="size-3.5 transition-transform motion-reduce:transition-none group-data-open/section:rotate-90" />
        {title}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-3 px-3 pt-1 pb-3">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  )
}
