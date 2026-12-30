import { useEffect, useMemo, useRef, useState } from "react"
import { ExternalLinkIcon, PlusIcon, RotateCcwIcon } from "lucide-react"
import { toast } from "sonner"

import { useDensity, type Density } from "@/components/density-provider"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { collections } from "@/catalog/collections/store"
import { PREVIEW_HEIGHT_MESSAGE, previewHref } from "@/catalog/preview/params"
import { findStory, type Control } from "@/catalog/stories"
import { deriveControls } from "@/catalog/stories/derive-controls"
import type { CatalogItem } from "./registry-data"
import { Segmented } from "./shared"

type ThemeView = "light" | "dark" | "both"
type DensityView = Density | "both"
type Width = "full" | "narrow"
const NARROW = "24rem"

/** Controls for a story: its own list, or the item's typed props when the story has none. A primitive's stories do not read props. */
function controlsFor(item: CatalogItem): Control[] {
  const story = findStory(item.id)
  if (story?.controls) return story.controls
  const api = item.level === "primitive" ? {} : (item.api ?? {})
  return deriveControls(api[story?.main ?? Object.keys(api)[0]])
}

function ControlField({ control, value, onChange }: { control: Control; value: unknown; onChange: (v: unknown) => void }) {
  const id = `ctl-${control.name}`
  const label = control.label ?? control.name
  if (control.kind === "boolean") {
    return (
      <div className="flex items-center justify-between gap-2">
        <Label htmlFor={id} className="font-mono text-xs">{label}</Label>
        <Switch id={id} checked={Boolean(value)} onCheckedChange={onChange} />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="font-mono text-xs">{label}</Label>
      {control.kind === "select" ? (
        <Select value={String(value ?? control.options[0])} onValueChange={(v) => onChange(v)}>
          <SelectTrigger id={id} size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {control.options.map((o) => (
              <SelectItem key={o} value={o}>
                {o}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : control.kind === "number" ? (
        <Input id={id} type="number" min={control.min} max={control.max} step={control.step} value={value === undefined || value === null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />
      ) : (
        <Input id={id} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  )
}

function Frame({ item, label, state, theme, density, props, narrow }: { item: CatalogItem; label: string | null; state: string; theme: "light" | "dark"; density: Density; props: Record<string, unknown>; narrow: boolean }) {
  const hash = previewHref({ id: item.id, state, theme, density, props })
  const [height, setHeight] = useState(180)
  const ref = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== PREVIEW_HEIGHT_MESSAGE || e.source !== ref.current?.contentWindow) return
      setHeight(Math.min(Math.max(Number(e.data.height) || 0, 96), 720))
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])
  return (
    <figure className="flex min-w-0 flex-1 flex-col gap-1.5">
      {label && <figcaption className="text-xs text-muted-foreground">{label}</figcaption>}
      <iframe
        ref={ref}
        title={`${item.title} preview (${theme}, ${density})`}
        src={`${window.location.pathname}${hash}`}
        style={{ height, maxWidth: narrow ? NARROW : undefined }}
        className="block w-full rounded-lg border bg-background"
      />
    </figure>
  )
}

export function ComponentStage({ item }: { item: CatalogItem }) {
  const story = findStory(item.id)
  const { resolvedTheme, setTheme } = useTheme()
  const { density: globalDensity, setDensity } = useDensity()
  const controls = useMemo(() => controlsFor(item), [item])
  const [values, setValues] = useState<Record<string, unknown>>(() => ({ ...story?.base }))
  const [state, setState] = useState("default")
  // Light and dark (or comfortable and compact) follow the header toggles; "both" is a local choice on top of them.
  const [bothThemes, setBothThemes] = useState(false)
  const [bothDensities, setBothDensities] = useState(false)
  const themeView: ThemeView = bothThemes ? "both" : resolvedTheme
  const densityView: DensityView = bothDensities ? "both" : globalDensity
  const [width, setWidth] = useState<Width>("full")

  if (!story) {
    return (
      <div className="rounded-lg border border-dashed">
        <EmptyState title="No preview yet" description={`Add a story for ${item.id} in src/catalog/stories. The registry build reports which items lack one.`} />
      </div>
    )
  }

  const states = item.states.length ? item.states : ["default"]
  const themes: ("light" | "dark")[] = themeView === "both" ? ["light", "dark"] : [themeView]
  const densities: Density[] = densityView === "both" ? ["comfortable", "compact"] : [densityView]
  const cells = themes.flatMap((t) => densities.map((d) => ({ theme: t, density: d })))
  const changed = Object.keys(values).some((k) => values[k] !== story.base?.[k])
  // Only what differs from the defaults is worth recording as configuration.
  const configuration = Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== story.base?.[k]))
  const first = cells[0]

  return (
    <section aria-label="Preview" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {states.length > 1 && <Segmented label="State" value={state} onChange={setState} options={states.map((s) => ({ value: s, label: s }))} />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Segmented<Width> label="Frame width" value={width} onChange={setWidth} options={[{ value: "full", label: "Full" }, { value: "narrow", label: "Narrow" }]} />
          <Segmented<ThemeView> label="Theme" value={themeView} onChange={(v) => { setBothThemes(v === "both"); if (v !== "both") setTheme(v) }} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "both", label: "Both" }]} />
          <Segmented<DensityView> label="Density" value={densityView} onChange={(v) => { setBothDensities(v === "both"); if (v !== "both") setDensity(v) }} options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }, { value: "both", label: "Both" }]} />
          <Button variant="outline" size="sm" nativeButton={false} render={<a href={previewHref({ id: item.id, state, theme: first.theme, density: first.density, props: values })} target="_blank" rel="noreferrer" />}>
            <ExternalLinkIcon /> New tab
          </Button>
        </div>
      </div>
      <div className="grid gap-4 @3xl/main:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="rounded-xl border bg-muted/40 p-3">
          <div className={cells.length > 2 ? "grid gap-3 md:grid-cols-2" : "flex flex-col gap-3 md:flex-row"}>
            {cells.map((c) => (
              <Frame key={`${c.theme}-${c.density}`} item={item} state={state} theme={c.theme} density={c.density} props={values} narrow={width === "narrow"} label={cells.length > 1 ? `${c.theme === "light" ? "Light" : "Dark"} · ${c.density}` : null} />
            ))}
          </div>
        </div>
        <aside aria-label="Properties" className="flex flex-col gap-3 rounded-xl border p-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-medium">Properties</h3>
            {changed && (
              <Button variant="ghost" size="xs" className="ml-auto" onClick={() => setValues({ ...story.base })}>
                <RotateCcwIcon /> Reset
              </Button>
            )}
          </div>
          {controls.length === 0 ? (
            <p className="text-xs text-muted-foreground">This component has no simple properties to edit.{item.api && " Open the API tab for its typed props."}</p>
          ) : (
            controls.map((c) => <ControlField key={c.name} control={c} value={values[c.name]} onChange={(v) => setValues((cur) => ({ ...cur, [c.name]: v }))} />)
          )}
          {changed && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                collections.add(item.id, { props: configuration })
                toast(`Added ${item.title} with ${Object.keys(configuration).length} changed propert${Object.keys(configuration).length === 1 ? "y" : "ies"}`)
              }}
            >
              <PlusIcon /> Add with these properties
            </Button>
          )}
        </aside>
      </div>
    </section>
  )
}
