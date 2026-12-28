import * as React from "react"
import { CircleAlertIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export type AsyncSearchOption = { id: string; label: string; description?: string }

export type AsyncSearchDialogProps<T extends AsyncSearchOption> = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Names the dialog and the field, for example "Find a city". */
  title: string
  placeholder?: string
  /** Reject to show the error state. `signal` aborts when the text changes or the dialog closes. */
  search: (query: string, signal: AbortSignal) => Promise<T[]>
  /** The dialog closes first. */
  onSelect: (option: T) => void
  /** Known entries, for example saved or recent ones: shown before typing, then filtered, also when the search fails. */
  known?: { heading: string; options: T[] }
  resultsHeading?: string
  /** Default 2. */
  minLength?: number
  /** Default 250. */
  debounceMs?: number
  /** Default: `No results for "text".` */
  emptyMessage?: (query: string) => string
  /** Turns a rejection into words for the user. Default: "The search did not work." */
  errorMessage?: (error: unknown) => string
}

/** What the search said about one text. */
type Answer<T> = { query: string } & ({ options: T[] } | { error: unknown })

/**
 * Finds one thing through a search that takes time. It searches while the person types, ignores answers to older text,
 * and keeps the known entries usable whatever the search does. It has no shortcut of its own: the app opens it.
 */
export function AsyncSearchDialog<T extends AsyncSearchOption>({ open, onOpenChange, ...props }: AsyncSearchDialogProps<T>) {
  // Every opening starts empty, also one that comes before the closing animation has ended.
  const [wasOpen, setWasOpen] = React.useState(open)
  const [opening, setOpening] = React.useState(0)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setOpening(opening + 1)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Held near the top, so that a change in height never moves the field. */}
      <DialogContent showCloseButton={false} className="top-[12%] flex max-h-[85dvh] translate-y-0 flex-col gap-0 p-0 sm:max-w-md">
        <DialogTitle className="sr-only">{props.title}</DialogTitle>
        <DialogDescription className="sr-only">Type to search, then choose with the arrow keys and Enter.</DialogDescription>
        <Search key={opening} {...props} open={open} onOpenChange={onOpenChange} />
      </DialogContent>
    </Dialog>
  )
}

/** The dialog's content. It is mounted only while the dialog is on screen. */
function Search<T extends AsyncSearchOption>({
  open,
  onOpenChange,
  title,
  placeholder = "Search",
  search,
  onSelect,
  known,
  resultsHeading = "Results",
  minLength = 2,
  debounceMs = 250,
  emptyMessage = (query) => (query ? `No results for "${query}".` : "No results."),
  errorMessage = () => "The search did not work.",
}: AsyncSearchDialogProps<T>) {
  const [text, setText] = React.useState("")
  const [answer, setAnswer] = React.useState<Answer<T> | null>(null)
  const [attempt, setAttempt] = React.useState(0)
  const input = React.useRef<HTMLInputElement>(null)
  const query = text.trim()
  const longEnough = query.length >= minLength

  // Read when the search starts, so that a new function on every render of the parent does not start it again.
  const latestSearch = React.useRef(search)
  React.useLayoutEffect(() => {
    latestSearch.current = search
  })

  React.useEffect(() => {
    if (!open || !longEnough) return
    const controller = new AbortController()
    const { signal } = controller
    const timer = setTimeout(() => {
      // The executor turns a search that throws at once into a rejection. After an abort, whatever still arrives is
      // about older text or a closed dialog: it is neither a result nor an error.
      new Promise<T[]>((resolve) => resolve(latestSearch.current(query, signal))).then(
        (options) => !signal.aborted && setAnswer({ query, options }),
        (error: unknown) => !signal.aborted && setAnswer({ query, error }),
      )
    }, debounceMs)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, query, longEnough, debounceMs, attempt])

  // cmdk points the field at the highlighted entry only after the highlight has moved, so the first one would not be
  // read out. This keeps the pointer on whichever entry is highlighted.
  const root = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const element = root.current
    if (!element) return
    const point = () => {
      const id = element.querySelector("[role=option][aria-selected=true]")?.id ?? null
      const field = input.current
      if (!field || field.getAttribute("aria-activedescendant") === id) return
      if (id) field.setAttribute("aria-activedescendant", id)
      else field.removeAttribute("aria-activedescendant")
    }
    const observer = new MutationObserver(point)
    observer.observe(element, { subtree: true, childList: true, attributeFilter: ["aria-selected", "aria-activedescendant"] })
    point()
    return () => observer.disconnect()
  }, [])

  const current = longEnough && answer?.query === query ? answer : null
  const failed = current !== null && "error" in current

  // One row per id. A known entry that matches wins over the same one among the results.
  const listed = new Set<string>()
  const unlisted = (option: T) => !listed.has(option.id) && Boolean(listed.add(option.id))
  const needle = query.toLowerCase()
  const matches = (value?: string) => Boolean(value?.toLowerCase().includes(needle))
  const knownShown = (known?.options ?? []).filter((o) => (matches(o.label) || matches(o.description)) && unlisted(o))
  const results = current && "options" in current ? current.options.filter(unlisted) : []

  const status = !longEnough
    ? `Type at least ${minLength} ${minLength === 1 ? "character" : "characters"}.`
    : !current
      ? "Searching…"
      : "error" in current
        ? errorMessage(current.error)
        : current.options.length === 0
          ? emptyMessage(query)
          : null

  const item = (option: T) => (
    <CommandItem
      key={option.id}
      // Quoted, because `Command` trims values and every id must stay its own.
      value={JSON.stringify(option.id)}
      onSelect={() => {
        if (!open) return
        onOpenChange(false)
        onSelect(option)
      }}
    >
      <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
        <span className="font-medium wrap-anywhere">{option.label}</span>
        {option.description && <span className="wrap-anywhere text-muted-foreground">{option.description}</span>}
      </span>
    </CommandItem>
  )

  return (
    // The search does the filtering; Ctrl+J and Ctrl+K stay the app's.
    <Command ref={root} shouldFilter={false} vimBindings={false} label={title} className="h-auto min-h-0">
      <CommandInput
        ref={input}
        placeholder={placeholder}
        value={text}
        onValueChange={(next: string) => {
          setText(next)
          if (next.trim() !== query) setAnswer(null)
        }}
      />
      {/* As high as what it shows; the list scrolls from here on, or earlier when the window is low. */}
      <div className="flex max-h-72 min-h-0 flex-col">
        <CommandList label={resultsHeading} aria-busy={(longEnough && !current) || undefined} className="max-h-none min-h-0">
          {knownShown.length > 0 && <CommandGroup heading={known?.heading}>{knownShown.map(item)}</CommandGroup>}
          {results.length > 0 && <CommandGroup heading={resultsHeading}>{results.map(item)}</CommandGroup>}
        </CommandList>
        {/* Always mounted and never hidden, so that each change is announced. A number of results is for assistive tech only. */}
        <p role="status" className={cn("flex shrink-0 gap-2 px-3 py-2 text-sm text-muted-foreground", failed && "text-destructive", status === null && "sr-only")}>
          {failed && <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />}
          <span className="min-w-0 wrap-anywhere">{status ?? `${knownShown.length + results.length} ${knownShown.length + results.length === 1 ? "result" : "results"}`}</span>
        </p>
        {failed && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mx-3 mb-2 self-start"
            // Enter in the list chooses an entry; on this button it must press the button.
            onKeyDown={(event) => {
              if (event.key === "Enter") event.stopPropagation()
            }}
            onClick={() => {
              setAnswer(null)
              setAttempt((n) => n + 1)
              // The button goes away; the focus must not go with it.
              input.current?.focus()
            }}
          >
            Try again
          </Button>
        )}
      </div>
    </Command>
  )
}
