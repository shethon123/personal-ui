import { useState } from "react"
import { ExternalLinkIcon } from "lucide-react"

import { useDensity } from "@/components/density-provider"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { previewHref } from "@/catalog/preview/params"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { patterns, type Pattern } from "./registry-data"
import { href } from "./router"
import { CodeBlock, Page, Segmented } from "./shared"

const focusable = "outline-none focus-visible:ring-3 focus-visible:ring-ring/50"

function Points({ title, note, points }: { title: string; note?: string; points: string[] }) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border bg-card p-4">
      <h4 className="text-sm font-semibold">{title}</h4>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      <ul className="flex list-disc flex-col gap-1.5 pl-4 text-sm">
        {points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </section>
  )
}

function PatternView({ pattern }: { pattern: Pattern }) {
  const { resolvedTheme } = useTheme()
  const { density } = useDensity()
  const [width, setWidth] = useState<"full" | "narrow">("full")
  const preview = previewHref({ id: `pattern-${pattern.id}`, state: "default", theme: resolvedTheme, density, props: {} })
  return (
    <article aria-labelledby="pattern-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 id="pattern-title" className="text-base font-semibold">{pattern.title}</h3>
          <p className="text-sm text-muted-foreground">{pattern.summary}</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Segmented label="Frame width" value={width} onChange={setWidth} options={[{ value: "full", label: "Full" }, { value: "narrow", label: "Narrow" }]} />
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={preview} target="_blank" rel="noreferrer" />}>
            <ExternalLinkIcon /> New tab
          </Button>
        </div>
      </div>
      <div className="rounded-xl border bg-muted/40 p-3">
        <iframe title={`${pattern.title} example`} src={`${window.location.pathname}${preview}`} className={cn("block h-128 w-full rounded-lg border bg-background", width === "narrow" && "max-w-96")} />
      </div>
      <div className="grid items-start gap-4 @3xl/main:grid-cols-2">
        <Points title="Use when" points={pattern.useWhen} />
        <Points title="Consider instead" points={pattern.considerInstead} />
        <Points title="Behavior to keep" note="So that every app feels familiar." points={pattern.behavior} />
        <Points title="Free to change" note="So that every app keeps its own identity." points={pattern.flexible} />
      </div>
      <p className="text-sm">
        <span className="text-muted-foreground">The example is made with </span>
        {[...pattern.uses.items, ...pattern.uses.primitives].map((id, i) => (
          <span key={id}>
            {i > 0 && ", "}
            <a href={href.item(id)} className={cn("rounded-sm font-mono text-xs text-primary hover:underline", focusable)}>{id}</a>
          </span>
        ))}
      </p>
      <CodeBlock label="Example: one way to do it" code={pattern.example} />
    </article>
  )
}

/** Recipes for whole screens: what to keep, what to change, and a working example of each. */
export function PatternsPage({ id }: { id?: string }) {
  const pattern = id ? patterns.find((p) => p.id === id) : patterns[0]
  return (
    <Page title="Patterns" description="Starting points for whole screens, chosen by what people do. Adapt, combine or skip them; if none suits the app, design its own layout from catalog components.">
      <nav aria-label="Patterns" className="flex flex-wrap gap-2">
        {patterns.map((p) => (
          <a
            key={p.id}
            href={href.patterns(p.id)}
            aria-current={p.id === pattern?.id ? "page" : undefined}
            className={cn("rounded-lg border px-3 py-1.5 text-sm font-medium", focusable, p.id === pattern?.id ? "border-primary bg-primary/10" : "bg-card hover:bg-muted")}
          >
            {p.title}
          </a>
        ))}
      </nav>
      {pattern ? <PatternView pattern={pattern} /> : <EmptyState title="No such pattern" description={`There is no pattern called "${id}". Choose one above.`} />}
    </Page>
  )
}
