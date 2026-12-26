import * as React from "react"
import { ArrowLeftIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useElementWidth } from "@/hooks/use-element-width"
import { cn } from "@/lib/utils"

export type MasterDetailProps = {
  /** The list or table of items. Owns its own scrolling. Stays mounted while a narrow layout shows the details. */
  list: React.ReactNode
  /** The selected item's content. Shown only when `hasSelection`. */
  detail: React.ReactNode
  /** Whether an item is selected. In a narrow layout this decides which pane is visible. */
  hasSelection: boolean
  /** Called by the Back button in a narrow layout; clear the selection here. */
  onBack?: () => void
  /** Accessible name of the Back button, for example "Back to files". */
  backLabel?: string
  /** Shown in the detail pane when nothing is selected (wide layouts only). */
  emptyDetail?: React.ReactNode
  /** Width of the list pane in a wide layout. */
  listWidth?: "sm" | "md" | "lg"
  className?: string
}

const LIST_WIDTH = { sm: "w-64", md: "w-80", lg: "w-96" }
/** Below this width of its own, not of the window, it shows one pane at a time. */
const NARROW = 640

/** Focuses a pane that is not a control. The tabindex goes again, so Tab treats the pane as it did before. */
function focusPane(pane: HTMLElement) {
  pane.tabIndex = -1
  pane.addEventListener("blur", () => pane.removeAttribute("tabindex"), { once: true })
  pane.focus()
}

/**
 * List on the left, details on the right. Where there is little room it shows one pane at a time: the list, then the
 * selected item with a Back button that returns to the same place in the list. Fixed list width; use `workspace-split-01`
 * when the user should resize. Fills its parent's height.
 */
export function MasterDetail({ list, detail, hasSelection, onBack, backLabel = "Back to list", emptyDetail, listWidth = "md", className }: MasterDetailProps) {
  const [ref, width] = useElementWidth()
  const narrow = width !== null && width < NARROW
  const shown = !narrow ? "both" : hasSelection ? "detail" : "list"

  const listPane = React.useRef<HTMLDivElement>(null)
  const detailPane = React.useRef<HTMLDivElement>(null)
  const detailScroller = React.useRef<HTMLDivElement>(null)
  const back = React.useRef<HTMLButtonElement>(null)
  /** What was used in the list to open the details, to go back to. */
  const opener = React.useRef<HTMLElement | null>(null)

  // Hiding a pane would drop the keyboard focus that is in it, so it moves along. Focus that is elsewhere stays there.
  const before = React.useRef(shown)
  React.useLayoutEffect(() => {
    const from = before.current
    before.current = shown
    if (from === shown || !listPane.current || !detailPane.current || !detailScroller.current) return
    const active = document.activeElement
    if (shown === "detail") {
      detailScroller.current.scrollTop = 0
      if (!(active instanceof HTMLElement) || !listPane.current.contains(active)) return
      opener.current = active
      if (back.current) back.current.focus()
      else focusPane(detailScroller.current)
    } else if (from === "detail") {
      // The focused control may have gone with the details; when only the Back button went, it is still the active element.
      const left = shown === "list" ? active === document.body || detailPane.current.contains(active) : active === back.current
      if (!left) return
      if (opener.current && listPane.current.contains(opener.current)) opener.current.focus()
      else focusPane(listPane.current)
    }
  }, [shown])

  return (
    <div ref={ref} className={cn("flex h-full min-h-0 w-full", className)}>
      <div ref={listPane} hidden={shown === "detail"} className={cn("min-h-0 overflow-auto", narrow ? "min-w-0 flex-1" : cn("shrink-0 border-r", LIST_WIDTH[listWidth]))}>
        {list}
      </div>
      <div ref={detailPane} hidden={shown === "list"} className="flex min-h-0 min-w-0 flex-1 flex-col">
        {onBack && (
          <div hidden={!narrow} className="flex h-10 shrink-0 items-center border-b px-2">
            <Button ref={back} type="button" variant="ghost" size="sm" onClick={onBack} aria-label={backLabel}>
              <ArrowLeftIcon data-icon="inline-start" /> Back
            </Button>
          </div>
        )}
        <div ref={detailScroller} className="min-h-0 flex-1 overflow-auto">
          {hasSelection ? detail : !narrow && <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">{emptyDetail ?? "Select an item to see its details."}</div>}
        </div>
      </div>
    </div>
  )
}
