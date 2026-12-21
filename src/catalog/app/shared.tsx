import * as React from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { categoryMeta } from "./category-meta"
import type { CatalogItem } from "./registry-data"

export function CategoryTile({ category, className }: { category: string; className?: string }) {
  const { icon: Icon, tint } = categoryMeta(category)
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tint, className)} aria-hidden>
      <Icon className="size-1/2" />
    </span>
  )
}

const STATUS_STYLE: Record<CatalogItem["status"], string> = {
  approved: "bg-success/10 text-success",
  experimental: "bg-warning/15 text-warning-foreground dark:text-warning",
  deprecated: "bg-muted text-muted-foreground",
}

export function StatusPill({ status }: { status: CatalogItem["status"] }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium capitalize", STATUS_STYLE[status])}>{status}</span>
}

/** Page frame: consistent padding, title row and optional actions. */
export function Page({
  title,
  description,
  actions,
  children,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-6 px-4 lg:px-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  )
}

/** Monospace block with a copy button. Copy state is announced politely. */
export function CodeBlock({ code, label }: { code: string; label?: string }) {
  const [copied, setCopied] = React.useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      {label && <span className="text-xs text-muted-foreground">{label}</span>}
      <div className="relative rounded-lg border bg-muted/40">
        <pre className="overflow-x-auto p-3 pr-12 font-mono text-xs leading-relaxed">{code}</pre>
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-1.5 right-1.5 size-7"
          aria-label={copied ? "Copied" : "Copy to clipboard"}
          onClick={async () => {
            await navigator.clipboard.writeText(code)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </Button>
        <span role="status" className="sr-only">
          {copied ? "Copied to clipboard" : ""}
        </span>
      </div>
    </div>
  )
}
