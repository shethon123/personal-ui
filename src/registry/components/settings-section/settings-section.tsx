import * as React from "react"

import { cn } from "@/lib/utils"

export type SettingsSectionProps = {
  title: string
  description?: string
  /** Small icon shown in a tinted tile beside the title. */
  icon?: React.ReactNode
  /** The fields. Compose with `FieldGroup` and `Field` from the field primitive. */
  children: React.ReactNode
  /** Footer row, usually Save / Cancel buttons. */
  footer?: React.ReactNode
  className?: string
}

/**
 * One titled group in a settings page: title and description on the left,
 * fields on the right (stacked on narrow widths).
 */
export function SettingsSection({ title, description, icon, children, footer, className }: SettingsSectionProps) {
  const titleId = React.useId()
  return (
    <section
      aria-labelledby={titleId}
      className={cn("grid gap-6 border-b py-6 last:border-b-0 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]", className)}
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-2.5">
          {icon && (
            <span
              className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4"
              aria-hidden
            >
              {icon}
            </span>
          )}
          <h2 id={titleId} className="text-sm font-semibold">
            {title}
          </h2>
        </div>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="flex flex-col gap-6">
        {children}
        {footer && <div className="flex items-center gap-2">{footer}</div>}
      </div>
    </section>
  )
}
