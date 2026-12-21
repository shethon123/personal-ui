import { useState } from "react"
import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react"

import { useDensity, type Density } from "@/components/density-provider"
import { useTheme } from "@/components/theme-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { EmptyState } from "@/registry/blocks/feedback-01"
import { findItem, registry, registriesConfig, type CatalogItem } from "./registry-data"
import { href } from "./router"
import { titleCase } from "./category-meta"
import { CategoryTile, CodeBlock, StatusPill } from "./shared"

const WIDTHS = { desktop: "100%", tablet: "768px", mobile: "420px" } as const
type Width = keyof typeof WIDTHS

const previewUrl = (route: string) => `${window.location.pathname}#${route}`

function Segmented<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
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

function PreviewPanel({ item }: { item: CatalogItem }) {
  const [route, setRoute] = useState(item.previews[0].route)
  const [width, setWidth] = useState<Width>("desktop")
  const { resolvedTheme, setTheme } = useTheme()
  const { density, setDensity } = useDensity()

  return (
    <section aria-label="Live preview" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {item.previews.length > 1 && (
          <Segmented label="Preview variant" value={route} onChange={setRoute} options={item.previews.map((p) => ({ value: p.route, label: p.label }))} />
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented label="Window width" value={width} onChange={setWidth} options={[{ value: "desktop", label: "Desktop" }, { value: "tablet", label: "Tablet" }, { value: "mobile", label: "Mobile" }]} />
          <Segmented label="Theme" value={resolvedTheme} onChange={setTheme} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} />
          <Segmented<Density> label="Density" value={density} onChange={setDensity} options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }]} />
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={previewUrl(route)} target="_blank" rel="noreferrer" />}>
            <ExternalLinkIcon /> Open
          </Button>
        </div>
      </div>
      <div className="rounded-xl border bg-muted/40 p-3">
        <iframe
          key={route}
          title={`${item.title} preview`}
          src={previewUrl(route)}
          style={{ maxWidth: WIDTHS[width] }}
          className="mx-auto block h-[560px] w-full rounded-lg border bg-background transition-[max-width]"
        />
      </div>
    </section>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  )
}

function OverviewTab({ item }: { item: CatalogItem }) {
  const d = item.dependencies
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Fact label="Category">{titleCase(item.category)}</Fact>
        <Fact label="Platforms">{item.platforms.join(", ")}</Fact>
        <Fact label="Version">{item.version}</Fact>
        <Fact label="Added">{item.added ?? "Not committed yet"}</Fact>
        <Fact label="Source">{item.source}</Fact>
        <Fact label="License">{item.license}</Fact>
        <Fact label="Kind">{item.kind}</Fact>
        <Fact label="Status">
          <StatusPill status={item.status} />
        </Fact>
      </dl>
      <div className="flex flex-wrap gap-1.5">
        {item.tags.map((t) => (
          <Badge key={t} variant="secondary" className="font-normal">
            {t}
          </Badge>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Depends on</h3>
          <ul className="flex flex-col gap-1.5 text-sm">
            {d.requires.map((r) => (
              <li key={r}>
                <a className="font-medium text-primary hover:underline" href={href.item(r)}>
                  {r}
                </a>{" "}
                <span className="text-muted-foreground">(catalog item)</span>
              </li>
            ))}
            {d.shadcn.length > 0 && (
              <li>
                <span className="text-muted-foreground">shadcn: </span>
                {d.shadcn.join(", ")}
              </li>
            )}
            {d.npm.length > 0 && (
              <li>
                <span className="text-muted-foreground">npm: </span>
                <span className="font-mono text-xs">{d.npm.join(", ")}</span>
              </li>
            )}
            {d.ships.length > 0 && (
              <li>
                <span className="text-muted-foreground">customised primitive: </span>
                <span className="font-mono text-xs">{d.ships.join(", ")}</span>
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Exports</h3>
          <ul className="flex flex-wrap gap-1.5">
            {item.exports.map((e) => (
              <li key={e} className="rounded-md border bg-muted/40 px-2 py-0.5 font-mono text-xs">
                {e}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function UsageTab({ item }: { item: CatalogItem }) {
  if (!item.example) return <EmptyState title="No example yet" description="Add an example.tsx to this item's folder; it is type-checked with the app." />
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        A minimal, working example. It is type-checked with the app, so it cannot drift from the API. Agents get the same snippet from{" "}
        <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">node scripts/ui.mjs info {item.id}</code>.
      </p>
      <CodeBlock code={item.example.trimEnd()} />
    </div>
  )
}

function ApiTab({ item }: { item: CatalogItem }) {
  const entries = Object.entries(item.api)
  if (entries.length === 0) {
    return <EmptyState title="No documented props" description="None of this item's exports declare a *Props type." />
  }
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">Generated from the TypeScript props types. Only props declared by this item are listed.</p>
      {entries.map(([name, props]) => (
        <section key={name} className="flex flex-col gap-2">
          <h3 className="font-mono text-sm font-semibold">{name}</h3>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader className="bg-muted">
                <TableRow>
                  <TableHead className="w-48">Prop</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {props.map((p) => (
                  <TableRow key={p.name}>
                    <TableCell className="align-top font-mono text-xs">
                      {p.name}
                      {p.required && <span className="ml-1 text-destructive" title="Required">*</span>}
                    </TableCell>
                    <TableCell className="max-w-md align-top font-mono text-xs break-words whitespace-normal text-muted-foreground">{p.type}</TableCell>
                    <TableCell className="align-top text-sm whitespace-normal">{p.description || <span className="text-muted-foreground">-</span>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ))}
    </div>
  )
}

function FilesTab({ item }: { item: CatalogItem }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        These files install to the same paths in your project. {item.source.startsWith("shadcn") ? "Imported item: see licenses/THIRD_PARTY.md for provenance and the license text." : "Original work."}
      </p>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead>Path</TableHead>
              <TableHead className="w-36">Type</TableHead>
              <TableHead className="w-20 text-right">Lines</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {item.files.map((f) => (
              <TableRow key={f.path}>
                <TableCell className="font-mono text-xs">{f.path}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{f.type.replace("registry:", "")}</TableCell>
                <TableCell className="text-right text-sm tabular-nums">{f.lines}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function InstallTab({ item }: { item: CatalogItem }) {
  return (
    <div className="flex flex-col gap-5">
      <CodeBlock label="Install" code={item.install.command} />
      <p className="text-sm text-muted-foreground">
        This also installs the items and shadcn primitives it depends on, and adds its npm packages ({item.dependencies.npm.length || "none"}).
        {item.dependencies.ships.length > 0 && ` It replaces ${item.dependencies.ships.join(", ")} with a customised version.`}
      </p>
      <details className="rounded-lg border p-3 text-sm">
        <summary className="cursor-pointer font-medium">First time in this project?</summary>
        <div className="mt-3 flex flex-col gap-4">
          <CodeBlock label="Add the registry to components.json (style must be base-nova)" code={registriesConfig()} />
          <CodeBlock label="Apply the Calm theme once (needs --overwrite to replace the default colours)" code={`npx shadcn@latest add ${registry.namespace}/${registry.themeItem} --overwrite`} />
          <CodeBlock label="Optional: theme and density providers" code={`npx shadcn@latest add ${registry.namespace}/${registry.providersItem} --overwrite`} />
        </div>
      </details>
      <CodeBlock label="Or by URL (dependencies still resolve through the namespace above)" code={`npx shadcn@latest add ${item.install.url}`} />
    </div>
  )
}

export function ItemPage({ id }: { id: string }) {
  const item = findItem(id)
  if (!item) {
    return (
      <div className="px-4 lg:px-6">
        <div className="rounded-lg border border-dashed">
          <EmptyState title="Item not found" description={`There is no item called "${id}" in the registry.`}>
            <Button size="sm" variant="outline" nativeButton={false} render={<a href={href.gallery()} />}>
              Back to gallery
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-6 px-4 lg:px-6">
      <div className="flex flex-col gap-3">
        <a href={href.gallery()} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-3.5" /> Gallery
        </a>
        <div className="flex flex-wrap items-start gap-3">
          <CategoryTile category={item.category} className="size-11" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{item.title}</h2>
              <StatusPill status={item.status} />
              <span className="text-xs text-muted-foreground">v{item.version}</span>
            </div>
            <span className="font-mono text-xs text-muted-foreground">{item.id}</span>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{item.summary}</p>
          </div>
        </div>
      </div>

      <PreviewPanel key={item.id} item={item} />

      <Tabs defaultValue="overview" className="gap-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="api">API</TabsTrigger>
          <TabsTrigger value="files">Files ({item.files.length})</TabsTrigger>
          <TabsTrigger value="install">Install</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <OverviewTab item={item} />
        </TabsContent>
        <TabsContent value="usage">
          <UsageTab item={item} />
        </TabsContent>
        <TabsContent value="api">
          <ApiTab item={item} />
        </TabsContent>
        <TabsContent value="files">
          <FilesTab item={item} />
        </TabsContent>
        <TabsContent value="install">
          <InstallTab item={item} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
