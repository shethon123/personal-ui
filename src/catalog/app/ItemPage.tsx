import { useEffect, useState } from "react"
import { ArrowLeftIcon, ExternalLinkIcon } from "lucide-react"

import { useDensity, type Density } from "@/components/density-provider"
import { useTheme } from "@/components/theme-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { ComponentStage } from "./ComponentStage"
import { findItem, registry, registriesConfig, usedBy, type CatalogItem } from "./registry-data"
import { href } from "./router"
import { categoryLabel } from "./taxonomy"
import { AddButton, CategoryTile, CodeBlock, LevelPill, Segmented, StatusPill } from "./shared"

const WIDTHS = { desktop: "100%", tablet: "768px", mobile: "420px" } as const
type Width = keyof typeof WIDTHS

const previewUrl = (route: string) => `${window.location.pathname}#${route}`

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
  const users = usedBy(item.id)
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Use it for</h3>
          <ul className="list-disc pl-5 text-sm text-muted-foreground">
            {item.scenarios.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">Supported states</h3>
          <ul className="flex flex-wrap gap-1.5">
            {item.states.map((s) => (
              <li key={s} className="rounded-md border bg-muted/40 px-2 py-0.5 text-xs">
                {s}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <Fact label="Level">
          <LevelPill level={item.level} />
        </Fact>
        <Fact label="Category">{categoryLabel(item.category)}</Fact>
        <Fact label="Platforms">{item.platforms.join(", ")}</Fact>
        <Fact label={item.level === "primitive" ? "Style" : "Version"}>{item.version}</Fact>
        {item.level !== "primitive" && <Fact label="Added">{item.added ?? "Not committed yet"}</Fact>}
        <Fact label="Source">{item.source}</Fact>
        <Fact label="License">{item.license}</Fact>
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
          <h3 className="text-sm font-medium">Built from</h3>
          <ul className="flex flex-col gap-1.5 text-sm">
            {d.requires.length + d.shadcn.length + d.npm.length + d.ships.length === 0 && <li className="text-muted-foreground">Nothing else: it stands alone.</li>}
            {d.requires.map((r) => (
              <li key={r}>
                <a className="font-medium text-primary hover:underline" href={href.item(r)}>
                  {r}
                </a>{" "}
                <span className="text-muted-foreground">({findItem(r)?.level ?? "item"})</span>
              </li>
            ))}
            {d.shadcn.length > 0 && (
              <li>
                <span className="text-muted-foreground">primitives: </span>
                {d.shadcn.map((p, i) => (
                  <span key={p}>
                    {i > 0 && ", "}
                    {findItem(p) ? (
                      <a className="font-medium text-primary hover:underline" href={href.item(p)}>
                        {p}
                      </a>
                    ) : (
                      p
                    )}
                  </span>
                ))}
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
                <span className="text-muted-foreground">our own files: </span>
                <span className="font-mono text-xs">{d.ships.join(", ")}</span>
              </li>
            )}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-medium">{users.length ? "Used by" : "Exports"}</h3>
          {users.length > 0 && (
            <ul className="flex flex-col gap-1.5 text-sm">
              {users.map((u) => (
                <li key={u.id}>
                  <a className="font-medium text-primary hover:underline" href={href.item(u.id)}>
                    {u.id}
                  </a>{" "}
                  <span className="text-muted-foreground">({u.level})</span>
                </li>
              ))}
            </ul>
          )}
          {users.length > 0 && <h3 className="mt-2 text-sm font-medium">Exports</h3>}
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
  const primitive = item.level === "primitive"
  const entries = Object.entries(item.api ?? {})
  if (entries.length === 0) {
    return <EmptyState title="No documented props" description={primitive ? "This primitive adds no props of its own to the element or library part it renders. The Source tab shows its code." : "None of this item's exports declare a *Props type."} />
  }
  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-muted-foreground">
        Generated from the TypeScript props types. {primitive ? "Listed are this file's own props, its variants among them, and the library props most used. An app's copy from shadcn may differ." : "Only props declared by this item are listed."}
      </p>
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

// Source is loaded on demand from the files themselves, so the catalog never carries a second copy of it.
const sources = import.meta.glob(["/src/registry/**/*.{ts,tsx}", "/src/components/ui/*.tsx", "/src/hooks/*.ts"], { query: "?raw", import: "default" }) as Record<string, () => Promise<string>>

function SourceTab({ item }: { item: CatalogItem }) {
  const [path, setPath] = useState(item.files[0]?.path ?? "")
  const [loaded, setLoaded] = useState<{ path: string; code: string } | null>(null)
  const load = sources[`/${path}`]
  useEffect(() => {
    let live = true
    if (load) void load().then((code) => live && setLoaded({ path, code }))
    return () => {
      live = false
    }
  }, [load, path])
  const code = !load ? "" : loaded?.path === path ? loaded.code : null
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        {item.level === "primitive"
          ? item.customized
            ? "Our customised version of the shadcn/ui source. The registry delivers it."
            : "The shadcn/ui source this project uses. It is not copied into the registry; installing runs the shadcn CLI."
          : "These files install to the same paths in your project."}{" "}
        {item.source.startsWith("shadcn") && item.level !== "primitive" ? "Imported item: see licenses/THIRD_PARTY.md for provenance and the license text." : ""}
      </p>
      <div className="grid gap-4 @3xl/main:grid-cols-[18rem_minmax(0,1fr)]">
        <ul className="flex flex-col gap-1" aria-label="Files">
          {item.files.map((f) => (
            <li key={f.path}>
              <button
                type="button"
                aria-pressed={f.path === path}
                onClick={() => setPath(f.path)}
                className="flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-pressed:bg-muted"
              >
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{f.path.split("/").slice(-2).join("/")}</span>
                <span className="text-xs text-muted-foreground tabular-nums">{f.lines}</span>
              </button>
            </li>
          ))}
        </ul>
        {code === null ? <div aria-busy className="h-48 animate-pulse rounded-lg border bg-muted/40" /> : <CodeBlock label={path} code={code || "(source not available in this build)"} />}
      </div>
    </div>
  )
}

function InstallTab({ item }: { item: CatalogItem }) {
  // A customised primitive comes from the registry item that owns it, which can have another name (sonner: app-providers).
  const owner = item.customized ? item.install.names?.[0].split("/").pop() : undefined
  const cli = `node scripts/ui.mjs install ${owner ?? item.id}`
  const ships = item.dependencies.ships.length > 0 && ` It also brings our own version of ${item.dependencies.ships.join(", ")}.`
  if (item.level === "primitive") {
    return (
      <div className="flex flex-col gap-5">
        <CodeBlock label="Install with shadcn" code={item.install.command} />
        <CodeBlock label="Or with the agent CLI" code={cli} />
        <p className="text-sm text-muted-foreground">
          {owner
            ? `This primitive is customised in personal-ui. The command installs our version${owner === item.id ? "" : `, which comes with ${owner}`}; shadcn's own name for it would install the standard one.`
            : "Primitives are the standard shadcn/ui source for your project's style. They are not duplicated in the personal-ui registry."}
          {ships}
        </p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-5">
      <CodeBlock label="Install" code={item.install.command} />
      <CodeBlock label="Or with the agent CLI" code={cli} />
      <p className="text-sm text-muted-foreground">
        This also installs the items and shadcn primitives it depends on, and adds its npm packages ({item.dependencies.npm.length || "none"}).
        {ships}
      </p>
      <details className="rounded-lg border p-3 text-sm">
        <summary className="cursor-pointer font-medium">First time in this project?</summary>
        <div className="mt-3 flex flex-col gap-4">
          <CodeBlock label="Add the registry to components.json (style must be base-nova)" code={registriesConfig()} />
          <CodeBlock label="Apply the Calm theme once (needs --overwrite to replace the default colours)" code={`npx ${registry.shadcn} add ${registry.namespace}/${registry.themeItem} --overwrite`} />
          <CodeBlock label="Optional: theme and density providers" code={`npx ${registry.shadcn} add ${registry.namespace}/${registry.providersItem} --overwrite`} />
        </div>
      </details>
      <CodeBlock label="Or by URL (dependencies still resolve through the namespace above)" code={`npx ${registry.shadcn} add ${item.install.url}`} />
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
              Back to components
            </Button>
          </EmptyState>
        </div>
      </div>
    )
  }
  const isTemplate = item.level === "template"
  return (
    <div className="flex flex-col gap-6 px-4 lg:px-6">
      <div className="flex flex-col gap-3">
        <a href={isTemplate ? href.templates() : href.gallery()} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeftIcon className="size-3.5" /> {isTemplate ? "Templates" : "Components"}
        </a>
        <div className="flex flex-wrap items-start gap-3">
          <CategoryTile category={item.category} className="size-11" />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold">{item.title}</h2>
              <LevelPill level={item.level} />
              <StatusPill status={item.status} />
              <span className="text-xs text-muted-foreground">{item.level === "primitive" ? "shadcn/ui" : `v${item.version}`}</span>
            </div>
            <span className="font-mono text-xs text-muted-foreground">{item.id}</span>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{item.purpose}</p>
          </div>
          <AddButton id={item.id} title={item.title} />
        </div>
      </div>

      {isTemplate ? <PreviewPanel key={item.id} item={item} /> : <ComponentStage key={item.id} item={item} />}

      <Tabs defaultValue="overview" className="gap-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="api">API</TabsTrigger>
          <TabsTrigger value="files">Source ({item.files.length})</TabsTrigger>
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
          <SourceTab item={item} />
        </TabsContent>
        <TabsContent value="install">
          <InstallTab item={item} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
