import * as React from "react"
import { ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, FilterXIcon, InboxIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { DataTable, type DataTableColumn, type DataTableProps, type DataTableRow } from "@/registry/components/data-table/data-table"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { ErrorPanel } from "@/registry/components/error-panel/error-panel"
import { ALL, FilterBar, type Facet } from "@/registry/components/filter-bar/filter-bar"
import { MetricStrip, type MetricStripItem } from "@/registry/components/metric-strip/metric-strip"

export type DataViewColumn<T> = Omit<DataTableColumn<T>, "ariaSort"> & {
  /** Makes the column sortable by this value. Numbers sort numerically, strings naturally. */
  sortValue?: (row: T) => string | number
}

export type DataViewFacet<T> = Facet & {
  /** Value of this facet for a row; rows match when it equals the selected option. */
  getValue: (row: T) => string
}

export type SortState = { columnId: string; direction: "asc" | "desc" }

export type DataViewProps<T extends DataTableRow> = {
  data: T[]
  columns: DataViewColumn<T>[]
  /** Text the search box matches against (case-insensitive substring). */
  getSearchText: (row: T) => string
  facets?: DataViewFacet<T>[]
  /** Computed from the rows that pass the filters. */
  metrics?: (rows: T[]) => MetricStripItem[]
  loading?: boolean
  /** Replaces the view with an error panel. */
  error?: { message: string; onRetry?: () => void } | null
  /** Shown when `data` is empty (before any filtering). */
  emptyState?: { title: string; description?: string; action?: React.ReactNode }
  searchPlaceholder?: string
  defaultSort?: SortState
  initialPageSize?: number
} & Pick<DataTableProps<T>, "selectable" | "onSelectionChange" | "rowActions" | "toolbarEnd" | "pageSizeOptions">

function compare(a: string | number, b: string | number) {
  if (typeof a === "number" && typeof b === "number") return a - b
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" })
}

function SortHeader({
  label,
  direction,
  onToggle,
}: {
  label: React.ReactNode
  direction: "asc" | "desc" | null
  onToggle: () => void
}) {
  const Icon = direction === "asc" ? ArrowUpIcon : direction === "desc" ? ArrowDownIcon : ArrowUpDownIcon
  return (
    <Button variant="ghost" size="sm" className="-ml-2 h-7 gap-1 px-2 font-medium" onClick={onToggle}>
      {label}
      <Icon className={direction ? "size-3.5" : "size-3.5 text-muted-foreground"} aria-hidden />
    </Button>
  )
}

/**
 * Searchable, filterable, sortable table with a metric strip and built-in loading,
 * error, empty and no-results states. Filtering and sorting run client-side.
 */
export function DataView<T extends DataTableRow>({
  data,
  columns,
  getSearchText,
  facets = [],
  metrics,
  loading = false,
  error = null,
  emptyState = { title: "Nothing here yet" },
  searchPlaceholder = "Search",
  defaultSort,
  initialPageSize,
  pageSizeOptions,
  ...tableProps
}: DataViewProps<T>) {
  const [search, setSearch] = React.useState("")
  const [facetValues, setFacetValues] = React.useState<Record<string, string>>({})
  const [sort, setSort] = React.useState<SortState | null>(defaultSort ?? null)
  const deferredSearch = React.useDeferredValue(search)

  const filtered = React.useMemo(() => {
    const q = deferredSearch.trim().toLowerCase()
    return data.filter(
      (row) =>
        (!q || getSearchText(row).toLowerCase().includes(q)) &&
        facets.every((f) => {
          const selected = facetValues[f.id] ?? ALL
          return selected === ALL || f.getValue(row) === selected
        })
    )
  }, [data, deferredSearch, facetValues, facets, getSearchText])

  // Chip facets show how many rows each option would match given the search and the other facets.
  const facetsWithCounts = React.useMemo<Facet[]>(() => {
    const q = deferredSearch.trim().toLowerCase()
    return facets.map((facet) => {
      if (facet.display !== "chips") return facet
      const base = data.filter(
        (row) =>
          (!q || getSearchText(row).toLowerCase().includes(q)) &&
          facets.every((f) => {
            if (f.id === facet.id) return true
            const selected = facetValues[f.id] ?? ALL
            return selected === ALL || f.getValue(row) === selected
          })
      )
      return {
        ...facet,
        options: facet.options.map((o) => ({ ...o, count: base.filter((row) => facet.getValue(row) === o.value).length })),
      }
    })
  }, [data, deferredSearch, facetValues, facets, getSearchText])

  const rows = React.useMemo(() => {
    const column = sort && columns.find((c) => c.id === sort.columnId)
    if (!sort || !column?.sortValue) return filtered
    const get = column.sortValue
    const sign = sort.direction === "asc" ? 1 : -1
    return [...filtered].sort((a, b) => sign * compare(get(a), get(b)))
  }, [filtered, sort, columns])

  const tableColumns = React.useMemo<DataTableColumn<T>[]>(
    () =>
      columns.map(({ sortValue, ...column }) => {
        if (!sortValue) return column
        const direction = sort?.columnId === column.id ? sort.direction : null
        return {
          ...column,
          ariaSort: direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none",
          header: (
            <SortHeader
              label={column.header}
              direction={direction}
              onToggle={() =>
                setSort(
                  direction === null
                    ? { columnId: column.id, direction: "asc" }
                    : direction === "asc"
                      ? { columnId: column.id, direction: "desc" }
                      : null
                )
              }
            />
          ),
        }
      }),
    [columns, sort]
  )

  const clearFilters = () => {
    setSearch("")
    setFacetValues({})
  }

  if (error) {
    return (
      <div className="px-4 lg:px-6">
        <ErrorPanel message={error.message} onRetry={error.onRetry} />
      </div>
    )
  }

  if (!loading && data.length === 0) {
    return (
      <div className="px-4 lg:px-6">
        <div className="rounded-lg border border-dashed">
          <EmptyState title={emptyState.title} description={emptyState.description} icon={<InboxIcon />}>
            {emptyState.action}
          </EmptyState>
        </div>
      </div>
    )
  }

  const filterBar = (
    <FilterBar
      search={search}
      onSearchChange={setSearch}
      searchPlaceholder={searchPlaceholder}
      facets={facetsWithCounts}
      facetValues={facetValues}
      onFacetChange={(id, value) => setFacetValues((v) => ({ ...v, [id]: value }))}
      onClear={clearFilters}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      {metrics && (
        <div className="px-4 lg:px-6">
          <MetricStrip items={loading ? [] : metrics(filtered)} loading={loading} />
        </div>
      )}
      {!loading && rows.length === 0 ? (
        <div className="flex flex-col gap-4 px-4 lg:px-6">
          {filterBar}
          <div className="rounded-lg border border-dashed">
            <EmptyState
              title="No matches"
              description="Nothing matches the current search and filters."
              icon={<FilterXIcon />}
            >
              <Button size="sm" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            </EmptyState>
          </div>
        </div>
      ) : (
        <DataTable
          data={rows}
          columns={tableColumns}
          loading={loading}
          initialPageSize={initialPageSize}
          pageSizeOptions={pageSizeOptions}
          toolbarStart={filterBar}
          footerStart={
            loading ? undefined : (
              <span role="status">
                Showing {rows.length} of {data.length}
              </span>
            )
          }
          {...tableProps}
        />
      )}
    </div>
  )
}
