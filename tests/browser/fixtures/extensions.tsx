/**
 * Mounts one component with props a test chooses and changes, which a catalog preview cannot. A test imports this module
 * from the Vite dev server inside a catalog page, so it gets the app's React and styles.
 */
import { createElement, type ComponentType } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AudioPlayer } from "@/registry/components/audio-player/audio-player"
import { DataTable, type DataTableColumn } from "@/registry/components/data-table/data-table"
import { SectionCards } from "@/registry/components/section-cards/section-cards"
import { SettingsSection } from "@/registry/components/settings-section/settings-section"
import { SortableHeader } from "@/registry/components/sortable-header/sortable-header"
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

type Item = { id: number; name: string; amount: string }
/** The ways apps fill a right-aligned column. */
const RIGHT: DataTableColumn<Item>[] = [
  { id: "plain", header: "Plain", cell: (r) => r.amount },
  { id: "sorted", header: <SortableHeader label="Sorted" direction="none" onSort={() => undefined} />, cell: (r) => r.amount },
  { id: "wrapped", header: "Wrapped", cell: (r) => <div className="text-right tabular-nums">{r.amount}</div> },
  { id: "pieces", header: "Pieces", cell: (r) => <><b>{r.amount}</b> <span>EUR</span></> },
  { id: "full", header: "Full", cell: () => <div data-testid="full" className="h-2 w-full bg-muted" /> },
  { id: "button", header: "Button", cell: () => <Button size="sm">Open</Button> },
  { id: "flex", header: "Flex", cell: () => <div className="flex gap-1"><Button size="sm">Edit</Button><Button size="sm">Copy</Button></div> },
  { id: "between", header: "Between", cell: () => <div className="flex justify-between"><i>L</i><i>R</i></div> },
  { id: "end", header: "End", cell: () => <div className="flex justify-end"><i>End</i></div> },
]
const NAME: DataTableColumn<Item> = { id: "name", header: "Name", cell: (r) => r.name }

const COMPONENTS = {
  table: ({ rows, show, ...props }: { rows: number; show?: string[] }) => {
    const data = Array.from({ length: rows }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}`, amount: ["1,111.11", "980.00", "7.50"][i % 3] }))
    const right = RIGHT.filter((c) => show?.includes(c.id)).map((c, i) => ({ ...c, align: "right" as const, width: "w-40", priority: i + 1 }))
    return <DataTable data={data} columns={[NAME, ...right]} {...props} />
  },
  /** A right-aligned column in the first place, with one that can move under it. */
  rightFirst: () => (
    <DataTable data={[{ id: 1, name: "A name that takes a good part of the width", amount: "7.50" }]} columns={[{ ...RIGHT[0], align: "right", width: "w-40" }, { ...NAME, priority: 1 }]} />
  ),
  settings: () => (
    <SettingsSection title="Synchronisation and backups" description="Choose what is kept on this computer, and how often it is copied to the other one." footer={<Button>Save changes</Button>}>
      <Input aria-label="Folder" defaultValue="/home/ada/Documents/Backups" />
    </SettingsSection>
  ),
  cards: ({ count = 4 }: { count?: number }) => (
    <SectionCards metrics={Array.from({ length: count }, (_, i) => ({ id: `${i}`, label: "Active accounts", value: "45,678", delta: "+12.5%", trend: "up" as const, headline: "Strong user retention", detail: "Engagement exceeds targets" }))} />
  ),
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
