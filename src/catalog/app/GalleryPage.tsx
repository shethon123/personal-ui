import { useMemo, useState } from "react"
import { SearchXIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { ALL, FilterBar, type Facet } from "@/registry/components/filter-bar/filter-bar"
import { LEVEL_LABEL, categoryCounts, components, platformsOf, templates, type CatalogItem } from "./registry-data"
import { href } from "./router"
import { titleCase } from "./category-meta"
import { categoryLabel } from "./taxonomy"
import { AddButton, CategoryTile, LevelPill, Page, StatusPill } from "./shared"

const searchText = (i: CatalogItem) => [i.id, i.title, i.summary, i.purpose, i.category, i.level, ...i.scenarios, ...i.states, ...i.keywords, ...i.tags, ...i.platforms].join(" ").toLowerCase()

function ItemCard({ item }: { item: CatalogItem }) {
  return (
    <li className="relative">
      <a
        href={href.item(item.id)}
        className="group flex h-full flex-col gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40 hover:bg-accent/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <div className="flex items-start gap-3">
          <CategoryTile category={item.category} className="size-10" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-medium group-hover:text-primary">{item.title}</span>
            <span className="truncate font-mono text-xs text-muted-foreground">{item.id}</span>
          </div>
          <StatusPill status={item.status} />
        </div>
        <p className="line-clamp-2 text-sm text-muted-foreground">{item.purpose}</p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {item.tags.slice(0, 4).map((t) => (
            <Badge key={t} variant="secondary" className="font-normal">
              {t}
            </Badge>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t pt-3 pr-20 text-xs text-muted-foreground">
          <LevelPill level={item.level} />
          <span>{categoryLabel(item.category)}</span>
          <span className="ml-auto">{item.level === "primitive" ? "shadcn/ui" : `v${item.version}`}</span>
        </div>
      </a>
      {/* Outside the link so it is its own tab stop and a click does not navigate. */}
      <AddButton id={item.id} title={item.title} size="xs" className="absolute right-3 bottom-2.5" />
    </li>
  )
}

export function GalleryPage({ scope, query }: { scope: "components" | "templates"; query: URLSearchParams }) {
  const items = scope === "templates" ? templates : components
  const [search, setSearch] = useState(query.get("q") ?? "")
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {}
    for (const key of ["status", "category", "platform", "level", "state"]) if (query.get(key)) v[key] = query.get(key) as string
    return v
  })

  const matches = (item: CatalogItem, skip?: string) =>
    (!search.trim() || searchText(item).includes(search.trim().toLowerCase())) &&
    (skip === "level" || (values.level ?? ALL) === ALL || item.level === values.level) &&
    (skip === "state" || (values.state ?? ALL) === ALL || item.states.includes(values.state)) &&
    (skip === "status" || (values.status ?? ALL) === ALL || item.status === values.status) &&
    (skip === "category" || (values.category ?? ALL) === ALL || item.category === values.category) &&
    (skip === "platform" || (values.platform ?? ALL) === ALL || item.platforms.includes(values.platform))

  const shown = useMemo(() => items.filter((i) => matches(i)), [search, values]) // eslint-disable-line react-hooks/exhaustive-deps

  const facets: Facet[] = [
    {
      id: "status",
      label: "status",
      display: "chips",
      options: (["approved", "experimental"] as const).map((s) => ({
        value: s,
        label: titleCase(s),
        count: items.filter((i) => matches(i, "status") && i.status === s).length,
      })),
    },
    ...(scope === "components"
      ? [
          {
            id: "level",
            label: "level",
            display: "chips",
            options: (["primitive", "composite", "layout"] as const).map((l) => ({ value: l, label: LEVEL_LABEL[l], count: items.filter((i) => matches(i, "level") && i.level === l).length })),
          } satisfies Facet,
        ]
      : []),
    { id: "category", label: "categories", options: categoryCounts(items).map(({ category }) => ({ value: category, label: categoryLabel(category) })) },
    { id: "state", label: "states", options: [...new Set(items.flatMap((i) => i.states))].sort().map((s) => ({ value: s, label: titleCase(s) })) },
    { id: "platform", label: "platforms", options: platformsOf().map((p) => ({ value: p, label: titleCase(p) })) },
  ]
  const clear = () => {
    setSearch("")
    setValues({})
  }

  return (
    <Page title={scope === "templates" ? "Templates" : "Components"} description={scope === "templates" ? `${shown.length} of ${items.length} complete example apps, assembled from the components` : `${shown.length} of ${items.length} components. Pick one to preview it, tweak its properties and copy the install command.`}>
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={scope === "templates" ? "Search templates" : "Search components"}
        searchLabel={scope === "templates" ? "Search templates" : "Search components"}
        facets={facets}
        facetValues={values}
        onFacetChange={(id, value) => setValues((v) => ({ ...v, [id]: value }))}
        onClear={clear}
      />
      {shown.length === 0 ? (
        <div className="rounded-lg border border-dashed">
          <EmptyState title={scope === "templates" ? "No templates match" : "No components match"} description="Try a different search or clear the filters." icon={<SearchXIcon />}>
            <Button size="sm" variant="outline" onClick={clear}>
              Clear filters
            </Button>
          </EmptyState>
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </ul>
      )}
    </Page>
  )
}
