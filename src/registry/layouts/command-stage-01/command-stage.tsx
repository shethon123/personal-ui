import * as React from "react"
import { CornerDownLeftIcon, EllipsisIcon } from "lucide-react"
import type { GroupImperativeHandle } from "react-resizable-panels"

import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { useElementWidth } from "@/hooks/use-element-width"
import { useModalGuard } from "@/hooks/use-modal-guard"
import { cn } from "@/lib/utils"
import { groupItems, rank } from "./stage-search"
import { isPlainKey, matchesShortcut, shortcutLabel, type Shortcut } from "./stage-shortcuts"

export type StageAction = {
  id: string
  label: string
  icon?: React.ReactNode
  onSelect: () => void
  destructive?: boolean
  /** Runs the action on the highlighted result without opening the menu, for example "mod+enter" or "alt+c". */
  shortcut?: Shortcut
}

export type StageItem = {
  /** Unique, and stable while the item is shown. */
  id: string
  label: string
  description?: string
  icon?: React.ReactNode
  /** Section heading in the results. Items without one are listed together. */
  group?: string
  /** Short text at the end of the row (a kind, an amount). */
  meta?: string
  /** Extra words that should match the search. */
  keywords?: string[]
  /** The first runs on Enter or click; all of them are in the Actions menu. */
  actions: [StageAction, ...StageAction[]]
}

export type StagePanel = {
  /** Largest width in pixels. It shrinks to the space available. */
  width?: number
  /** Largest height in pixels. With a preview the panel keeps this height; without one it fits its results. */
  maxHeight?: number
  position?: "top" | "center" | "bottom"
  align?: "start" | "center" | "end"
}

export type CommandStageProps = {
  items: StageItem[]
  /** Names the search for assistive tech. */
  label: string
  placeholder?: string
  /** Show the search field. Without it the results take the keyboard directly. */
  search?: boolean
  onQueryChange?: (query: string) => void
  /** Match and rank `items` here. Turn off when `items` are already the answer to `onQueryChange`. */
  filter?: boolean
  /** Show the headings from each item's `group`. */
  grouped?: boolean
  /**
   * What runs a result's first action with the mouse. "click" suits launchers, where pointing already highlights.
   * "double-click" suits file explorers: one click highlights, two open. Enter always runs it.
   */
  activateOn?: "click" | "double-click"
  /** Details of the highlighted result. */
  renderPreview?: (item: StageItem) => React.ReactNode
  /** "right" moves below the results by itself when the stage is narrow; choose "bottom" only to have it there always. */
  previewPlacement?: "right" | "bottom" | "none"
  /** Share of the preview in percent, for each place it can be. */
  previewSize?: { right?: number; bottom?: number }
  /** Let people drag the line between results and preview. */
  resizable?: boolean
  /** After the line was moved, to save it. */
  onPreviewSizeChange?: (placement: "right" | "bottom", size: number) => void
  /** Fill the area, or float as a panel on the canvas. */
  presentation?: "window" | "panel"
  /** Size and place of the floating panel. */
  panel?: StagePanel
  /** In a window: keep rows and preview at a comfortable width, or use all of it. */
  contentWidth?: "contained" | "full"
  /** Show the bottom bar. Without it the Actions button moves next to the search field. */
  footer?: boolean
  /** Left side of the bottom bar: where the user is, or a connection state. */
  context?: React.ReactNode
  /** Opens the Actions menu. */
  actionsShortcut?: Shortcut
  /** Escape with nothing left to close or clear: hide the launcher, or go back. */
  onDismiss?: () => void
  /** Take the keyboard when shown. */
  autoFocus?: boolean
  /** Shown when nothing matches. */
  empty?: React.ReactNode
  className?: string
}

/** Below this width a preview on the right moves under the results. */
const NARROW = 560
/** Widest content of a contained window, with and without a preview on the right. */
const CONTAINED = { split: 1024, single: 720 }
const JUSTIFY = { start: "items-start", center: "items-center", end: "items-end" }
/** Free space above and below a floating panel. "top" keeps a little air above it, as launchers do. */
const SPACE = { top: [1, 5], center: [1, 1], bottom: [5, 1] }

const isTextField = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || el.matches("input, textarea, select"))

/**
 * Command-first screen: search, results, a preview, and actions that follow the highlighted result. There is no
 * navigation. Arrows, Page Up and Page Down move, Enter runs the first action, `actionsShortcut` lists all of them, and
 * Escape steps back: from the preview to the search, then clears it, then `onDismiss`. Give the parent a height.
 */
export function CommandStage({
  items,
  label,
  placeholder = "Search or type a command",
  search = true,
  onQueryChange,
  filter = true,
  grouped = true,
  activateOn = "click",
  renderPreview,
  previewPlacement = "right",
  previewSize,
  resizable = true,
  onPreviewSizeChange,
  presentation = "window",
  panel,
  contentWidth = "contained",
  footer = true,
  context,
  actionsShortcut = "mod+k",
  onDismiss,
  autoFocus = true,
  empty,
  className,
}: CommandStageProps) {
  const [widthRef, width] = useElementWidth()
  const root = React.useRef<HTMLDivElement>(null)
  const attach = React.useCallback(
    (el: HTMLDivElement | null) => {
      root.current = el
      const stop = widthRef(el)
      return () => {
        root.current = null
        stop?.()
      }
    },
    [widthRef]
  )
  const input = React.useRef<HTMLInputElement>(null)
  const list = React.useRef<HTMLDivElement>(null)
  const preview = React.useRef<HTMLElement>(null)
  const split = React.useRef<GroupImperativeHandle>(null)
  const [query, setQuery] = React.useState("")
  const [current, setCurrent] = React.useState(items[0]?.id ?? "")
  const [menuOpen, setMenuOpen] = React.useState(false)
  const [resultsHeight, setResultsHeight] = React.useState(0)
  const item = items.find((i) => i.id === current)

  /** The primitive only draws and moves the highlight: its own matching is loose and does not order groups. */
  const groups = groupItems(filter ? rank(items, query) : items, grouped)
  const ids = groups.flatMap(([, rows]) => rows.map((r) => r.id))
  /** With one action each there is nothing to list: Enter does it. */
  const hasMenu = items.some((i) => i.actions.length > 1)

  const placement = !renderPreview || previewPlacement === "none" ? null : previewPlacement === "right" && width !== null && width < NARROW ? "bottom" : previewPlacement
  const twoClicks = activateOn === "double-click"
  const floating = presentation === "panel"
  /** A panel with only results is as tall as they are; with a preview it would jump with every key. */
  const fits = floating && !placement
  const cap = floating || contentWidth === "full" ? undefined : CONTAINED[placement === "right" ? "split" : "single"]
  const column = "mx-auto w-full"

  // When an action removes the highlighted result, the one that takes its place is next, not the first of the list.
  const spot = React.useRef({ index: 0, query })
  React.useEffect(() => {
    const index = ids.indexOf(current)
    if (index >= 0) spot.current = { index, query }
  })
  const highlight = (next: string) => {
    const removed = ids.length > 0 && !ids.includes(current) && spot.current.query === query
    setCurrent(removed ? ids[Math.min(spot.current.index, ids.length - 1)] : next)
  }

  const changeQuery = (next: string) => {
    setQuery(next)
    onQueryChange?.(next)
  }
  const focusResults = () => (input.current ?? list.current)?.focus()
  const run = (action: StageAction) => {
    setMenuOpen(false)
    action.onSelect()
  }

  // Without a search field the list itself is the tab stop (the primitive always makes it -1).
  React.useEffect(() => {
    if (!list.current) return
    list.current.tabIndex = search ? -1 : 0
    if (!search && autoFocus) list.current.focus()
  }, [search, autoFocus])

  // Where each placement's divider was left, so moving below and back keeps both.
  const right = previewSize?.right ?? 50
  const bottom = previewSize?.bottom ?? 45
  const sizes = React.useRef({ right, bottom })
  React.useEffect(() => {
    sizes.current = { right, bottom }
  }, [right, bottom])
  React.useEffect(() => {
    if (placement) split.current?.setLayout({ results: 100 - sizes.current[placement], preview: sizes.current[placement] })
  }, [placement, right, bottom])

  // A new result is read from its top.
  React.useEffect(() => {
    preview.current?.scrollTo({ top: 0, left: 0 })
  }, [current])

  const measure = React.useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    const observer = new ResizeObserver(() => setResultsHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Captured on the document, so they work from the menu too and win over an app-wide Ctrl+K while the stage has the keyboard.
  // They wait while a dialog is open, unless the stage is in it.
  const isModalOpen = useModalGuard()
  const onShortcut = React.useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as Node | null
    if (e.repeat || e.isComposing || !item || !(menuOpen || target === document.body || root.current?.contains(target)) || isModalOpen(root.current)) return
    if (hasMenu && matchesShortcut(e, actionsShortcut)) setMenuOpen((o) => !o)
    else {
      const action = item.actions.find((a) => a.shortcut && matchesShortcut(e, a.shortcut) && !(isPlainKey(a.shortcut) && isTextField(target)))
      if (!action) return
      run(action)
    }
    e.preventDefault()
    e.stopPropagation()
  })
  React.useEffect(() => {
    const listener = (e: KeyboardEvent) => onShortcut(e)
    document.addEventListener("keydown", listener, true)
    return () => document.removeEventListener("keydown", listener, true)
  }, [])

  const onEscape = (e: React.KeyboardEvent) => {
    // Menus and pickers render elsewhere in the page but bubble through here; their Escape is their own.
    if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing || !e.currentTarget.contains(e.target as Node)) return
    if (preview.current?.contains(e.target as Node)) focusResults()
    else if (query) changeQuery("")
    else if (onDismiss) onDismiss()
    else return
    e.preventDefault()
    e.stopPropagation()
  }

  const onPage = (e: React.KeyboardEvent) => {
    if ((e.key !== "PageDown" && e.key !== "PageUp") || !list.current) return
    const rows = [...list.current.querySelectorAll<HTMLElement>("[cmdk-item]")]
    if (!rows.length) return
    const step = Math.max(1, Math.floor(list.current.clientHeight / rows[0].offsetHeight) - 1)
    const from = rows.findIndex((r) => r.dataset.selected === "true")
    const to = Math.min(rows.length - 1, Math.max(0, from + (e.key === "PageDown" ? step : -step)))
    setCurrent(rows[to].dataset.value ?? current)
    e.preventDefault()
  }
  // Pointing highlights, but only when the mouse really moved: browsers also report a pointer that rests where the
  // results appear or scroll, and that must not take the highlight from the keyboard.
  const pointer = React.useRef<{ x: number; y: number } | null>(null)
  const onPoint = (e: React.PointerEvent) => {
    const last = pointer.current
    pointer.current = { x: e.screenX, y: e.screenY }
    if (twoClicks || !last || (last.x === e.screenX && last.y === e.screenY)) return
    const id = (e.target as Element).closest<HTMLElement>("[cmdk-item]")?.dataset.value
    if (id !== undefined && id !== current) setCurrent(id)
  }
  /** Keys pressed on a control beside the results belong to that control. */
  const keepKeys = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape") e.stopPropagation()
  }

  const actionsMenu = item && hasMenu && (
    <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
      {footer ? (
        <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="shrink-0" />}>
          Actions <kbd className="rounded border bg-muted px-1.5 font-mono text-[10px]">{shortcutLabel(actionsShortcut)}</kbd>
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className={cn("shrink-0", !search && "absolute top-1.5 right-2 z-10 bg-card")} />} aria-label="Actions" title={`Actions (${shortcutLabel(actionsShortcut)})`}>
          <EllipsisIcon />
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent align="end" side={footer ? "top" : "bottom"} className="w-64 max-w-[calc(100vw-1rem)]" finalFocus={() => input.current ?? list.current}>
        {item.actions.map((a, i) => {
          const shortcut = a.shortcut ?? (i === 0 ? "enter" : undefined)
          return (
            <DropdownMenuItem key={a.id} variant={a.destructive ? "destructive" : "default"} onClick={() => run(a)}>
              {a.icon}
              <span className="min-w-0 wrap-anywhere">{a.label}</span>
              {shortcut && <DropdownMenuShortcut className="shrink-0 pl-2 tracking-normal">{shortcutLabel(shortcut)}</DropdownMenuShortcut>}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  const stage = (
    <div
      ref={attach}
      onKeyDown={onEscape}
      style={fits ? undefined : { height: "100%" }}
      className={cn("relative flex max-h-full min-h-0 w-full flex-col overflow-hidden bg-card", floating && "rounded-xl border shadow-sm")}
    >
      <Command
        label={label}
        loop
        shouldFilter={false}
        disablePointerSelection
        value={current}
        onValueChange={(v: string) => highlight(v ?? "")}
        onKeyDown={onPage}
        className={cn("group/stage h-auto min-h-0 rounded-none! bg-card p-0", fits ? "flex-initial" : "flex-1")}
      >
        {search && (
          <div className="shrink-0 border-b p-2">
            <div style={{ maxWidth: cap }} className={cn(column, "flex items-center gap-1 [&_[data-slot=command-input-wrapper]]:min-w-0 [&_[data-slot=command-input-wrapper]]:flex-1 [&_[data-slot=input-group]]:h-11!")}>
              <CommandInput ref={input} autoFocus={autoFocus} value={query} onValueChange={changeQuery} placeholder={placeholder} className="text-base" />
              {!footer && actionsMenu}
            </div>
          </div>
        )}
        <div
          style={{ maxWidth: cap, height: fits ? resultsHeight : undefined }}
          className={cn(column, "min-h-0", fits ? "shrink" : "flex-1", cap !== undefined && width !== null && width > cap && "border-x")}
        >
          <ResizablePanelGroup
            groupRef={split}
            orientation={placement === "bottom" ? "vertical" : "horizontal"}
            onLayoutChanged={(layout, meta) => {
              if (!placement || !meta.isUserInteraction) return
              sizes.current[placement] = layout.preview
              onPreviewSizeChange?.(placement, Math.round(layout.preview * 10) / 10)
            }}
          >
            <ResizablePanel id="results" minSize={placement === "bottom" ? 96 : placement ? 220 : 0} className="flex min-w-0 flex-col">
              <CommandList ref={list} label="Results" className="max-h-none min-h-0 min-w-0 flex-1 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin]!">
                <div ref={measure} onPointerMove={onPoint} className="p-1">
                  <CommandEmpty className="p-0 wrap-anywhere">{empty ?? <p className="py-6">No matches.</p>}</CommandEmpty>
                  {groups.map(([name, rows]) => (
                    <CommandGroup key={name} value={name || "results"} heading={name || undefined}>
                      {rows.map((i) => (
                        <CommandItem
                          key={i.id}
                          value={i.id}
                          onSelect={() => run(i.actions[0])}
                          // Captured, so the primitive does not take the first click as choosing the row.
                          onClickCapture={
                            twoClicks
                              ? (e: React.MouseEvent) => {
                                  e.stopPropagation()
                                  setCurrent(i.id)
                                  focusResults()
                                }
                              : undefined
                          }
                          onDoubleClick={twoClicks ? () => run(i.actions[0]) : undefined}
                          // The tint says which result is highlighted; the bar says the arrow keys act on it right now.
                          className={cn(
                            "min-h-10 min-w-0 gap-3 px-3 before:absolute before:inset-y-2 before:left-0.5 before:w-0.5 before:rounded-full data-selected:bg-accent data-selected:text-accent-foreground group-has-[[cmdk-input]:focus,[cmdk-list]:focus]/stage:data-selected:before:bg-primary",
                            twoClicks && "not-data-selected:hover:bg-muted/60"
                          )}
                        >
                          {i.icon && <span className="flex shrink-0 text-muted-foreground">{i.icon}</span>}
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate font-medium">{i.label}</span>
                            {i.description && <span className="truncate text-xs text-muted-foreground">{i.description}</span>}
                          </span>
                          {/* CommandShortcut also hides the primitive's trailing check mark. */}
                          <CommandShortcut className="max-w-2/5 shrink-0 truncate tracking-normal">{i.meta}</CommandShortcut>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  ))}
                </div>
              </CommandList>
            </ResizablePanel>
            {placement && resizable && <ResizableHandle withHandle aria-label="Resize preview" onKeyDown={keepKeys} />}
            {placement && (
              <ResizablePanel id="preview" defaultSize={`${placement === "right" ? right : bottom}%`} minSize={placement === "bottom" ? 96 : 220} className="flex min-w-0 flex-col">
                <section
                  ref={preview}
                  aria-label="Preview"
                  tabIndex={0}
                  onKeyDown={keepKeys}
                  className={cn(
                    "min-h-0 flex-1 overflow-auto bg-muted/30 wrap-anywhere outline-none [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    !resizable && (placement === "bottom" ? "border-t" : "border-l")
                  )}
                >
                  <div className="max-w-2xl">{item && renderPreview?.(item)}</div>
                </section>
              </ResizablePanel>
            )}
          </ResizablePanelGroup>
        </div>
      </Command>
      {!search && !footer && actionsMenu}
      {/* Outside Command: Enter and arrow keys here must not also act on the results. */}
      {footer && (
        <footer className="shrink-0 border-t px-3 text-xs text-muted-foreground">
          <div style={{ maxWidth: cap }} className={cn(column, "flex h-10 items-center gap-2")}>
            <div className="min-w-0 flex-1 truncate">{context}</div>
            {item && (
              <Button variant="ghost" size="sm" className="max-w-1/2 min-w-0 shrink" onClick={() => run(item.actions[0])}>
                <span className="truncate">{item.actions[0].label}</span> <CornerDownLeftIcon aria-label="Enter" />
              </Button>
            )}
            {actionsMenu}
          </div>
        </footer>
      )}
    </div>
  )

  if (!floating) return <div className={cn("h-full min-h-0 w-full bg-card", className)}>{stage}</div>
  const { width: panelWidth = 768, maxHeight = 448, position = "center", align = "center" } = panel ?? {}
  const [above, below] = SPACE[position]
  return (
    <div className={cn("flex h-full min-h-0 w-full flex-col bg-background p-4", JUSTIFY[align], className)}>
      <div style={{ flexGrow: above }} />
      {/* Holds the full height, so the search field stays where it is while the results shrink and grow. */}
      <div style={{ width: `min(${panelWidth}px, 100%)`, height: maxHeight }} className={cn("flex min-h-0 shrink flex-col", position === "bottom" && "justify-end")}>
        {stage}
      </div>
      <div style={{ flexGrow: below }} />
    </div>
  )
}
