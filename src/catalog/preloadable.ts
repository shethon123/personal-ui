import { createElement, lazy, type ComponentType } from "react"

/**
 * `React.lazy` with a `preload`. A page preloaded before the first render is drawn at once. `lazy` alone would still
 * show its fallback for a moment, and React then holds the page back for up to 300 ms so that it does not flicker.
 */
export function preloadable<P extends object>(load: () => Promise<ComponentType<P>>) {
  let loaded: ComponentType<P> | undefined
  const Lazy = lazy(() => load().then((component) => ({ default: component })))
  const Page = (props: P) => createElement((loaded ?? Lazy) as ComponentType<P>, props)
  return Object.assign(Page, {
    preload: async () => {
      loaded = await load()
    },
  })
}
