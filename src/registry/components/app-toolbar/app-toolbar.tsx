import * as React from "react"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

export type ToolbarAction = {
  id: string
  label: string
  icon?: React.ReactNode
  onSelect?: () => void
  disabled?: boolean
  /** Toggle state; omit for a plain action. */
  pressed?: boolean
  /** Show the label next to the icon. Icon-only actions get a tooltip and use the label as their accessible name. */
  showLabel?: boolean
  /** Keyboard hint shown in the tooltip, for example "Ctrl+S". */
  shortcut?: string
  variant?: "default" | "destructive"
}

export type ToolbarGroup = { id: string; actions: ToolbarAction[] }

export type AppToolbarProps = {
  /** Actions in groups; a separator is drawn between groups. */
  groups: ToolbarGroup[]
  /** Names the toolbar for assistive tech, for example "Editor tools". */
  ariaLabel: string
  /** Right-aligned content (a search field, a view switch). */
  end?: React.ReactNode
  className?: string
}

/**
 * Row of grouped actions. One tab stop for the whole toolbar; Left and Right (or Home and End) move between actions.
 */
export function AppToolbar({ groups, ariaLabel, end, className }: AppToolbarProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return
    const buttons = [...(ref.current?.querySelectorAll<HTMLButtonElement>("[data-toolbar-action]:not(:disabled)") ?? [])]
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement)
    if (at < 0) return
    e.preventDefault()
    const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (at + (e.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length
    buttons[next]?.focus()
  }

  return (
    <div ref={ref} role="toolbar" aria-label={ariaLabel} onKeyDown={onKeyDown} className={cn("flex h-10 shrink-0 items-center gap-1 border-b bg-card px-2", className)}>
      {groups.map((group, gi) => (
        <React.Fragment key={group.id}>
          {gi > 0 && <Separator orientation="vertical" className="mx-1 h-5" />}
          <div role="group" className="flex items-center gap-0.5">
            {group.actions.map((a) => (
              <ToolbarButton key={a.id} action={a} />
            ))}
          </div>
        </React.Fragment>
      ))}
      {end && <div className="ml-auto flex items-center gap-2">{end}</div>}
    </div>
  )
}

function ToolbarButton({ action: a }: { action: ToolbarAction }) {
  const button = (
    <Button
      type="button"
      data-toolbar-action
      variant={a.pressed ? "secondary" : "ghost"}
      size={a.showLabel ? "sm" : "icon-sm"}
      aria-label={a.showLabel ? undefined : a.label}
      aria-pressed={a.pressed}
      disabled={a.disabled}
      onClick={a.onSelect}
      className={cn(a.variant === "destructive" && "text-destructive hover:text-destructive")}
    >
      {a.icon}
      {a.showLabel && a.label}
    </Button>
  )
  if (a.showLabel && !a.shortcut) return button
  return (
    <Tooltip>
      <TooltipTrigger render={button} />
      <TooltipContent>
        {a.label}
        {a.shortcut && <kbd className="ml-2 font-mono text-[10px] opacity-70">{a.shortcut}</kbd>}
      </TooltipContent>
    </Tooltip>
  )
}
