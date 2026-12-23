import { NumberField } from "@base-ui/react/number-field"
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

/** Shows a number as it is: the same in every locale, no thousands separators. Rounding is `precision`'s job. */
const FORMAT: Intl.NumberFormatOptions = { useGrouping: false, maximumFractionDigits: 20 }

/**
 * Number field with decrement and increment buttons. Arrow keys step; Shift steps by ten; Home and End go to min and max;
 * holding a button keeps stepping. Typing is free; the value is clamped to min and max when the field loses focus.
 */
export function NumberInput({ value, onValueChange, min, max, step = 1, precision, unit, ariaLabel, placeholder, disabled, invalid, className }: NumberInputProps) {
  const places = precision ?? decimals(step)
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, Number(n.toFixed(places))))

  return (
    <NumberField.Root
      value={value}
      min={min}
      max={max}
      step={step}
      smallStep={step}
      largeStep={step * 10}
      locale="en-US"
      format={FORMAT}
      allowOutOfRange // while typing; clamped on blur below
      disabled={disabled}
      onValueChange={(next, { reason, event }) => {
        if (next === null || reason.startsWith("input-")) return onValueChange(next)
        const key = "key" in event ? event.key : undefined
        if (value === null && key !== "Home" && key !== "End") {
          // The first step from an empty field counts from the minimum.
          const down = reason === "decrement-press" || key === "ArrowDown"
          return onValueChange(clamp((min ?? 0) + (down ? -1 : 1) * step * ("shiftKey" in event && event.shiftKey ? 10 : 1)))
        }
        onValueChange(clamp(next))
      }}
      onValueCommitted={(next, { reason }) => {
        if (reason === "input-blur" && next !== null && clamp(next) !== next) onValueChange(clamp(next))
      }}
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      <NumberField.Decrement aria-label={`Decrease ${ariaLabel}`} render={<Button type="button" variant="outline" size="icon" />}>
        <MinusIcon />
      </NumberField.Decrement>
      <NumberField.Input
        inputMode="decimal"
        role="spinbutton"
        aria-roledescription={undefined}
        aria-label={ariaLabel}
        aria-valuenow={value ?? undefined}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-invalid={invalid || undefined}
        placeholder={placeholder}
        // A comma would be read as a thousands separator, turning 1,5 into 15, so it is not accepted.
        onChange={(e) => e.target.value.includes(",") && e.preventBaseUIHandler()}
        onPaste={(e) => {
          if (!e.clipboardData.getData("text/plain").includes(",")) return
          e.preventBaseUIHandler()
          e.preventDefault()
        }}
        render={<Input className="w-20 text-center tabular-nums" />}
      />
      <NumberField.Increment aria-label={`Increase ${ariaLabel}`} render={<Button type="button" variant="outline" size="icon" />}>
        <PlusIcon />
      </NumberField.Increment>
      {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
    </NumberField.Root>
  )
}
