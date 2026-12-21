import * as React from "react"
import { ArrowLeftIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

export type MasterDetailProps = {
  /** The list or table of items. Owns its own scrolling. */
  list: React.ReactNode
  /** The selected item's content. Shown only when `hasSelection`. */
  detail: React.ReactNode
  /** Whether an item is selected. On narrow screens this decides which pane is visible. */
  hasSelection: boolean
  /** Called by the Back button on narrow screens; clear the selection here. */
  onBack?: () => void
  /** Accessible name of the Back button, for example "Back to files". */
  backLabel?: string
  /** Shown in the detail pane when nothing is selected (wide screens only). */
  emptyDetail?: React.ReactNode
  /** Width of the list pane on wide screens. */
  listWidth?: "sm" | "md" | "lg"
  className?: string
}

const LIST_WIDTH = { sm: "w-64", md: "w-80", lg: "w-96" }

/**
 * List on the left, details on the right. On narrow screens it shows one pane at a time: the list, then the
 * selected item with a Back button. Fixed list width; use `workspace-split-01` when the user should resize.
 */
export function MasterDetail({ list, detail, hasSelection, onBack, backLabel = "Back to list", emptyDetail, listWidth = "md", className }: MasterDetailProps) {
  const narrow = useIsMobile()

  if (narrow) {
    return (
      <div className={cn("flex h-full min-h-0 w-full flex-col", className)}>
        {hasSelection ? (
          <>
            {onBack && (
              <div className="flex h-10 shrink-0 items-center border-b px-2">
                <Button type="button" variant="ghost" size="sm" onClick={onBack} aria-label={backLabel}>
                  <ArrowLeftIcon data-icon="inline-start" /> Back
                </Button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-auto">{detail}</div>
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-auto">{list}</div>
        )}
      </div>
    )
  }

  return (
    <div className={cn("flex h-full min-h-0 w-full", className)}>
      <div className={cn("min-h-0 shrink-0 overflow-auto border-r", LIST_WIDTH[listWidth])}>{list}</div>
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        {hasSelection ? detail : <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">{emptyDetail ?? "Select an item to see its details."}</div>}
      </div>
    </div>
  )
}
