import { TrendingDownIcon, TrendingUpIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

export type Metric = {
  id: string
  label: string
  /** Pre-formatted display value. */
  value: string
  /** Pre-formatted change badge, e.g. "+12.5%". */
  delta?: string
  trend?: "up" | "down"
  headline?: string
  detail?: string
}

export type SectionCardsProps = {
  metrics: Metric[]
  loading?: boolean
  /** Number of placeholder cards while loading. */
  skeletonCount?: number
  emptyMessage?: string
}

const TREND_ICON = { up: TrendingUpIcon, down: TrendingDownIcon } as const

export function SectionCards({
  metrics,
  loading = false,
  skeletonCount = 4,
  emptyMessage = "No metrics to show.",
}: SectionCardsProps) {
  if (!loading && metrics.length === 0) {
    return <p className="px-4 text-sm text-muted-foreground lg:px-6">{emptyMessage}</p>
  }

  return (
    <div className="@container/cards w-full">
      <div
        aria-busy={loading}
        className="grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/cards:grid-cols-2 @5xl/cards:grid-cols-4"
      >
        {loading
          ? Array.from({ length: skeletonCount }, (_, i) => (
              <Card key={i} className="@container/card">
                <CardHeader>
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-2 h-8 w-32" />
                </CardHeader>
                <CardFooter className="flex-col items-start gap-1.5 border-t-0 bg-transparent pt-0">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-48" />
                </CardFooter>
              </Card>
            ))
          : metrics.map((metric) => {
              const TrendIcon = metric.trend ? TREND_ICON[metric.trend] : null
              return (
                <Card key={metric.id} className="@container/card">
                  <CardHeader>
                    <CardDescription>{metric.label}</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                      {metric.value}
                    </CardTitle>
                    {metric.delta && (
                      <CardAction>
                        <Badge variant="outline">
                          {TrendIcon && <TrendIcon />}
                          {metric.delta}
                        </Badge>
                      </CardAction>
                    )}
                  </CardHeader>
                  {(metric.headline || metric.detail) && (
                    <CardFooter className="flex-col items-start gap-1.5 border-t-0 bg-transparent pt-0 text-sm">
                      {metric.headline && (
                        <div className="line-clamp-1 flex gap-2 font-medium">
                          {metric.headline}
                          {TrendIcon && <TrendIcon className="size-4" />}
                        </div>
                      )}
                      {metric.detail && <div className="text-muted-foreground">{metric.detail}</div>}
                    </CardFooter>
                  )}
                </Card>
              )
            })}
      </div>
    </div>
  )
}
