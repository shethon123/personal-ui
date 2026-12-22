import * as React from "react"
import { PanelBottomIcon, PanelLeftIcon, PanelRightIcon } from "lucide-react"
import type { Layout, PanelImperativeHandle } from "react-resizable-panels"

import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { AppToolbar, type ToolbarGroup } from "@/registry/components/app-toolbar/app-toolbar"
import { WorkspacePane } from "@/registry/layouts/workspace-split-01/workspace-pane"
import { useElementWidth } from "@/hooks/use-element-width"

export type WorkspaceRegion = "left" | "right" | "bottom"

export type WorkspacePanel = {
  /** Shown as the panel's title and used in "Hide files". */
  label: string
  content: React.ReactNode
  /** Right-aligned controls in the panel's title bar. */
  actions?: React.ReactNode
  /** Set to false when the content brings its own title bar. */
  header?: boolean
  /** Pixels: width for side panels, height for the bottom one. */
  defaultSize?: number
  minSize?: number
  defaultCollapsed?: boolean
}

/** Panel sizes in percent, per resizable group. A collapsed panel is 0. Plain data: save it wherever the app likes. */
export type WorkspaceLayout = { columns?: Layout; rows?: Layout }

export type WorkspaceFrameProps = {
  /** Identifies this workspace's panels; unique on the page. */
  id: string
  left?: WorkspacePanel
  right?: WorkspacePanel
  bottom?: WorkspacePanel
  /** The work itself. Always visible and takes the space the panels leave. */
  children: React.ReactNode
  /** Toolbar actions. The frame adds the show and hide buttons for its panels at the end. */
  toolbar?: ToolbarGroup[]
  toolbarLabel?: string
  /** Extra controls before the panel buttons. */
  toolbarEnd?: React.ReactNode
  /** Across the whole workspace, or only over the center so side panels run full height. */
  toolbarPlacement?: "full" | "center"
  /** Keep the bottom panel under the center, or run it below the side panels too. */
  bottomSpan?: "center" | "full"
  /** Usually a `StatusBar`. */
  statusBar?: React.ReactNode
  /** Restore a layout saved from `onLayoutChange`. */
  defaultLayout?: WorkspaceLayout
  /** Called when a resize or a collapse finishes. */
  onLayoutChange?: (layout: WorkspaceLayout) => void
  className?: string
}

const ICON = { left: PanelLeftIcon, right: PanelRightIcon, bottom: PanelBottomIcon }
const DEFAULT_SIZE = { left: 240, right: 280, bottom: 200 }
const sizeOf = (region: WorkspaceRegion, panel: WorkspacePanel) => panel.defaultSize ?? DEFAULT_SIZE[region]
const MIN_SIZE = { left: 180, right: 220, bottom: 120 }
/** Width of the workspace below which one side panel leaves the row and opens as a slide-over instead. */
const DOCK_ONE = 640
/** With panels on both sides, the right one stays only while the center keeps at least this much. */
const MIN_CENTER = 340

/**
 * Work area with optional panels on the left, right and bottom. Each is resizable and collapsible, with one toolbar and
 * one layout to save. When the workspace itself is too narrow, side panels open as slide-overs. Fills its parent.
 */
export function WorkspaceFrame({ id, left, right, bottom, children, toolbar = [], toolbarLabel = "Workspace tools", toolbarEnd, toolbarPlacement = "full", bottomSpan = "center", statusBar, defaultLayout, onLayoutChange, className }: WorkspaceFrameProps) {
  const [ref, width] = useElementWidth()
  const w = width ?? Infinity
  const docked = { left: w >= DOCK_ONE, right: w >= (left && right ? sizeOf("left", left) + sizeOf("right", right) + MIN_CENTER : DOCK_ONE), bottom: true }

  const panels = { left, right, bottom }
  const handles = React.useRef<Record<WorkspaceRegion, PanelImperativeHandle | null>>({ left: null, right: null, bottom: null })
  const [collapsed, setCollapsed] = React.useState(() => ({
    left: defaultLayout?.columns ? defaultLayout.columns.left === 0 : Boolean(left?.defaultCollapsed),
    right: defaultLayout?.columns ? defaultLayout.columns.right === 0 : Boolean(right?.defaultCollapsed),
    bottom: defaultLayout?.rows ? defaultLayout.rows.bottom === 0 : Boolean(bottom?.defaultCollapsed),
  }))
  const [sheet, setSheet] = React.useState<"left" | "right" | null>(null)
  const openSheet = sheet && panels[sheet] && !docked[sheet] ? sheet : null

  const layout = React.useRef<WorkspaceLayout>(defaultLayout ?? {})
  const allDocked = (!left || docked.left) && (!right || docked.right)
  const saveLayout = (group: keyof WorkspaceLayout, next: Layout) => {
    // While a side panel is a slide-over, the row's percentages leave it out; keep the last full arrangement.
    if (group === "columns" && !allDocked) return
    layout.current = { ...layout.current, [group]: next }
    onLayoutChange?.(layout.current)
  }
  // A saved layout only fits a group that has the same panels.
  const fits = (saved: Layout | undefined, ids: string[]) => (saved && Object.keys(saved).length === ids.length && ids.every((i) => i in saved) ? saved : undefined)

  const toggle = (region: WorkspaceRegion) => {
    if (region !== "bottom" && !docked[region]) return setSheet(region)
    const handle = handles.current[region]
    if (handle?.isCollapsed()) handle.expand()
    else handle?.collapse()
  }

  const paneFor = (panel: WorkspacePanel) =>
    panel.header === false ? (
      panel.content
    ) : (
      <WorkspacePane title={panel.label} actions={panel.actions} bodyClassName="p-0">
        {panel.content}
      </WorkspacePane>
    )

  const dockedPanel = (region: WorkspaceRegion) => {
    const panel = panels[region]
    if (!panel || !docked[region]) return null
    const size = sizeOf(region, panel)
    return (
      <ResizablePanel
        key={region}
        id={region}
        panelRef={(h: PanelImperativeHandle | null) => {
          handles.current[region] = h
        }}
        collapsible
        collapsedSize={0}
        minSize={panel.minSize ?? MIN_SIZE[region]}
        maxSize="50%"
        defaultSize={collapsed[region] ? 0 : size}
        // Side panels keep their width when the window grows; the center takes the difference.
        groupResizeBehavior="preserve-pixel-size"
        onResize={(next) => {
          const isCollapsed = next.inPixels < 1
          setCollapsed((c) => (c[region] === isCollapsed ? c : { ...c, [region]: isCollapsed }))
        }}
      >
        <div className="h-full min-h-0 overflow-hidden" inert={collapsed[region] || undefined}>
          {paneFor(panel)}
        </div>
      </ResizablePanel>
    )
  }
  const handleFor = (region: WorkspaceRegion) => {
    const panel = panels[region]
    return panel && docked[region] ? <ResizableHandle key={`${region}-handle`} aria-label={`Resize ${panel.label.toLowerCase()}`} /> : null
  }

  const regions = (["left", "bottom", "right"] as const).filter((r) => panels[r])
  const toolbarRow = (toolbar.length > 0 || toolbarEnd || regions.length > 0) && (
    <div className="flex h-10 shrink-0 items-center border-b bg-card">
      <div className="no-scrollbar min-w-0 flex-1 overflow-x-auto">
        {toolbar.length > 0 && <AppToolbar ariaLabel={toolbarLabel} groups={toolbar} className="h-9 w-max border-b-0 [&_[data-slot=separator]]:self-center" />}
      </div>
      <div className="flex shrink-0 items-center gap-2 px-2">
        {toolbarEnd}
        <div role="group" aria-label="Panels" className="flex items-center gap-0.5">
          {regions.map((region) => {
            const Icon = ICON[region]
            const shown = docked[region] ? !collapsed[region] : openSheet === region
            const label = `${shown ? "Hide" : "Show"} ${panels[region]?.label.toLowerCase()}`
            return (
              <Tooltip key={region}>
                <TooltipTrigger render={<Button variant={shown ? "secondary" : "ghost"} size="icon-sm" aria-label={label} aria-expanded={shown} onClick={() => toggle(region)} />}>
                  <Icon />
                </TooltipTrigger>
                <TooltipContent>{label}</TooltipContent>
              </Tooltip>
            )
          })}
        </div>
      </div>
    </div>
  )

  const withBottom = (main: React.ReactNode) => {
    if (!bottom) return main
    return (
      <ResizablePanelGroup id={`${id}-rows`} orientation="vertical" className="min-h-0 flex-1" defaultLayout={fits(defaultLayout?.rows, ["main", "bottom"])} onLayoutChanged={(next) => saveLayout("rows", next)}>
        <ResizablePanel id="main" minSize="30%">
          {main}
        </ResizablePanel>
        {handleFor("bottom")}
        {dockedPanel("bottom")}
      </ResizablePanelGroup>
    )
  }

  const work = <div className="h-full min-h-0 min-w-0 flex-1 overflow-hidden bg-card">{children}</div>
  const center = (
    <div className="flex h-full min-h-0 flex-col">
      {toolbarPlacement === "center" && toolbarRow}
      <div className="flex min-h-0 flex-1 flex-col">{bottomSpan === "center" ? withBottom(work) : work}</div>
    </div>
  )
  const columnIds = ["left", "center", "right"].filter((r) => r === "center" || (panels[r as "left" | "right"] && docked[r as "left" | "right"]))
  const columns = (
    <ResizablePanelGroup id={`${id}-columns`} orientation="horizontal" className="min-h-0 flex-1" defaultLayout={fits(defaultLayout?.columns, columnIds)} onLayoutChanged={(next) => saveLayout("columns", next)}>
      {dockedPanel("left")}
      {handleFor("left")}
      <ResizablePanel key="center" id="center" minSize="30%">
        {center}
      </ResizablePanel>
      {handleFor("right")}
      {dockedPanel("right")}
    </ResizablePanelGroup>
  )

  return (
    <div ref={ref} className={cn("flex h-full min-h-0 w-full flex-col overflow-hidden bg-card", className)}>
      {toolbarPlacement === "full" && toolbarRow}
      <div className="flex min-h-0 flex-1 flex-col">{bottomSpan === "full" ? withBottom(columns) : columns}</div>
      {statusBar}
      {(["left", "right"] as const).map((side) => {
        const panel = panels[side]
        if (!panel || docked[side]) return null
        return (
          <Sheet key={side} open={openSheet === side} onOpenChange={(open) => setSheet(open ? side : null)}>
            <SheetContent side={side} className="w-80 max-w-[85%] gap-0 bg-card p-0">
              <div className="flex h-12 shrink-0 items-center gap-1 border-b pr-12 pl-3">
                <SheetTitle className="flex-1 truncate text-sm">{panel.label}</SheetTitle>
                {panel.actions}
              </div>
              <SheetDescription className="sr-only">{panel.label} panel</SheetDescription>
              <div className="min-h-0 flex-1 overflow-auto">{panel.content}</div>
            </SheetContent>
          </Sheet>
        )
      })}
    </div>
  )
}
