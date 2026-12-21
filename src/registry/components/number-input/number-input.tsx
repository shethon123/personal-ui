import * as React from "react"
import { MinusIcon, PlusIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

export type NumberInputProps = {
  /** `null` is an empty field. */
  value: number | null
  onValueChange: (value: number | null) => void
  min?: number
  max?: number
  step?: number
  /** Decimal places kept when stepping and on blur. Default: as many as `step` has. */
  precision?: number
  /** Shown after the field, for example "px" or "ms". */
  unit?: string
  ariaLabel: string
  placeholder?: string
  disabled?: boolean
  invalid?: boolean
  className?: string
}

const decimals = (n: number) => (String(n).split(".")[1] ?? "").length

/**
 * Number field with decrement and increment buttons. Arrow keys step; Shift steps by ten.
 * Typing is free; the value is clamped to min and max when the field loses focus.
 */
export function NumberInput({ value, onValueChange, min, max, step = 1, precision, unit, ariaLabel, placeholder, disabled, invalid, className }: NumberInputProps) {
  const places = precision ?? decimals(step)
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, Number(n.toFixed(places))))
  const [text, setText] = React.useState(value === null ? "" : String(value))
  const [prev, setPrev] = React.useState(value)
  // Follow the value when the parent changes it (not while the user is mid-typing the same number).
  if (value !== prev) {
    setPrev(value)
    if (value !== Number(text) || (value === null && text !== "")) setText(value === null ? "" : String(value))
  }

  const commit = (n: number | null) => {
    const next = n === null ? null : clamp(n)
    setText(next === null ? "" : String(next))
    setPrev(next)
    onValueChange(next)
  }
  const stepBy = (dir: 1 | -1, big = false) => commit((value ?? (min ?? 0)) + dir * step * (big ? 10 : 1))
  const atMin = value !== null && min !== undefined && value <= min
  const atMax = value !== null && max !== undefined && value >= max

  return (
    <div className={cn("inline-flex items-center gap-1.5", className)}>
      <Button type="button" variant="outline" size="icon" aria-label={`Decrease ${ariaLabel}`} disabled={disabled || atMin} onClick={() => stepBy(-1)} tabIndex={-1}>
        <MinusIcon />
      </Button>
      <Input
        inputMode="decimal"
        role="spinbutton"
        aria-label={ariaLabel}
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-invalid={invalid || undefined}
        value={text}
        placeholder={placeholder}
        disabled={disabled}
        className="w-20 text-center tabular-nums"
        onChange={(e) => {
          setText(e.target.value)
          const n = e.target.value.trim() === "" ? null : Number(e.target.value)
          if (n === null || Number.isFinite(n)) {
            setPrev(n)
            onValueChange(n)
          }
        }}
        onBlur={() => {
          const n = text.trim() === "" ? null : Number(text)
          commit(n !== null && Number.isFinite(n) ? n : value)
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault()
            stepBy(e.key === "ArrowUp" ? 1 : -1, e.shiftKey)
          }
        }}
      />
      <Button type="button" variant="outline" size="icon" aria-label={`Increase ${ariaLabel}`} disabled={disabled || atMax} onClick={() => stepBy(1)} tabIndex={-1}>
        <PlusIcon />
      </Button>
      {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
    </div>
  )
}
