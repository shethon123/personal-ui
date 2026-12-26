import { useEffect, useState } from "react"
import { BoxesIcon, FlaskConicalIcon, HeartPulseIcon, ShoppingBasketIcon, LayersIcon, LayoutGridIcon, RouteIcon, SearchIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { DashboardLayout } from "@/registry/blocks/dashboard-01/dashboard-layout"
import { SiteHeader } from "@/registry/components/site-header/site-header"
import { DensityToggle } from "@/catalog/DensityToggle"
import { LazyRoute } from "@/catalog/LazyRoute"
import { pages } from "@/catalog/routes"
import { ThemeToggle } from "@/catalog/ThemeToggle"
import { CatalogSidebar } from "./CatalogSidebar"
import { CollectionSheet } from "./CollectionSheet"
import { CollectionsPage } from "./CollectionsPage"
import { useCollections } from "@/catalog/collections/store"
import { GalleryPage } from "./GalleryPage"
import { OverviewPage } from "./OverviewPage"
import { PatternsPage } from "./PatternsPage"
import { components, everything, findItem, healthSummary, patterns } from "./registry-data"
import { go, href, parseHash, useHash, type Route } from "./router"

function Palette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const pick = (to: string) => {
    go(to)
    onOpenChange(false)
  }
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Command palette" description="Jump to a page or an item">
      <Command>
        <CommandInput placeholder="Search components, templates and pages" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup heading="Pages">
            <CommandItem onSelect={() => pick(href.overview())}>Overview</CommandItem>
            <CommandItem onSelect={() => pick(href.patterns())}>Patterns</CommandItem>
            <CommandItem onSelect={() => pick(href.gallery())}>Components</CommandItem>
            <CommandItem onSelect={() => pick(href.templates())}>Templates</CommandItem>
            <CommandItem onSelect={() => pick(href.collections())}>Collections</CommandItem>
            <CommandItem onSelect={() => pick(href.health())}>Registry health</CommandItem>
            <CommandItem onSelect={() => pick(href.lab())}>Layout lab</CommandItem>
          </CommandGroup>
          <CommandGroup heading="Components and templates">
            {everything.map((i) => (
              <CommandItem key={i.id} value={`${i.title} ${i.id} ${i.level} ${i.tags.join(" ")} ${i.scenarios.join(" ")}`} onSelect={() => pick(href.item(i.id))}>
                {i.title}
                <span className="ml-2 font-mono text-xs text-muted-foreground">{i.id}</span>
                <span className="ml-auto text-xs text-muted-foreground">{i.level}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

const TITLES: Record<Route["name"], string> = { overview: "Overview", gallery: "Components", item: "Item", collections: "Collections", foundation: "Foundations", health: "Registry health", lab: "Layout lab", patterns: "Patterns" }

export function CatalogApp() {
  const hash = useHash()
  const route = parseHash(hash) ?? { name: "overview" as const }
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [collectionOpen, setCollectionOpen] = useState(false)
  const { selection, saved } = useCollections()
  const failing = healthSummary().fail

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        e.stopPropagation()
        setPaletteOpen((o) => !o)
      }
    }
    document.addEventListener("keydown", onKey, true)
    return () => document.removeEventListener("keydown", onKey, true)
  }, [])

  const gallery = route.name === "gallery" ? route : null
  const activeCategory = gallery?.query.get("category") ?? null
  const activeLevel = gallery?.query.get("level") ?? null
  const viewing = route.name === "item" ? findItem(route.id) : undefined
  const inTemplates = gallery?.scope === "templates" || viewing?.level === "template"
  const inComponents = (gallery?.scope === "components" && !activeCategory && !activeLevel)
  const title = gallery?.scope === "templates" ? "Templates" : route.name === "item" ? (viewing?.title ?? "Item") : route.name === "foundation" ? "Design system" : TITLES[route.name]
  const levelLink = (level: "primitive" | "composite" | "layout", label: string, icon: React.ReactNode) => ({
    title: `${label} (${components.filter((c) => c.level === level).length})`,
    icon,
    isActive: activeLevel === level,
    url: href.gallery({ level }),
  })

  return (
    <>
      <DashboardLayout
        sidebar={
          <CatalogSidebar
            brand={{
              name: "Personal UI",
              href: href.overview(),
              icon: (
                <span className="flex size-6 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <LayersIcon className="size-3.5" />
                </span>
              ),
            }}
            navMain={[
              { title: "Overview", icon: <LayoutGridIcon />, isActive: route.name === "overview", url: href.overview() },
              { title: `Patterns (${patterns.length})`, icon: <RouteIcon />, isActive: route.name === "patterns", url: href.patterns() },
              { title: `All components (${components.length})`, icon: <BoxesIcon />, isActive: inComponents, url: href.gallery() },
              { title: `Collections (${saved.length})`, icon: <ShoppingBasketIcon />, isActive: route.name === "collections", url: href.collections() },
              { title: failing ? `Health (${failing} failing)` : "Health", icon: <HeartPulseIcon />, isActive: route.name === "health", url: href.health() },
              { title: "Layout lab", icon: <FlaskConicalIcon />, isActive: route.name === "lab", url: href.lab() },
            ]}
            activeCategory={route.name === "foundation" ? route.id : inTemplates ? "templates" : (activeCategory ?? (viewing && route.name === "item" ? viewing.category : null))}
            levels={[levelLink("primitive", "Primitives", <LayersIcon />), levelLink("composite", "Composites", <LayersIcon />), levelLink("layout", "Layouts", <LayersIcon />)]}
          />
        }
        header={
          <SiteHeader title={title}>
            <Button variant="outline" size="sm" className="w-56 justify-start gap-2 font-normal text-muted-foreground" onClick={() => setPaletteOpen(true)}>
              <SearchIcon />
              <span>Search</span>
              <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
            </Button>
            <Button variant="outline" size="sm" onClick={() => setCollectionOpen(true)}>
              <ShoppingBasketIcon /> Collection
              <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums" aria-label={`${selection.length} selected`}>
                {selection.length}
              </span>
            </Button>
            {/* The lab has these in its own preview toolbar. */}
            {route.name !== "lab" && (
              <>
                <DensityToggle />
                <ThemeToggle />
              </>
            )}
          </SiteHeader>
        }
      >
        {route.name === "overview" && <OverviewPage />}
        {route.name === "gallery" && <GalleryPage key={`${route.scope}?${route.query.toString()}`} scope={route.scope} query={route.query} />}
        {route.name === "item" && <LazyRoute key="item"><pages.item key={route.id} id={route.id} /></LazyRoute>}
        {route.name === "foundation" && <LazyRoute key="foundation"><pages.foundation key={route.id} id={route.id} /></LazyRoute>}
        {route.name === "patterns" && <PatternsPage key={route.id} id={route.id} />}
        {route.name === "collections" && <CollectionsPage />}
        {route.name === "health" && <LazyRoute key="health"><pages.health /></LazyRoute>}
        {route.name === "lab" && <LazyRoute key="lab"><pages.lab id={route.id} /></LazyRoute>}
      </DashboardLayout>
      <Palette open={paletteOpen} onOpenChange={setPaletteOpen} />
      <CollectionSheet open={collectionOpen} onOpenChange={setCollectionOpen} />
    </>
  )
}
