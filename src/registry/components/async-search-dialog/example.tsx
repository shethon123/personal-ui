import { useState } from "react"

import { Button } from "@/components/ui/button"
import { AsyncSearchDialog } from "@/registry/components/async-search-dialog/async-search-dialog"

type Customer = { id: string; label: string; description?: string }

/** Find a customer through an API, with the recent ones at hand. */
export function Example() {
  const [open, setOpen] = useState(false)
  const [customer, setCustomer] = useState<Customer | null>(null)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {customer?.label ?? "Find a customer"}
      </Button>
      <AsyncSearchDialog<Customer>
        open={open}
        onOpenChange={setOpen}
        title="Find a customer"
        placeholder="Name or city"
        known={{ heading: "Recent customers", options: [{ id: "c-1", label: "Northwind Traders", description: "Oslo" }] }}
        search={async (query, signal) => {
          const response = await fetch(`/api/customers?q=${encodeURIComponent(query)}`, { signal })
          if (!response.ok) throw new Error(`The server answered ${response.status}`)
          return (await response.json()) as Customer[]
        }}
        onSelect={setCustomer}
      />
    </>
  )
}
