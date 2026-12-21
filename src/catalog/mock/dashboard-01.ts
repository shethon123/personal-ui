import type { Metric } from "@/registry/blocks/dashboard-01"
import rowsJson from "./dashboard-01-rows.json"

export type DocumentRow = {
  id: number
  header: string
  type: string
  status: string
  target: string
  limit: string
  reviewer: string
}

/** Sample rows originate from the upstream shadcn/ui dashboard-01 block (MIT). See licenses/THIRD_PARTY.md. */
export const documentRows: DocumentRow[] = rowsJson

export const metrics: Metric[] = [
  { id: "revenue", label: "Total Revenue", value: "$1,250.00", delta: "+12.5%", trend: "up", headline: "Trending up this month", detail: "Visitors for the last 6 months" },
  { id: "customers", label: "New Customers", value: "1,234", delta: "-20%", trend: "down", headline: "Down 20% this period", detail: "Acquisition needs attention" },
  { id: "accounts", label: "Active Accounts", value: "45,678", delta: "+12.5%", trend: "up", headline: "Strong user retention", detail: "Engagement exceeds targets" },
  { id: "growth", label: "Growth Rate", value: "4.5%", delta: "+4.5%", trend: "up", headline: "Steady performance increase", detail: "Meets growth projections" },
]

/** Deterministic 91-day series (no randomness, so previews and tests are stable). */
export const visitors = Array.from({ length: 91 }, (_, i) => {
  const date = new Date(Date.UTC(2024, 3, 1 + i)).toISOString().slice(0, 10)
  return {
    date,
    desktop: Math.round(260 + 160 * Math.sin(i / 3.1) + 40 * Math.sin(i / 1.3)),
    mobile: Math.round(220 + 120 * Math.cos(i / 2.7) + 30 * Math.sin(i / 1.7)),
  }
})

/** Placeholder activity feed for the reference dashboard. */
export const activity = [
  { id: "a1", text: "Export finished for Q4 report", time: "2m ago", tone: "success" },
  { id: "a2", text: "Jordan commented on Import wizard", time: "18m ago", tone: "info" },
  { id: "a3", text: "Sync paused: network unavailable", time: "1h ago", tone: "warning" },
  { id: "a4", text: "Avery joined the workspace", time: "3h ago", tone: "info" },
  { id: "a5", text: "Backup completed", time: "Yesterday", tone: "success" },
] as const
