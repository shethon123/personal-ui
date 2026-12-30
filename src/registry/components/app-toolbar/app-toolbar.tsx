import * as React from "react"
import { Toolbar } from "@base-ui/react/toolbar"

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
  /** Right-aligned content (a search field, a view switch). It is outside the toolbar's keyboard group and keeps its own keys. */
  end?: React.ReactNode
  /** Height of the actions, as on `Button`. Default "sm". */
  size?: "sm" | "default" | "lg"
  className?: string
}

const ICON_SIZE = { sm: "icon-sm", default: "icon", lg: "icon-lg" } as const

/**
 * Row of grouped actions. One tab stop for all the actions; Left and Right (or Home and End) move between them. A disabled
 * action stays focusable, so the focus is not lost when the one in use turns off.
 */
export function AppToolbar({ groups, ariaLabel, end, size = "sm", className }: AppToolbarProps) {
  // Base UI's toolbar has the arrows; Home and End are not part of it.
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Home" && e.key !== "End") return
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-toolbar-action]")]
    const next = buttons.at(e.key === "Home" ? 0 : -1)
    if (!next) return
    e.preventDefault()
    next.focus()
  }

  return (
    <div className={cn("flex h-10 shrink-0 items-center gap-1 border-b bg-card px-2", className)}>
      {/* `end` stays outside: inside, the toolbar would take the arrow keys of its fields and view switches. */}
      <Toolbar.Root aria-label={ariaLabel} onKeyDown={onKeyDown} className="flex items-center gap-1">
        {groups.map((group, gi) => (
          <React.Fragment key={group.id}>
            {gi > 0 && <Separator orientation="vertical" className="mx-1 h-5 data-vertical:self-center" />}
            <Toolbar.Group className="flex items-center gap-0.5">
              {group.actions.map((a) => (
                <ToolbarButton key={a.id} action={a} size={size} />
              ))}
            </Toolbar.Group>
          </React.Fragment>
        ))}
      </Toolbar.Root>
      {end && <div className="ml-auto flex min-w-0 items-center gap-2">{end}</div>}
    </div>
  )
}

function ToolbarButton({ action: a, size }: { action: ToolbarAction; size: NonNullable<AppToolbarProps["size"]> }) {
  const button = (
    <Toolbar.Button
      data-toolbar-action
      disabled={a.disabled}
      render={
        <Button
          type="button"
          variant={a.pressed ? "secondary" : "ghost"}
          size={a.showLabel ? size : ICON_SIZE[size]}
          aria-label={a.showLabel ? undefined : a.label}
          aria-pressed={a.pressed}
          focusableWhenDisabled
          onClick={a.onSelect}
          className={cn(a.variant === "destructive" && "text-destructive hover:text-destructive")}
        />
      }
    >
      {a.icon}
      {a.showLabel && a.label}
    </Toolbar.Button>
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
