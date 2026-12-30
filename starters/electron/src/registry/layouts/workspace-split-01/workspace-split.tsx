import * as React from "react"
import { PanelBottomIcon, PanelLeftIcon, PanelRightIcon, PanelTopIcon } from "lucide-react"
import type { Layout, PanelImperativeHandle } from "react-resizable-panels"

import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"

export type WorkspaceSplitProps = {
  /**
   * Stable identifier. Used to namespace the saved layout, so two splits with
   * different ids never share sizes.
   */
  id: string
  /** Main pane (editor, table, canvas). */
  primary: React.ReactNode
  /** Supporting pane (inspector, preview, log). Collapsible. */
  secondary: React.ReactNode
  /** `horizontal` places panes side by side; `vertical` stacks them. */
  orientation?: "horizontal" | "vertical"
  /** Where the secondary pane sits: after (`end`, default) or before (`start`) the primary pane. */
  secondaryPosition?: "start" | "end"
  /** Initial secondary size in percent. Ignored when `defaultLayout` is given. */
  defaultSecondarySize?: number
  /**
   * Smallest size of the primary pane along the split: a number is percent (default 30), `"320px"` is pixels. Panes
   * stacked only because the screen is narrow (`stackOnMobile`), or too small for both minimums together, use the default
   * instead of a pixel value.
   */
  minPrimarySize?: number | `${number}px`
  /** As `minPrimarySize`, for the secondary pane (default 20). */
  minSecondarySize?: number | `${number}px`
  /** Allow hiding the secondary pane (toolbar button, or drag past its minimum). Default true. */
  secondaryCollapsible?: boolean
  defaultSecondaryCollapsed?: boolean
  /** Used in the toggle button's accessible name, e.g. "details" gives "Hide details". */
  secondaryLabel?: string
  /** Content shown at the left of the toolbar strip. */
  toolbar?: React.ReactNode
  /** Restore a saved layout: pane id (`primary` / `secondary`) to percent. */
  defaultLayout?: Layout
  /**
   * Called when a resize or collapse finishes. Persist the layout wherever the host
   * app prefers (localStorage, Electron store, ...). The component never touches storage.
   * `isUserInteraction` is true for a drag, a key on the handle and the collapse button: save only those, so that a
   * layout the window size forced is not kept. Stacked panes report percentages of the height.
   */
  onLayoutChanged?: (layout: Layout, meta: { isUserInteraction: boolean }) => void
  /** Stack the panes on narrow screens. Default true. */
  stackOnMobile?: boolean
  className?: string
}

const TOGGLE_ICON = {
  "horizontal-end": PanelRightIcon,
  "horizontal-start": PanelLeftIcon,
  "vertical-end": PanelBottomIcon,
  "vertical-start": PanelTopIcon,
} as const

const DEFAULT_MIN = { primary: 30, secondary: 20 }

/**
 * Resizable two-pane workspace: a primary pane plus a collapsible secondary pane,
 * separated by a keyboard-accessible, draggable handle. Fills its parent's height.
 */
export function WorkspaceSplit({
  id,
  primary,
  secondary,
  orientation = "horizontal",
  secondaryPosition = "end",
  defaultSecondarySize = 35,
  minPrimarySize = DEFAULT_MIN.primary,
  minSecondarySize = DEFAULT_MIN.secondary,
  secondaryCollapsible = true,
  defaultSecondaryCollapsed = false,
  secondaryLabel = "details",
  toolbar,
  defaultLayout,
  onLayoutChanged,
  stackOnMobile = true,
  className,
}: WorkspaceSplitProps) {
  const isMobile = useIsMobile()
  const effective = stackOnMobile && isMobile ? "vertical" : orientation
  // A width in pixels means nothing as a height, so panes stacked by the narrow screen fall back to the default.
  const restacked = effective !== orientation
  // Pixel minimums that do not fit together would leave a collapsed pane unable to open, so they give way to the default.
  const groupRef = React.useRef<HTMLDivElement>(null)
  const [room, setRoom] = React.useState<number>()
  const inPixels = !restacked && [minPrimarySize, minSecondarySize].some((value) => typeof value === "string")
  React.useLayoutEffect(() => {
    const element = groupRef.current
    if (!element || !inPixels) return
    const measure = () => setRoom(effective === "horizontal" ? element.clientWidth : element.clientHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [inPixels, effective])
  const pixels = (value: number | string) => (typeof value === "string" ? parseFloat(value) : (value / 100) * (room ?? 0))
  const tooSmall = inPixels && room !== undefined && room > 0 && pixels(minPrimarySize) + pixels(minSecondarySize) > room
  const minSize = (value: number | string, fallback: number) =>
    typeof value === "string" && !restacked && !tooSmall ? value : `${typeof value === "number" ? value : fallback}%`
  // The library counts collapse() and expand() as the app's own calls; from the toggle button they are the user's.
  const toggled = React.useRef(false)
  const secondaryRef = React.useRef<PanelImperativeHandle | null>(null)
  const [collapsed, setCollapsed] = React.useState(
    () => (defaultLayout ? defaultLayout.secondary === 0 : defaultSecondaryCollapsed)
  )

  const initialLayout = React.useMemo<Layout>(() => {
    if (defaultLayout) return defaultLayout
    const secondarySize = defaultSecondaryCollapsed ? 0 : defaultSecondarySize
    return { primary: 100 - secondarySize, secondary: secondarySize }
  }, [defaultLayout, defaultSecondaryCollapsed, defaultSecondarySize])

  const primaryPanel = (
    <ResizablePanel id="primary" minSize={minSize(minPrimarySize, DEFAULT_MIN.primary)} defaultSize={`${initialLayout.primary}%`}>
      <div className="h-full min-h-0 overflow-hidden">{primary}</div>
    </ResizablePanel>
  )
  const secondaryPanel = (
    <ResizablePanel
      id="secondary"
      panelRef={secondaryRef}
      collapsible={secondaryCollapsible}
      collapsedSize="0%"
      minSize={minSize(minSecondarySize, DEFAULT_MIN.secondary)}
      defaultSize={`${initialLayout.secondary}%`}
      onResize={() => setCollapsed(secondaryRef.current?.isCollapsed() ?? false)}
    >
      <div className="h-full min-h-0 overflow-hidden" aria-hidden={collapsed || undefined} inert={collapsed || undefined}>
        {secondary}
      </div>
    </ResizablePanel>
  )

  const ToggleIcon = TOGGLE_ICON[`${effective}-${secondaryPosition}`]
  const showToolbar = Boolean(toolbar) || secondaryCollapsible

  return (
    <div className={cn("flex h-full min-h-0 w-full flex-col", className)}>
      {showToolbar && (
        <div className="flex h-10 shrink-0 items-center gap-2 border-b px-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">{toolbar}</div>
          {secondaryCollapsible && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              aria-pressed={!collapsed}
              aria-label={`${collapsed ? "Show" : "Hide"} ${secondaryLabel}`}
              onClick={() => {
                toggled.current = true
                if (collapsed) secondaryRef.current?.expand()
                else secondaryRef.current?.collapse()
                toggled.current = false
              }}
            >
              <ToggleIcon />
            </Button>
          )}
        </div>
      )}
      <div ref={groupRef} className="flex min-h-0 flex-1 flex-col">
        <ResizablePanelGroup
          key={effective}
          id={`${id}-${effective}`}
          orientation={effective}
          defaultLayout={initialLayout}
          onLayoutChanged={(layout, meta) => onLayoutChanged?.(layout, { isUserInteraction: meta.isUserInteraction || toggled.current })}
          className="min-h-0 flex-1"
        >
          {secondaryPosition === "start" ? secondaryPanel : primaryPanel}
          <ResizableHandle withHandle aria-label="Resize panes" />
          {secondaryPosition === "start" ? primaryPanel : secondaryPanel}
        </ResizablePanelGroup>
      </div>
    </div>
  )
}
