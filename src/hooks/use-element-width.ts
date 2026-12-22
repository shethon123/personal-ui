import { useCallback, useState } from "react"

/**
 * Width of an element, so a layout responds to the space it is given rather than to the window.
 * `null` until the element is mounted.
 */
export function useElementWidth(): [(el: HTMLElement | null) => (() => void) | undefined, number | null] {
  const [width, setWidth] = useState<number | null>(null)
  const ref = useCallback((el: HTMLElement | null) => {
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return [ref, width]
}
