/**
 * Mounts one component with props a test chooses and changes, which a catalog preview cannot. A test imports this module
 * from the Vite dev server inside a catalog page, so it gets the app's React and styles.
 */
import { createElement, type ComponentType } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"

import { AudioPlayer } from "@/registry/components/audio-player/audio-player"
import { StatusBar } from "@/registry/components/status-bar/status-bar"
import { StatusIndicator } from "@/registry/components/status-indicator/status-indicator"
import { TaskProgress } from "@/registry/components/task-progress/task-progress"
import { WorkspaceSplit } from "@/registry/layouts/workspace-split-01"

/** 30 seconds of silence, so playback needs no audio file. */
export function silence(): string {
  const rate = 8000
  const n = rate * 30
  const v = new DataView(new ArrayBuffer(44 + n * 2))
  const text = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  text(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); text(8, "WAVE"); text(12, "fmt ")
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, n * 2, true)
  return URL.createObjectURL(new Blob([v.buffer], { type: "audio/wav" }))
}

const COMPONENTS = {
  audio: AudioPlayer,
  statusBar: StatusBar,
  tasks: TaskProgress,
  split: WorkspaceSplit,
  indicators: ({ count, ...props }: { count: number; tone: "success"; label: string }) =>
    Array.from({ length: count }, (_, i) => createElement(StatusIndicator, { key: i, ...props })),
} as unknown as Record<string, ComponentType<Record<string, unknown>>>

export function mount(name: string, initial: Record<string, unknown>, width = 600, height = 400) {
  document.getElementById("root")!.style.display = "none"
  const host = document.body.appendChild(document.createElement("div"))
  host.id = "harness"
  host.style.cssText = `width:${width}px;height:${height}px`
  const root = createRoot(host)
  let props = initial
  const log: unknown[] = []
  // A callback prop named in `record` adds what it is called with to the log.
  const record = (initial.record as string[] | undefined) ?? []
  const callbacks = Object.fromEntries(record.map((key) => [key, (...args: unknown[]) => log.push(args)]))
  const render = () => flushSync(() => root.render(createElement(COMPONENTS[name], { ...props, ...callbacks })))
  render()
  const handle = {
    log,
    set(next: Record<string, unknown>) {
      props = { ...props, ...next }
      render()
    },
    unmount: () => root.unmount(),
  }
  Object.assign(window, { harness: handle })
}
