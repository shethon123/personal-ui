import { Sparkline } from "@/registry/components/sparkline/sparkline"

/** A trend inside a table cell or metric tile. */
export function Example() {
  return <Sparkline ariaLabel="Requests, last 12 hours" values={[3, 5, 4, 8, 6, 9, 12, 10, 14]} filled />
}
