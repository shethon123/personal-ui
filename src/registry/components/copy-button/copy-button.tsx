import * as React from "react"
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type CopyButtonProps = {
  /** Copied exactly as it is. The button is disabled while this is empty. */
  value: string
  /** Default "Copy". */
  label?: string
  /** Name for screen readers when several buttons have the same label: "Copy order number". */
  ariaLabel?: string
  copiedLabel?: string
  failedLabel?: string
  /** Shows the icon alone; the label becomes its name and tooltip. */
  iconOnly?: boolean
  /** How long the button says how it went, in milliseconds. Default 2000. */
  resultMs?: number
  /** Writes the text, and rejects when that fails. Default: the browser's clipboard. */
  writeText?: (text: string) => Promise<void>
  /** Called with whether the clipboard took the text. */
  onResult?: (copied: boolean) => void
  variant?: "default" | "outline" | "secondary" | "ghost"
  size?: "default" | "xs" | "sm" | "lg"
  disabled?: boolean
  className?: string
}

const ICON_SIZE = { default: "icon", xs: "icon-xs", sm: "icon-sm", lg: "icon-lg" } as const
const ICON = { idle: CopyIcon, copied: CheckIcon, failed: TriangleAlertIcon }

const browserClipboard = (text: string) => navigator.clipboard.writeText(text)

/**
 * Copies a text and says "Copied" only after the clipboard took it, or that it failed. Goes back after a moment, and at
 * once when `value` changes: what was copied is then no longer what is shown.
 */
export function CopyButton({
  value,
  label = "Copy",
  ariaLabel,
  copiedLabel = "Copied",
  failedLabel = "Could not copy",
  iconOnly = false,
  resultMs = 2000,
  writeText = browserClipboard,
  onResult,
  variant = "outline",
  size = "default",
  disabled,
  className,
}: CopyButtonProps) {
  const [result, setResult] = React.useState<{ value: string; copied: boolean } | null>(null)
  const latest = React.useRef(0)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(
    () => () => {
      latest.current++
      clearTimeout(timer.current)
    },
    [],
  )

  const copy = async () => {
    const press = ++latest.current
    let copied = true
    try {
      await writeText(value)
    } catch {
      // The clipboard can be missing (a page without HTTPS) or refused (a permission policy).
      copied = false
    }
    onResult?.(copied)
    if (press !== latest.current) return
    clearTimeout(timer.current)
    setResult({ value, copied })
    timer.current = setTimeout(() => setResult(null), resultMs)
  }

  const shown = result?.value !== value ? "idle" : result.copied ? "copied" : "failed"
  const text = { idle: label, copied: copiedLabel, failed: failedLabel }[shown]
  const Icon = ICON[shown]
  return (
    <>
      <Button
        type="button"
        variant={shown === "idle" || iconOnly ? variant : "outline"}
        size={iconOnly ? ICON_SIZE[size] : size}
        disabled={disabled || value === ""}
        aria-label={shown === "idle" ? (ariaLabel ?? (iconOnly ? label : undefined)) : iconOnly ? text : undefined}
        title={iconOnly ? text : undefined}
        // No fade: the colour changes together with the word.
        className={cn(
          "transition-none",
          shown === "copied" && "text-success hover:text-success",
          shown === "copied" && !iconOnly && "border-success/40 bg-success/10 hover:bg-success/10 dark:border-success/40 dark:bg-success/15 dark:hover:bg-success/15",
          shown === "failed" && "text-destructive hover:text-destructive",
          className,
        )}
        onClick={() => void copy()}
      >
        <Icon />
        {!iconOnly && (
          // The two usual words take their room together, so nothing moves when they change.
          <span className="grid text-start *:col-start-1 *:row-start-1">
            <span aria-hidden className="invisible">{label}</span>
            <span aria-hidden className="invisible">{copiedLabel}</span>
            <span>{text}</span>
          </span>
        )}
      </Button>
      {/* At the top of its box: a hidden text further down could make a page scroll. */}
      <span role="status" className="sr-only top-0 left-0">
        {shown === "idle" ? "" : text}
      </span>
    </>
  )
}
