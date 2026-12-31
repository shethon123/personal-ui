import * as React from "react"
import { XIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

export type TagInputProps = {
  value: string[]
  onValueChange: (tags: string[]) => void
  ariaLabel: string
  placeholder?: string
  /** Return a message to reject a tag, or null to accept it. Duplicates are always rejected. */
  validate?: (tag: string) => string | null
  maxTags?: number
  disabled?: boolean
  className?: string
}

/** Free-text tags. Enter or comma adds, Backspace on an empty field removes the last, paste splits on commas and new lines. */
export function TagInput({ value, onValueChange, ariaLabel, placeholder = "Add a tag", validate, maxTags, disabled, className }: TagInputProps) {
  const [draft, setDraft] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const full = maxTags !== undefined && value.length >= maxTags

  const add = (raw: string[]) => {
    let next = value
    let problem: string | null = null
    for (const t of raw.map((r) => r.trim()).filter(Boolean)) {
      if (maxTags !== undefined && next.length >= maxTags) {
        problem = `At most ${maxTags} tags`
        break
      }
      const reason = next.includes(t) ? `"${t}" is already added` : (validate?.(t) ?? null)
      if (reason) problem = reason
      else next = [...next, t]
    }
    if (next !== value) onValueChange(next)
    setError(problem)
    return problem === null
  }

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        className={cn(
          "flex min-h-8 flex-wrap items-center gap-1 rounded-lg border border-input bg-card px-1.5 py-1 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
          error && "border-destructive ring-3 ring-destructive/20",
          disabled && "pointer-events-none opacity-50",
        )}
        onClick={() => inputRef.current?.focus()}
      >
        {value.map((tag) => (
          <Badge key={tag} variant="secondary" className="gap-1 pr-1 font-normal">
            {tag}
            <button type="button" aria-label={`Remove ${tag}`} className="rounded-sm p-0.5 hover:bg-foreground/10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" onClick={() => onValueChange(value.filter((t) => t !== tag))}>
              <XIcon className="size-3" />
            </button>
          </Badge>
        ))}
        <input
          ref={inputRef}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          value={draft}
          disabled={disabled || full}
          placeholder={full ? "" : value.length === 0 ? placeholder : ""}
          className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
          onChange={(e) => {
            setError(null)
            setDraft(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault()
              if (draft.trim() && add([draft])) setDraft("")
            } else if (e.key === "Backspace" && draft === "" && value.length > 0) {
              onValueChange(value.slice(0, -1))
            }
          }}
          onBlur={() => {
            if (draft.trim() && add([draft])) setDraft("")
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text")
            if (/[,\n]/.test(text)) {
              e.preventDefault()
              add(text.split(/[,\n]/))
            }
          }}
        />
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
