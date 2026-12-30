import * as React from "react"
import { SearchIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/** A label longer than the whole bar wraps inside its chip. */
const CHIP = "h-auto min-h-7 max-w-full whitespace-normal wrap-anywhere"

/** Sentinel for "no filter". Never appears as a real option value. */
export const ALL = "__all__"

export type FacetOption = { value: string; label: string; /** Shown on chips, e.g. matches for this option. */ count?: number }

export type Facet = {
  id: string
  /** Names the filter, for example "Company". */
  label: string
  /** The choice that filters nothing. Default: "All {label}", or "All" on chips. Give the plural: "All companies". */
  allLabel?: string
  options: FacetOption[]
  /** `select` (default) is a dropdown; `chips` is a row of quick-filter buttons, best for 2-5 options. */
  display?: "select" | "chips"
}

export type FilterBarProps = {
  search: string
  onSearchChange: (value: string) => void
  searchPlaceholder?: string
  searchLabel?: string
  facets?: Facet[]
  /** Selected value per facet id; missing or `ALL` means no filter. */
  facetValues?: Record<string, string>
  onFacetChange?: (facetId: string, value: string) => void
  /** Shows "Clear filters" when search, a facet or one of the `children` is active. Clear those too. */
  onClear?: () => void
  /** True while a filter among the `children` is active, for example a date range. */
  otherFiltersActive?: boolean
  /** "Showing {shown} of {total}" summary. Omit both to hide. */
  shownCount?: number
  totalCount?: number
  /** Right-aligned extra controls. */
  children?: React.ReactNode
}

/** Search field plus facet selects. Controlled: the host owns the filter state. */
export function FilterBar({
  search,
  onSearchChange,
  searchPlaceholder = "Search",
  searchLabel = "Search",
  facets = [],
  facetValues = {},
  onFacetChange,
  onClear,
  otherFiltersActive = false,
  shownCount,
  totalCount,
  children,
}: FilterBarProps) {
  const active = otherFiltersActive || search !== "" || facets.some((f) => (facetValues[f.id] ?? ALL) !== ALL)

  return (
    <div role="search" className="flex max-w-full min-w-0 flex-wrap items-center gap-2">
      <InputGroup className="w-full max-w-full sm:w-64">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          // The bar has its own clear button; without this the browser draws a second one.
          className="[&::-webkit-search-cancel-button]:appearance-none"
          aria-label={searchLabel}
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
        />
        {search && (
          <InputGroupAddon align="inline-end">
            <InputGroupButton size="icon-xs" aria-label="Clear search" onClick={() => onSearchChange("")}>
              <XIcon />
            </InputGroupButton>
          </InputGroupAddon>
        )}
      </InputGroup>

      {facets.map((facet) => {
        const value = facetValues[facet.id] ?? ALL
        const allLabel = facet.allLabel ?? (facet.display === "chips" ? "All" : `All ${facet.label}`)
        if (facet.display === "chips") {
          return (
            <ToggleGroup
              key={facet.id}
              multiple={false}
              value={[value]}
              onValueChange={(v) => onFacetChange?.(facet.id, v[0] ?? ALL)}
              variant="outline"
              size="sm"
              aria-label={`Filter by ${facet.label}`}
              className="max-w-full flex-wrap"
            >
              <ToggleGroupItem value={ALL} className={CHIP}>{allLabel}</ToggleGroupItem>
              {facet.options.map((o) => (
                <ToggleGroupItem key={o.value} value={o.value} className={CHIP}>
                  {o.label}
                  {o.count !== undefined && <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">{o.count}</span>}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )
        }
        return (
          <Select
            key={facet.id}
            value={value}
            onValueChange={(v) => {
              if (v !== null) onFacetChange?.(facet.id, v)
            }}
            items={[{ label: allLabel, value: ALL }, ...facet.options]}
          >
            <SelectTrigger size="sm" className="w-auto max-w-full min-w-32" aria-label={`Filter by ${facet.label}`}>
              <SelectValue placeholder={facet.label} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{allLabel}</SelectItem>
              {facet.options.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )
      })}

      {active && onClear && (
        <Button variant="ghost" size="sm" onClick={onClear}>
          Clear filters
        </Button>
      )}

      <div className="ml-auto flex max-w-full min-w-0 flex-wrap items-center gap-3">
        {shownCount !== undefined && totalCount !== undefined && (
          <p role="status" className="text-sm text-muted-foreground">
            Showing {shownCount} of {totalCount}
          </p>
        )}
        {children}
      </div>
    </div>
  )
}
