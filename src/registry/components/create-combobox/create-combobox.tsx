import * as React from "react"
import { CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Command, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export type CreateComboboxOption = {
  id: string
  label: string
  /** Second line, also searched. */
  description?: string
  /** Extra words that should match the search. */
  keywords?: string[]
}

export type CreateComboboxProps<T extends CreateComboboxOption> = {
  options: T[]
  /** `id` of the chosen option, or null. */
  value: string | null
  onSelect: (option: T) => void
  /**
   * Adds an entry with the typed text and usually selects it. The list closes when it is done; if it rejects, the message
   * is shown and the text stays. Leave it out for a picker of existing entries only.
   */
  onCreate?: (text: string) => void | Promise<void>
  /** Text of the row that creates. Default: Create "text". */
  createLabel?: (text: string) => string
  /** Names the field, for example "Project". */
  ariaLabel: string
  /** Shown when nothing is chosen. */
  placeholder?: string
  searchPlaceholder?: string
  /** Shown when there are no options and nothing is typed. */
  emptyMessage?: string
  loading?: boolean
  disabled?: boolean
  invalid?: boolean
  className?: string
}

const normalize = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase()

/**
 * Searchable list to pick an entry from, or to create the one that is missing. Text that only differs from an entry in
 * capitals or spaces is that entry, so it is offered instead of a duplicate.
 */
export function CreateCombobox<T extends CreateComboboxOption>({
  options,
  value,
  onSelect,
  onCreate,
  createLabel = (text) => `Create "${text}"`,
  ariaLabel,
  placeholder = "Choose or create",
  searchPlaceholder = "Search",
  emptyMessage = "No entries yet.",
  loading,
  disabled,
  invalid,
  className,
}: CreateComboboxProps<T>) {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [creating, setCreating] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const selected = options.find((o) => o.id === value)
  const text = search.trim().replace(/\s+/g, " ")
  const words = normalize(search).split(" ").filter(Boolean)
  const shown = options.filter((o) => {
    const all = normalize([o.label, o.description, ...(o.keywords ?? [])].join(" "))
    return words.every((w) => all.includes(w))
  })
  const canCreate = Boolean(onCreate && text) && !loading && !options.some((o) => normalize(o.label) === normalize(text))

  const changeOpen = (next: boolean) => {
    setOpen(next)
    if (next) return
    setSearch("")
    setError(null)
  }
  const create = async () => {
    if (!onCreate || creating) return
    setCreating(true)
    setError(null)
    try {
      await onCreate(text)
      changeOpen(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setCreating(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        render={
          <Button type="button" variant="outline" disabled={disabled} aria-label={`${ariaLabel}: ${selected?.label ?? placeholder}`} aria-invalid={invalid || undefined} className={cn("w-64 max-w-full justify-between font-normal", className)} />
        }
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.label ?? placeholder}</span>
        <ChevronsUpDownIcon aria-hidden className="text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={ariaLabel} className="w-(--anchor-width) min-w-56 gap-0 p-0">
        {/* Filtered here instead of by `Command`, which would hide or reorder the row that creates. */}
        <Command shouldFilter={false} label={`Search ${ariaLabel}`} aria-busy={loading || creating || undefined}>
          <CommandInput
            placeholder={searchPlaceholder}
            value={search}
            onValueChange={(next: string) => {
              setSearch(next)
              setError(null)
            }}
          />
          <CommandList>
            {loading ? (
              <p role="status" className="py-4 text-center text-sm text-muted-foreground">
                Loading entries
              </p>
            ) : (
              <>
                {shown.map((o) => (
                  <CommandItem
                    key={o.id}
                    value={`option ${o.id}`}
                    disabled={creating}
                    onSelect={() => {
                      onSelect(o)
                      changeOpen(false)
                    }}
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="wrap-anywhere">{o.label}</span>
                      {o.description && <span className="text-xs wrap-anywhere text-muted-foreground">{o.description}</span>}
                    </span>
                    {o.id === value && <CheckIcon aria-label="Chosen" />}
                  </CommandItem>
                ))}
                {canCreate && (
                  <CommandItem value="create" disabled={creating} onSelect={() => void create()}>
                    <PlusIcon aria-hidden />
                    <span className="min-w-0 wrap-anywhere">{createLabel(text)}</span>
                  </CommandItem>
                )}
                {shown.length === 0 && !canCreate && <p className="py-4 text-center text-sm text-muted-foreground">{text ? "No matches." : emptyMessage}</p>}
              </>
            )}
          </CommandList>
          {error && (
            <p role="alert" className="px-2 py-1.5 text-xs text-destructive">
              {error}
            </p>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  )
}
