import { useEffect, useState } from "react"
import { HeartPulseIcon, LayersIcon, LayoutGridIcon, LibraryBigIcon, SearchIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { AppSidebar, DashboardLayout, SiteHeader } from "@/registry/blocks/dashboard-01"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"
import { categoryMeta, titleCase } from "./category-meta"
import { GalleryPage } from "./GalleryPage"
import { HealthPage } from "./HealthPage"
import { ItemPage } from "./ItemPage"
import { OverviewPage } from "./OverviewPage"
import { categoryCounts, findItem, healthSummary, items } from "./registry-data"
import { go, href, parseHash, useHash, type Route } from "./router"

function Palette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const pick = (to: string) => {
    go(to)
    onOpenChange(false)
  }
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Command palette" description="Jump to a page or an item">
      <Command>
        <CommandInput placeholder="Search items and pages" />
        <CommandList>
          <CommandEmpty>No results.</CommandEmpty>
          <CommandGroup heading="Pages">
            <CommandItem onSelect={() => pick(href.overview())}>Overview</CommandItem>
            <CommandItem onSelect={() => pick(href.gallery())}>Gallery</CommandItem>
            <CommandItem onSelect={() => pick(href.health())}>Registry health</CommandItem>
          </CommandGroup>
          <CommandGroup heading="Items">
            {items.map((i) => (
              <CommandItem key={i.id} value={`${i.title} ${i.id} ${i.tags.join(" ")}`} onSelect={() => pick(href.item(i.id))}>
                {i.title}
                <span className="ml-2 font-mono text-xs text-muted-foreground">{i.id}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  )
}

const TITLES: Record<Route["name"], string> = { overview: "Overview", gallery: "Gallery", item: "Item", health: "Registry health" }

export function CatalogApp() {
  const hash = useHash()
  const route = parseHash(hash) ?? { name: "overview" as const }
  const [paletteOpen, setPaletteOpen] = useState(false)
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

  const activeCategory = route.name === "gallery" ? route.query.get("category") : null
  const title = route.name === "item" ? (findItem(route.id)?.title ?? "Item") : TITLES[route.name]

  return (
    <>
      <DashboardLayout
        sidebar={
          <AppSidebar
            spacious
            collapsible="icon"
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
              { title: "Gallery", icon: <LibraryBigIcon />, isActive: (route.name === "gallery" && !activeCategory) || route.name === "item", url: href.gallery() },
              { title: failing ? `Health (${failing} failing)` : "Health", icon: <HeartPulseIcon />, isActive: route.name === "health", url: href.health() },
            ]}
            documents={{
              label: "Categories",
              items: categoryCounts().map(({ category, count }) => {
                const { icon: Icon } = categoryMeta(category)
                return { id: category, name: `${titleCase(category)} (${count})`, icon: <Icon />, url: href.gallery({ category }) }
              }),
            }}
          />
        }
        header={
          <SiteHeader title={title}>
            <Button variant="outline" size="sm" className="w-56 justify-start gap-2 font-normal text-muted-foreground" onClick={() => setPaletteOpen(true)}>
              <SearchIcon />
              <span>Search</span>
              <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
            </Button>
            <DensityToggle />
            <ThemeToggle />
          </SiteHeader>
        }
      >
        {route.name === "overview" && <OverviewPage />}
        {route.name === "gallery" && <GalleryPage key={route.query.toString()} query={route.query} />}
        {route.name === "item" && <ItemPage key={route.id} id={route.id} />}
        {route.name === "health" && <HealthPage />}
      </DashboardLayout>
      <Palette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </>
  )
}
