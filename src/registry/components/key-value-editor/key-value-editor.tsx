import * as React from "react"
import { PlusIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export type KeyValueEntry = { key: string; value: string }

export type KeyValueEditorProps = {
  value: KeyValueEntry[]
  onValueChange: (entries: KeyValueEntry[]) => void
  keyLabel?: string
  valueLabel?: string
  keyPlaceholder?: string
  valuePlaceholder?: string
  addLabel?: string
  /** Shown when there are no rows. */
  emptyMessage?: string
  /** Return a message to flag a key (for example a bad format). Duplicate keys are always flagged. */
  validateKey?: (key: string) => string | null
  disabled?: boolean
  className?: string
}

/** Editable list of key/value pairs (headers, environment variables, tags with values). Rows are added and removed in place. */
export function KeyValueEditor({
  value,
  onValueChange,
  keyLabel = "Key",
  valueLabel = "Value",
  keyPlaceholder,
  valuePlaceholder,
  addLabel = "Add row",
  emptyMessage = "No entries yet.",
  validateKey,
  disabled,
  className,
}: KeyValueEditorProps) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([])
  const [focusLast, setFocusLast] = React.useState(false)
  React.useEffect(() => {
    if (focusLast) {
      refs.current[value.length - 1]?.focus()
      setFocusLast(false)
    }
  }, [focusLast, value.length])

  const keyError = (entry: KeyValueEntry, index: number) => {
    if (entry.key === "") return null
    if (value.some((o, i) => i !== index && o.key === entry.key)) return "Duplicate key"
    return validateKey?.(entry.key) ?? null
  }
  const update = (index: number, patch: Partial<KeyValueEntry>) => onValueChange(value.map((e, i) => (i === index ? { ...e, ...patch } : e)))

  return (
    <div className={className}>
      <div className="flex flex-col gap-2">
        {value.length === 0 ? (
          <p className="rounded-lg border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">{emptyMessage}</p>
        ) : (
          <>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-xs font-medium text-muted-foreground" aria-hidden>
              <span>{keyLabel}</span>
              <span>{valueLabel}</span>
              <span className="w-8" />
            </div>
            {value.map((entry, i) => {
              const error = keyError(entry, i)
              return (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-start gap-2">
                  <div className="flex flex-col gap-1">
                    <Input
                      ref={(el) => {
                        refs.current[i] = el
                      }}
                      aria-label={`${keyLabel} ${i + 1}`}
                      aria-invalid={error ? true : undefined}
                      className="font-mono text-xs"
                      value={entry.key}
                      placeholder={keyPlaceholder}
                      disabled={disabled}
                      onChange={(e) => update(i, { key: e.target.value })}
                    />
                    {error && (
                      <span role="alert" className="text-xs text-destructive">
                        {error}
                      </span>
                    )}
                  </div>
                  <Input aria-label={`${valueLabel} ${i + 1}`} className="font-mono text-xs" value={entry.value} placeholder={valuePlaceholder} disabled={disabled} onChange={(e) => update(i, { value: e.target.value })} />
                  <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${entry.key || `row ${i + 1}`}`} title="Remove" disabled={disabled} onClick={() => onValueChange(value.filter((_, j) => j !== i))}>
                    <Trash2Icon />
                  </Button>
                </div>
              )
            })}
          </>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start"
          disabled={disabled}
          onClick={() => {
            onValueChange([...value, { key: "", value: "" }])
            setFocusLast(true)
          }}
        >
          <PlusIcon data-icon="inline-start" /> {addLabel}
        </Button>
      </div>
    </div>
  )
}
