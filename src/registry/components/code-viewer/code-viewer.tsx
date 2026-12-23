import * as React from "react"
import { CheckIcon, CopyIcon, TriangleAlertIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type CodeViewerProps = {
  code: string
  /** Shown in the header, for example "json" or "report.py". Plain label; there is no syntax colouring. */
  label?: string
  lineNumbers?: boolean
  /** Wrap long lines instead of scrolling sideways. */
  wrap?: boolean
  /** 1-based line numbers to emphasise. */
  highlightLines?: number[]
  /** Shown when `code` is empty. */
  emptyMessage?: string
  /** Size with classes, for example `max-h-72`. The body scrolls. */
  className?: string
}

const COPY_LABEL = { idle: "Copy code", copied: "Copied", failed: "Could not copy" }

/** Read-only monospace text with line numbers and a copy button: code, JSON, config files, command output. */
export function CodeViewer({ code, label, lineNumbers = true, wrap, highlightLines = [], emptyMessage = "Nothing to show.", className }: CodeViewerProps) {
  const [copy, setCopy] = React.useState<"idle" | "copied" | "failed">("idle")
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopy("copied")
    } catch {
      // The clipboard can be missing (a page without HTTPS) or refused (a permission policy).
      setCopy("failed")
    }
    setTimeout(() => setCopy("idle"), 1500)
  }
  const lines = code === "" ? [] : code.replace(/\n$/, "").split("\n")
  return (
    <div className={cn("flex min-h-0 flex-col overflow-hidden rounded-lg border bg-muted/30", className)}>
      <div className="flex h-8 shrink-0 items-center justify-between border-b px-3 text-xs text-muted-foreground">
        <span className="font-mono">{label ?? ""}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          disabled={lines.length === 0}
          aria-label={COPY_LABEL[copy]}
          title={copy === "failed" ? COPY_LABEL.failed : "Copy"}
          onClick={copyCode}
        >
          {copy === "copied" ? <CheckIcon /> : copy === "failed" ? <TriangleAlertIcon className="text-destructive" /> : <CopyIcon />}
        </Button>
        <span role="status" className="sr-only">
          {copy === "idle" ? "" : COPY_LABEL[copy]}
        </span>
      </div>
      {lines.length === 0 ? (
        <p className="p-4 text-center text-sm text-muted-foreground">{emptyMessage}</p>
      ) : (
        <pre tabIndex={0} aria-label={label ? `${label} contents` : "Code"} className="min-h-0 flex-1 overflow-auto py-2 font-mono text-xs leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <code className="grid">
            {lines.map((line, i) => (
              <span key={i} className={cn("flex px-3", highlightLines.includes(i + 1) && "bg-primary/10")}>
                {lineNumbers && (
                  <span aria-hidden className="mr-3 w-8 shrink-0 text-right text-muted-foreground/70 select-none tabular-nums">
                    {i + 1}
                  </span>
                )}
                <span className={cn("min-w-0 flex-1", wrap ? "break-all whitespace-pre-wrap" : "whitespace-pre")}>{line || " "}</span>
              </span>
            ))}
          </code>
        </pre>
      )}
    </div>
  )
}
