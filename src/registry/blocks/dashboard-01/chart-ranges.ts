export type ChartRange = {
  value: string
  label: string
  /** Number of days back from the newest data point. */
  days: number
}

export const DEFAULT_RANGES: ChartRange[] = [
  { value: "90d", label: "Last 3 months", days: 90 },
  { value: "30d", label: "Last 30 days", days: 30 },
  { value: "7d", label: "Last 7 days", days: 7 },
]
