import * as React from "react"
import { CheckIcon, CopyIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { collections, useCollections } from "@/catalog/collections/store"
import { cn } from "@/lib/utils"
import { categoryMeta } from "./category-meta"
import { LEVEL_LABEL, type CatalogItem } from "./registry-data"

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
            try {
              await navigator.clipboard.writeText(code)
            } catch {
              toast.error("Could not copy. Select the text and copy it by hand.")
              return
            }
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

export function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <ToggleGroup multiple={false} value={[value]} onValueChange={(v) => v[0] && onChange(v[0] as T)} variant="outline" size="sm" aria-label={label}>
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value}>
          {o.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

const LEVEL_STYLE: Record<CatalogItem["level"], string> = {
  primitive: "bg-secondary text-secondary-foreground",
  composite: "bg-primary/10 text-sidebar-accent-foreground dark:text-primary",
  layout: "bg-info/10 text-info",
  template: "bg-chart-4/20 text-foreground",
}

export function LevelPill({ level }: { level: CatalogItem["level"] }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", LEVEL_STYLE[level])}>{LEVEL_LABEL[level]}</span>
}

/** Adds a component to the collection, or removes it when it is already there. */
export function AddButton({ id, title, size = "sm", className }: { id: string; title: string; size?: "xs" | "sm"; className?: string }) {
  const { selection } = useCollections()
  const selected = selection.some((s) => s.id === id)
  return (
    <Button variant={selected ? "secondary" : "outline"} size={size} aria-pressed={selected} aria-label={`${selected ? "Remove" : "Add"} ${title} ${selected ? "from" : "to"} collection`} className={className} onClick={() => collections.toggle(id)}>
      {selected ? <CheckIcon /> : <PlusIcon />}
      {selected ? "Added" : "Add"}
    </Button>
  )
}
