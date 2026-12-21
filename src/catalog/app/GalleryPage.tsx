import { useMemo, useState } from "react"
import { SearchXIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/registry/blocks/feedback-01"
import { ALL, FilterBar, type Facet } from "@/registry/blocks/data-view-01"
import { categoryCounts, items, platformsOf, type CatalogItem } from "./registry-data"
import { href } from "./router"
import { titleCase } from "./category-meta"
import { CategoryTile, Page, StatusPill } from "./shared"

const searchText = (i: CatalogItem) => [i.id, i.title, i.summary, i.category, ...i.tags, ...i.platforms].join(" ").toLowerCase()

function ItemCard({ item }: { item: CatalogItem }) {
  return (
    <li>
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
        <p className="line-clamp-2 text-sm text-muted-foreground">{item.summary}</p>
        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          {item.tags.slice(0, 4).map((t) => (
            <Badge key={t} variant="secondary" className="font-normal">
              {t}
            </Badge>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t pt-3 text-xs text-muted-foreground">
          <span>{titleCase(item.category)}</span>
          <span aria-hidden>·</span>
          <span>{item.platforms.join(", ")}</span>
          <span aria-hidden>·</span>
          <span>v{item.version}</span>
          <span className="ml-auto">
            {item.previews.length} preview{item.previews.length === 1 ? "" : "s"}
          </span>
        </div>
      </a>
    </li>
  )
}

export function GalleryPage({ query }: { query: URLSearchParams }) {
  const [search, setSearch] = useState(query.get("q") ?? "")
  const [values, setValues] = useState<Record<string, string>>(() => {
    const v: Record<string, string> = {}
    for (const key of ["status", "category", "platform"]) if (query.get(key)) v[key] = query.get(key) as string
    return v
  })

  const matches = (item: CatalogItem, skip?: string) =>
    (!search.trim() || searchText(item).includes(search.trim().toLowerCase())) &&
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
    { id: "category", label: "categories", options: categoryCounts().map(({ category }) => ({ value: category, label: titleCase(category) })) },
    { id: "platform", label: "platforms", options: platformsOf().map((p) => ({ value: p, label: titleCase(p) })) },
  ]
  const clear = () => {
    setSearch("")
    setValues({})
  }

  return (
    <Page title="Gallery" description={`${shown.length} of ${items.length} items`}>
      <FilterBar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, tag or platform"
        searchLabel="Search items"
        facets={facets}
        facetValues={values}
        onFacetChange={(id, value) => setValues((v) => ({ ...v, [id]: value }))}
        onClear={clear}
      />
      {shown.length === 0 ? (
        <div className="rounded-lg border border-dashed">
          <EmptyState title="No items match" description="Try a different search or clear the filters." icon={<SearchXIcon />}>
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
