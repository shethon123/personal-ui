import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { AsyncSearchDialog, type AsyncSearchOption } from "@/registry/components/async-search-dialog/async-search-dialog"

type UseCase = {
  title: string
  placeholder: string
  button: string
  known?: { heading: string; options: AsyncSearchOption[] }
  resultsHeading: string
  records: AsyncSearchOption[]
}

const CUSTOMERS: AsyncSearchOption[] = [
  { id: "c-101", label: "Northwind Traders", description: "Oslo · 12 orders" },
  { id: "c-102", label: "Blue Harbor Books", description: "Porto · 4 orders" },
  { id: "c-103", label: "Northfield Dental", description: "Leeds · 9 orders" },
  { id: "c-104", label: "Maple & Sons Joinery", description: "Ghent · 2 orders" },
  { id: "c-105", label: "North Star Cycling Club", description: "Tampere · 31 orders" },
]

const ISSUES: AsyncSearchOption[] = [
  { id: "142", label: "Export stops at 10,000 rows", description: "#142 · Open" },
  { id: "157", label: "Dark mode loses the focus ring", description: "#157 · Open" },
  { id: "163", label: "Import rejects semicolons", description: "#163 · Closed" },
  { id: "171", label: "Export to PDF cuts the last column", description: "#171 · In review" },
]

const ADDRESSES: AsyncSearchOption[] = [
  { id: "a-1", label: "12 Station Road", description: "Cambridge CB1 2JB" },
  { id: "a-2", label: "12 Station Street", description: "Nottingham NG2 3AJ" },
  { id: "a-3", label: "48 Harbour Lane", description: "Bristol BS1 5TY" },
  { id: "a-4", label: "3 Orchard Close", description: "York YO24 2RN" },
]

const USE_CASES: Record<string, UseCase> = {
  customer: {
    title: "Find a customer",
    placeholder: "Name or city",
    button: "Find a customer",
    known: { heading: "Recent customers", options: CUSTOMERS.slice(0, 2) },
    resultsHeading: "Customers",
    records: CUSTOMERS,
  },
  issue: {
    title: "Find an issue",
    placeholder: "Title, number or state",
    button: "Find an issue",
    known: { heading: "Opened lately", options: ISSUES.slice(0, 2) },
    resultsHeading: "Issues",
    records: ISSUES,
  },
  address: {
    title: "Look up an address",
    placeholder: "Street, town or postcode",
    button: "Look up an address",
    resultsHeading: "Addresses",
    records: ADDRESSES,
  },
}

export type AsyncSearchDemoProps = {
  state: string
  useCase: string
  /** How long the pretend server takes. */
  delay: number
  /** Another delay for particular texts, to make an older answer arrive late. */
  delays?: Record<string, number>
  minLength?: number
  debounceMs?: number
  /** A server call that cannot be cancelled: it answers even after the signal aborted. */
  ignoreSignal?: boolean
  /** In the error state, the first try throws at once instead of rejecting later. */
  throwAtOnce?: boolean
  /** Renders the page around the dialog again this often, as a live page would. */
  rerenderEvery?: number
  records?: AsyncSearchOption[]
  recent?: AsyncSearchOption[]
}

/** A button that opens the dialog over a pretend server, and what came of it. */
export function AsyncSearchDemo({ state, useCase, delay, delays, minLength, debounceMs, ignoreSignal, throwAtOnce, rerenderEvery, records, recent }: AsyncSearchDemoProps) {
  const example = USE_CASES[useCase] ?? USE_CASES.customer
  const [open, setOpen] = useState(state !== "default")
  const [chosen, setChosen] = useState<AsyncSearchOption | null>(null)
  const [sent, setSent] = useState(0)
  const [cancelled, setCancelled] = useState(0)
  const [, setRenders] = useState(0)
  const hasFailed = useRef(false)

  useEffect(() => {
    if (!rerenderEvery) return
    const timer = setInterval(() => setRenders((n) => n + 1), rerenderEvery)
    return () => clearInterval(timer)
  }, [rerenderEvery])

  // Written inline on purpose: the dialog must cope with a new function on every render.
  const search = (query: string, signal: AbortSignal) => {
    setSent((n) => n + 1)
    signal.addEventListener("abort", () => setCancelled((n) => n + 1))
    const fails = state === "error" && !hasFailed.current
    hasFailed.current = true
    if (fails && throwAtOnce) throw new Error("No connection")
    return new Promise<AsyncSearchOption[]>((resolve, reject) => {
      if (state === "loading") {
        signal.addEventListener("abort", () => reject(signal.reason))
        return
      }
      const needle = query.toLowerCase()
      const timer = setTimeout(
        () => {
          if (fails) reject(new Error("No connection"))
          else resolve(state === "empty" ? [] : (records ?? example.records).filter((r) => `${r.label} ${r.description ?? ""}`.toLowerCase().includes(needle)))
        },
        delays?.[query] ?? delay,
      )
      if (!ignoreSignal)
        signal.addEventListener("abort", () => {
          clearTimeout(timer)
          reject(signal.reason)
        })
    })
  }

  const known = recent ? { heading: example.known?.heading ?? "Recent", options: [...recent] } : example.known && { ...example.known }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-sm">
      <Button variant="outline" onClick={() => setOpen(true)}>
        {example.button}
      </Button>
      <p className="wrap-anywhere">{chosen ? `Chosen: ${chosen.label}` : "Nothing chosen yet."}</p>
      <p className="text-muted-foreground">
        Searches sent: {sent}, cancelled: {cancelled}
      </p>
      <AsyncSearchDialog
        open={open}
        onOpenChange={setOpen}
        title={example.title}
        placeholder={example.placeholder}
        known={known}
        resultsHeading={example.resultsHeading}
        // The other states search as soon as the dialog opens, so that they are there to see.
        minLength={minLength ?? (state === "default" ? 2 : 0)}
        debounceMs={debounceMs}
        errorMessage={() => "The search did not work. Check the connection."}
        search={search}
        onSelect={setChosen}
      />
    </div>
  )
}
