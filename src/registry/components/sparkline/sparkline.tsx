import * as React from "react"

import { cn } from "@/lib/utils"

export type SparklineProps = {
  values: number[]
  /** Describes the trend for assistive tech, for example "Requests, last 24 hours". */
  ariaLabel: string
  tone?: "default" | "success" | "warning" | "error"
  /** Fill the area under the line. */
  filled?: boolean
  /** Size with classes; default `h-6 w-24`. */
  className?: string
}

const TONE = { default: "text-primary", success: "text-success", warning: "text-warning", error: "text-destructive" }

/** A tiny trend line with no axes, for tables and metric tiles. Drawn as plain SVG, no chart library. */
export function Sparkline({ values, ariaLabel, tone = "default", filled, className }: SparklineProps) {
  const id = React.useId()
  const pts = values.filter(Number.isFinite)
  if (pts.length < 2) return <span role="img" aria-label={`${ariaLabel}: not enough data`} className={cn("inline-block h-6 w-24 border-b border-dashed", className)} />
  const min = Math.min(...pts)
  const max = Math.max(...pts)
  const span = max - min || 1
  const x = (i: number) => (i / (pts.length - 1)) * 100
  const y = (v: number) => 92 - ((v - min) / span) * 84 // 8% padding top and bottom
  const line = pts.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(2)},${y(v).toFixed(2)}`).join(" ")
  return (
    <svg role="img" aria-label={ariaLabel} viewBox="0 0 100 100" preserveAspectRatio="none" className={cn("h-6 w-24 overflow-visible", TONE[tone], className)}>
      {filled && (
        <>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.25} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <path d={`${line} L100,100 L0,100 Z`} fill={`url(#${id})`} />
        </>
      )}
      <path d={line} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
