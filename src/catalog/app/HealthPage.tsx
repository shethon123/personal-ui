import { CircleAlertIcon, CircleCheckIcon, ListChecksIcon, TriangleAlertIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { DataView, MetricStrip, type DataViewColumn, type DataViewFacet } from "@/registry/blocks/data-view-01"
import { healthSummary, items, registry } from "./registry-data"
import { Page } from "./shared"

type Row = { id: number; check: string; item: string; status: "pass" | "warn" | "fail"; detail: string }

const rows: Row[] = registry.health.map((c) => ({ id: c.key, check: c.id, item: c.item ?? "registry", status: c.status, detail: c.detail }))
const ORDER = { fail: 0, warn: 1, pass: 2 } as const
const PILL = {
  pass: "bg-success/10 text-success",
  warn: "bg-warning/15 text-warning-foreground dark:text-warning",
  fail: "bg-destructive/10 text-destructive",
} as const
const LABEL = { pass: "Passing", warn: "Warning", fail: "Failing" } as const

const columns: DataViewColumn<Row>[] = [
  { id: "check", label: "Check", header: "Check", width: "w-44", sortValue: (r) => r.check, cell: (r) => <span className="font-medium">{r.check}</span> },
  { id: "item", label: "Item", header: "Item", width: "w-44", sortValue: (r) => r.item, cell: (r) => <span className="font-mono text-xs">{r.item}</span> },
  {
    id: "status",
    label: "Status",
    header: "Status",
    width: "w-32",
    sortValue: (r) => ORDER[r.status],
    cell: (r) => <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", PILL[r.status])}>{LABEL[r.status]}</span>,
  },
  { id: "detail", label: "Detail", header: "Detail", cell: (r) => <span className="whitespace-normal text-muted-foreground">{r.detail}</span> },
]

const facets: DataViewFacet<Row>[] = [
  { id: "status", label: "status", display: "chips", options: (["fail", "warn", "pass"] as const).map((s) => ({ value: s, label: LABEL[s] })), getValue: (r) => r.status },
  { id: "item", label: "items", options: [...items.map((i) => i.id), "registry"].map((v) => ({ value: v, label: v })), getValue: (r) => r.item },
]

export function HealthPage() {
  const s = healthSummary()
  return (
    <Page title="Registry health" description="Checks run on every registry build. A failing check blocks the build.">
      <MetricStrip
        items={[
          { id: "total", label: "Checks", value: String(s.total), icon: <ListChecksIcon />, tone: "primary" },
          { id: "pass", label: "Passing", value: String(s.pass), icon: <CircleCheckIcon />, tone: "success" },
          { id: "warn", label: "Warnings", value: String(s.warn), icon: <TriangleAlertIcon />, tone: "warning" },
          { id: "fail", label: "Failing", value: String(s.fail), icon: <CircleAlertIcon />, tone: "info" },
        ]}
      />
      <div className="-mx-4 lg:-mx-6">
        <DataView
          data={rows}
          columns={columns}
          facets={facets}
          getSearchText={(r) => `${r.check} ${r.item} ${r.detail}`}
          searchPlaceholder="Search checks"
          defaultSort={{ columnId: "status", direction: "asc" }}
          initialPageSize={10}
          emptyState={{ title: "No checks ran", description: "Run npm run registry:build to generate the report." }}
        />
      </div>
    </Page>
  )
}
