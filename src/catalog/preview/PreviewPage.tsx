import { useEffect, useRef } from "react"

import { cn } from "@/lib/utils"
import { findStory } from "@/catalog/stories"
import { PREVIEW_HEIGHT_MESSAGE, type PreviewParams } from "./params"

/** One component, rendered by its story with the props and state in the URL. Sizes itself to its parent frame. */
export function PreviewPage({ params }: { params: PreviewParams }) {
  const story = findStory(params.id)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || window.parent === window || story?.frame === "window") return
    const send = () => window.parent.postMessage({ type: PREVIEW_HEIGHT_MESSAGE, id: params.id, height: Math.ceil(el.getBoundingClientRect().height) }, window.location.origin)
    const observer = new ResizeObserver(send)
    observer.observe(el)
    send()
    return () => observer.disconnect()
  }, [params.id, params.state, story])

  if (!story) return <div className="p-6 text-sm text-muted-foreground">No preview story for “{params.id}”.</div>
  const fill = story.frame === "fill" || Boolean(story.fillStates?.includes(params.state))
  const props = { ...story.base, ...params.props, ...story.states?.[params.state] }
  if (story.frame === "window") return <div className="bg-background text-foreground">{story.render(props, { state: params.state })}</div>
  return (
    <div ref={root} className={cn("bg-background text-foreground", fill ? "h-96" : "flex min-h-24 items-center justify-center p-6")}>
      <div className={cn(fill ? "h-full" : "w-full")}>{story.render(props, { state: params.state })}</div>
    </div>
  )
}
