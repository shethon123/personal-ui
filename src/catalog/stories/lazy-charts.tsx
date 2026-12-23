import { lazy } from "react"

export const ChartAreaInteractive = lazy(() => import("./chart-demos").then((m) => ({ default: m.ChartAreaInteractive })))
export const ChartDemo = lazy(() => import("./chart-demos").then((m) => ({ default: m.ChartDemo })))
export const ChartPrimitiveDemo = lazy(() => import("./chart-demos").then((m) => ({ default: m.ChartPrimitiveDemo })))
