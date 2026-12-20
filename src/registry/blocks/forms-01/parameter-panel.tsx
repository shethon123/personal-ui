import * as React from "react"
import { RotateCcwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"

export type ParameterValue = number | string | boolean

type ParameterBase = {
  id: string
  label: string
  description?: string
  disabled?: boolean
}

export type NumberParameter = ParameterBase & {
  type: "number"
  min: number
  max: number
  step?: number
  unit?: string
}
export type SelectParameter = ParameterBase & {
  type: "select"
  options: { value: string; label: string }[]
}
export type BooleanParameter = ParameterBase & { type: "boolean" }
export type TextParameter = ParameterBase & {
  type: "text"
  placeholder?: string
  maxLength?: number
}

export type Parameter = NumberParameter | SelectParameter | BooleanParameter | TextParameter

export type ParameterPanelProps = {
  parameters: Parameter[]
  values: Record<string, ParameterValue>
  onChange: (id: string, value: ParameterValue) => void
  /** Adds a "Reset" button in the panel header when provided. */
  onReset?: () => void
  /** Validation messages keyed by parameter id. */
  errors?: Record<string, string | undefined>
  title?: string
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

function NumberControl({
  param,
  value,
  onChange,
  invalid,
  id,
}: {
  param: NumberParameter
  value: number
  onChange: (v: number) => void
  invalid: boolean
  id: string
}) {
  // Typing is kept as a draft so intermediate input ("1" on the way to "15") isn't clamped.
  const [draft, setDraft] = React.useState<string | null>(null)

  const commit = () => {
    if (draft !== null) {
      const parsed = Number(draft)
      if (draft.trim() !== "" && Number.isFinite(parsed)) onChange(clamp(parsed, param.min, param.max))
      setDraft(null)
    }
  }

  return (
    <div className="flex items-center gap-3">
      <Slider
        aria-label={param.label}
        min={param.min}
        max={param.max}
        step={param.step ?? 1}
        value={[value]}
        disabled={param.disabled}
        onValueChange={(v) => onChange(Array.isArray(v) ? v[0] : v)}
      />
      <div className="flex w-32 shrink-0 items-center justify-end gap-1.5">
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          className="h-8 w-20 text-right tabular-nums"
          min={param.min}
          max={param.max}
          step={param.step ?? 1}
          value={draft ?? String(value)}
          disabled={param.disabled}
          aria-invalid={invalid || undefined}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === "Enter" && commit()}
        />
        {param.unit && <span className="text-sm text-muted-foreground">{param.unit}</span>}
      </div>
    </div>
  )
}

/**
 * Controlled panel of typed parameters (number, select, boolean, text), for tuning
 * settings in technical or desktop tools. The host owns the values.
 */
export function ParameterPanel({ parameters, values, onChange, onReset, errors = {}, title }: ParameterPanelProps) {
  const uid = React.useId()
  return (
    <div className="flex flex-col gap-4">
      {(title || onReset) && (
        <div className="flex items-center justify-between gap-2">
          {title && <h3 className="text-sm font-medium">{title}</h3>}
          {onReset && (
            <Button variant="ghost" size="sm" className="ml-auto" onClick={onReset}>
              <RotateCcwIcon data-icon="inline-start" />
              Reset
            </Button>
          )}
        </div>
      )}
      <FieldGroup>
        {parameters.map((param) => {
          const controlId = `${uid}-${param.id}`
          const error = errors[param.id]
          const value = values[param.id]
          return (
            <Field
              key={param.id}
              orientation={param.type === "boolean" ? "horizontal" : "vertical"}
              data-invalid={error ? true : undefined}
              data-disabled={param.disabled ? true : undefined}
            >
              {param.type === "boolean" ? (
                <>
                  <div className="flex flex-1 flex-col gap-0.5">
                    <FieldLabel htmlFor={controlId}>{param.label}</FieldLabel>
                    {param.description && <FieldDescription>{param.description}</FieldDescription>}
                  </div>
                  <Switch
                    id={controlId}
                    checked={Boolean(value)}
                    disabled={param.disabled}
                    onCheckedChange={(checked) => onChange(param.id, checked)}
                  />
                </>
              ) : (
                <>
                  <FieldLabel htmlFor={controlId}>{param.label}</FieldLabel>
                  {param.type === "number" && (
                    <NumberControl
                      id={controlId}
                      param={param}
                      value={typeof value === "number" ? value : param.min}
                      invalid={Boolean(error)}
                      onChange={(v) => onChange(param.id, v)}
                    />
                  )}
                  {param.type === "select" && (
                    <Select
                      value={typeof value === "string" ? value : null}
                      disabled={param.disabled}
                      onValueChange={(v) => v !== null && onChange(param.id, v)}
                      items={param.options}
                    >
                      <SelectTrigger id={controlId} className="w-full" aria-invalid={Boolean(error) || undefined}>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        {param.options.map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {param.type === "text" && (
                    <Input
                      id={controlId}
                      value={typeof value === "string" ? value : ""}
                      placeholder={param.placeholder}
                      maxLength={param.maxLength}
                      disabled={param.disabled}
                      aria-invalid={Boolean(error) || undefined}
                      onChange={(e) => onChange(param.id, e.target.value)}
                    />
                  )}
                  {param.description && <FieldDescription>{param.description}</FieldDescription>}
                </>
              )}
              <FieldError>{error}</FieldError>
            </Field>
          )
        })}
      </FieldGroup>
    </div>
  )
}
