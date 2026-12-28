import { useState } from "react"

import { RangeBars, type RangeBarsProps, type RangeBarsRow } from "@/registry/components/range-bars/range-bars"

/** Stateful wrapper so the catalog can preview range bars. Catalog-only: never part of the item. */

export type RangeUseCase = "services" | "prices" | "salaries"

const region = (count: number) => {
  const words = `${count} ${count === 1 ? "region" : "regions"}`
  return { detail: words, detailText: `in ${words}` }
}
const sellers = (count: number) => ({ detail: `${count} sellers`, detailText: `from ${count} sellers` })
const money = (digits: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits })

const CASES: Record<RangeUseCase, { ariaLabel: string; rows: RangeBarsRow[]; format: (value: number) => string; domain?: [number, number] }> = {
  services: {
    ariaLabel: "Response time per service",
    format: (value) => `${value.toLocaleString("en-US")} ms`,
    rows: [
      { id: "auth", label: "Sign-in", low: 40, high: 180, ...region(3) },
      { id: "search", label: "Search", low: 90, high: 620, ...region(5) },
      { id: "billing", label: "Billing and invoicing", low: 120, high: 340, ...region(2) },
      { id: "export", label: "Export", low: 800, high: 1450, ...region(1) },
      { id: "mail", label: "Mail", low: null, high: null, ...region(2) },
    ],
  },
  prices: {
    ariaLabel: "Price range per product",
    format: (value) => money(2).format(value),
    rows: [
      { id: "cable", label: "Cable", low: 8, high: 24, ...sellers(12) },
      { id: "keyboard", label: "Mechanical keyboard", low: 59, high: 189.5, ...sellers(7) },
      { id: "monitor", label: "Monitor", low: 179, high: 649, ...sellers(9) },
      { id: "desk", label: "Standing desk", low: 320, high: 1200, ...sellers(4) },
    ],
  },
  salaries: {
    ariaLabel: "Salary band per role",
    format: (value) => money(0).format(value),
    domain: [40_000, 200_000],
    rows: [
      { id: "support", label: "Support specialist", low: 48_000, high: 68_000 },
      { id: "designer", label: "Product designer", low: 72_000, high: 118_000 },
      { id: "engineer", label: "Software engineer", low: 85_000, high: 160_000 },
      { id: "manager", label: "Engineering manager", low: 130_000, high: 195_000 },
    ],
  },
}

type RangeDemoProps = {
  useCase: RangeUseCase
  selectable: boolean
  loading?: boolean
  /** Other data for the preview route, shown as plain numbers. */
  rows?: RangeBarsProps["rows"]
  domain?: RangeBarsProps["domain"]
}

export function RangeDemo({ useCase, selectable, loading, rows, domain }: RangeDemoProps) {
  const data = CASES[useCase]
  const [selected, setSelected] = useState<string | null>(null)
  const shown = rows ?? data.rows
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-2">
      <RangeBars
        ariaLabel={data.ariaLabel}
        rows={shown}
        domain={domain ?? (rows ? undefined : data.domain)}
        format={rows ? undefined : data.format}
        loading={loading}
        selectedId={selected}
        onSelect={selectable ? setSelected : undefined}
      />
      {selectable && !loading && shown.length > 0 && (
        <p className="px-2 text-sm text-muted-foreground" role="status">
          {selected ? `Selected: ${shown.find((row) => row.id === selected)?.label}` : "Nothing selected"}
        </p>
      )}
    </div>
  )
}
