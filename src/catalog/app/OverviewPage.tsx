import { ArrowRightIcon, BadgeCheckIcon, BoxesIcon, FlaskConicalIcon, LayersIcon } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MetricStrip } from "@/registry/components/metric-strip/metric-strip"
import { categoryCounts, components, everything, healthSummary, items, registry, registriesConfig, templates } from "./registry-data"
import { href } from "./router"
import { categoryLabel } from "./taxonomy"
import { CategoryTile, CodeBlock, Page, StatusPill } from "./shared"

export function OverviewPage() {
  const approved = everything.filter((i) => i.status === "approved").length
  const experimental = everything.filter((i) => i.status === "experimental").length
  const categories = categoryCounts(components)
  const max = Math.max(...categories.map((c) => c.count), 1)
  const recent = [...items].sort((a, b) => (b.added ?? "").localeCompare(a.added ?? "") || a.title.localeCompare(b.title)).slice(0, 5)
  const health = healthSummary()

  return (
    <Page title="Catalog" description="Reusable UI, from shadcn primitives to complete templates. Find a component, preview it in light and dark, and install just that.">
      <MetricStrip
        items={[
          { id: "components", label: "Components", value: String(components.length), icon: <BoxesIcon />, tone: "primary", hint: `${registry.primitives.length} primitives` },
          { id: "templates", label: "Templates", value: String(templates.length), icon: <LayersIcon />, tone: "info" },
          { id: "approved", label: "Approved", value: String(approved), icon: <BadgeCheckIcon />, tone: "success" },
          { id: "experimental", label: "Experimental", value: String(experimental), icon: <FlaskConicalIcon />, tone: "warning" },
        ]}
      />

      <div className="grid gap-4 @3xl/main:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>By category</CardTitle>
            <CardDescription>Open a category to see its components.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1">
              {categories.map(({ category, count }) => (
                <li key={category}>
                  <a
                    href={href.gallery({ category })}
                    className="group flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <CategoryTile category={category} />
                    <span className="w-44 truncate text-sm font-medium">{categoryLabel(category)}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted group-hover:bg-background">
                      <span className="block h-full rounded-full bg-primary/70" style={{ width: `${(count / max) * 100}%` }} />
                    </span>
                    <span className="w-6 text-right text-sm text-muted-foreground tabular-nums">{count}</span>
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recently added</CardTitle>
            <CardDescription>Newest registry items first.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-1">
              {recent.map((item) => (
                <li key={item.id}>
                  <a
                    href={href.item(item.id)}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <CategoryTile category={item.category} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-medium">{item.title}</span>
                      <span className="truncate text-xs text-muted-foreground">
                        {item.id} · v{item.version}
                      </span>
                    </span>
                    <StatusPill status={item.status} />
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 @3xl/main:grid-cols-3">
        <Card className="@3xl/main:col-span-2">
          <CardHeader>
            <CardTitle>Use this registry</CardTitle>
            <CardDescription>Set up a project once, then install any item by name.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <CodeBlock label="1. In your project's components.json (style must be base-nova)" code={registriesConfig()} />
            <CodeBlock label="2. Apply the theme once" code={`npx ${registry.shadcn} add ${registry.namespace}/${registry.themeItem} --overwrite`} />
            <CodeBlock label="3. Install an item" code={`npx ${registry.shadcn} add ${registry.namespace}/${items[0]?.id ?? "workspace-split-01"}`} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Registry health</CardTitle>
            <CardDescription>{health.total} checks run on every build.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <dl className="grid grid-cols-3 gap-2 text-center">
              {[
                ["Passing", health.pass, "text-success"],
                ["Warnings", health.warn, "text-warning-foreground dark:text-warning"],
                ["Failing", health.fail, "text-destructive"],
              ].map(([label, value, tone]) => (
                <div key={label as string} className="rounded-lg border bg-muted/40 px-2 py-3">
                  <dd className={`text-xl font-semibold tabular-nums ${tone}`}>{value}</dd>
                  <dt className="text-xs text-muted-foreground">{label}</dt>
                </div>
              ))}
            </dl>
            <a href={href.health()} className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
              View all checks <ArrowRightIcon className="size-3.5" />
            </a>
          </CardContent>
        </Card>
      </div>
    </Page>
  )
}
