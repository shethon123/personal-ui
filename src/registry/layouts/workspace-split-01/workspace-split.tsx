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
  minPrimarySize?: number
  minSecondarySize?: number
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
   */
  onLayoutChanged?: (layout: Layout) => void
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
  minPrimarySize = 30,
  minSecondarySize = 20,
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
    <ResizablePanel id="primary" minSize={`${minPrimarySize}%`} defaultSize={`${initialLayout.primary}%`}>
      <div className="h-full min-h-0 overflow-hidden">{primary}</div>
    </ResizablePanel>
  )
  const secondaryPanel = (
    <ResizablePanel
      id="secondary"
      panelRef={secondaryRef}
      collapsible={secondaryCollapsible}
      collapsedSize="0%"
      minSize={`${minSecondarySize}%`}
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
              onClick={() => (collapsed ? secondaryRef.current?.expand() : secondaryRef.current?.collapse())}
            >
              <ToggleIcon />
            </Button>
          )}
        </div>
      )}
      <ResizablePanelGroup
        key={effective}
        id={`${id}-${effective}`}
        orientation={effective}
        defaultLayout={initialLayout}
        onLayoutChanged={onLayoutChanged}
        className="min-h-0 flex-1"
      >
        {secondaryPosition === "start" ? secondaryPanel : primaryPanel}
        <ResizableHandle withHandle aria-label="Resize panes" />
        {secondaryPosition === "start" ? primaryPanel : secondaryPanel}
      </ResizablePanelGroup>
    </div>
  )
}
