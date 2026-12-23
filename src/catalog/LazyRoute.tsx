import { Component, Suspense, type ReactNode } from "react"

import { Skeleton } from "@/components/ui/skeleton"
import { ErrorPanel } from "@/registry/components/error-panel/error-panel"

function RouteSkeleton() {
  return (
    <div data-route-loading role="status" aria-busy="true" aria-label="Loading" className="flex w-full flex-col gap-4 p-6">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}

class RouteErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="p-6">
        <ErrorPanel title="This page could not be shown" message="Its code may have failed to load. Check your connection and try again." details={error.message} onRetry={() => window.location.reload()} />
      </div>
    )
  }
}

/** Around a page made with `React.lazy`: a skeleton while its code loads, an error panel if that fails. Give it a `key` per page. */
export function LazyRoute({ children }: { children: ReactNode }) {
  return (
    <RouteErrorBoundary>
      <Suspense fallback={<RouteSkeleton />}>{children}</Suspense>
    </RouteErrorBoundary>
  )
}
