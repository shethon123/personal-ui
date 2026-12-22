import { useRef, useState } from "react"
import { ExternalLinkIcon, MonitorIcon, RotateCcwIcon, SlidersHorizontalIcon, SmartphoneIcon, TabletIcon } from "lucide-react"

import { useDensity } from "@/components/density-provider"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"
import { go, href } from "@/catalog/app/router"
import { InspectorPanel } from "@/registry/components/inspector-panel/inspector-panel"
import { SegmentedControl } from "@/registry/components/segmented-control/segmented-control"
import { concepts } from "./concepts"
import { useElementWidth } from "@/hooks/use-element-width"
import { LabInspector } from "./LabInspector"
import { labHref } from "./params"
import { change, fromPreset, isEdited, type PresetState } from "./preset-state"

const VIEWPORTS = [
  { value: "full", label: "Fill the space", icon: <MonitorIcon />, width: undefined },
  { value: "tablet", label: "Tablet, 768 px", icon: <TabletIcon />, width: "48rem" },
  { value: "narrow", label: "Phone, 384 px", icon: <SmartphoneIcon />, width: "24rem" },
]

const INSPECTOR_KEY = "personal-ui.catalog.lab-inspector"
const readInspector = () => {
  try {
    return localStorage.getItem(INSPECTOR_KEY) === "open"
  } catch {
    return false
  }
}

/** Compact dropdown whose label sits inside the trigger. */
function Picker({ label, value, options, onChange, suffix, className }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (id: string) => void; suffix?: string; className?: string }) {
  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger aria-label={label} className={cn("min-w-0 bg-card", className)}>
        <span aria-hidden className="text-muted-foreground">{label}</span>
        <SelectValue>
          {(v: string) => (
            <>
              <span className="truncate font-medium">{options.find((o) => o.id === v)?.label}</span>
              {suffix && <span className="text-xs text-muted-foreground">{suffix}</span>}
            </>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="w-auto min-w-(--anchor-width)">
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/**
 * Draft layouts to try before any becomes a registry item. One toolbar picks what is shown and how; the inspector
 * adjusts it; the preview gets the rest of the window.
 */
export function LabPage({ id }: { id?: string }) {
  const concept = concepts.find((c) => c.id === id) ?? concepts[0]
  const { resolvedTheme } = useTheme()
  const { density } = useDensity()
  const [states, setStates] = useState<Record<string, PresetState>>({})
  const [viewport, setViewport] = useState("full")
  const [inspectorOpen, setInspectorOpen] = useState(readInspector)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [ref, width] = useElementWidth()
  const inspectorButton = useRef<HTMLButtonElement>(null)

  const state = states[concept.id] ?? fromPreset(concept.presets[0])
  const preset = concept.presets.find((p) => p.id === state.presetId) ?? concept.presets[0]
  const edited = isEdited(state, concept.presets)
  const update = (next: PresetState) => setStates((all) => ({ ...all, [concept.id]: next }))
  const url = labHref({ id: concept.id, theme: resolvedTheme, density, props: state.props })

  // With little room the inspector is a slide-over, so it never squeezes the preview away.
  const compact = width !== null && width < 768
  const shown = compact ? sheetOpen : inspectorOpen
  const setShown = (open: boolean) => {
    if (compact) return setSheetOpen(open)
    setInspectorOpen(open)
    try {
      localStorage.setItem(INSPECTOR_KEY, open ? "open" : "closed")
    } catch {
      /* storage unavailable: keep in memory */
    }
  }
  const sections = <LabInspector concept={concept} props={state.props} onChange={(name, value) => update(change(state, name, value, concept.presets))} />

  return (
    // Cancels the page padding and fills the window below the catalog header, so only the preview scrolls.
    <div ref={ref} className="-my-4 flex h-[calc(100svh-(--spacing(12)))] min-h-96 min-w-0 flex-col md:-my-6 md:h-[calc(100svh-(--spacing(16)))]">
      <div role="toolbar" aria-label="Preview" className="flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
        <Picker label="Layout" value={concept.id} options={concepts.map((c) => ({ id: c.id, label: c.title }))} onChange={(next) => go(href.lab(next))} />
        <Picker
          label="Preset"
          value={preset.id}
          options={concept.presets}
          suffix={edited ? "edited" : undefined}
          onChange={(next) => update(fromPreset(concept.presets.find((p) => p.id === next) ?? preset))}
        />
        {edited && (
          <Tooltip>
            <TooltipTrigger render={<Button variant="ghost" size="icon" aria-label={`Reset to ${preset.label}`} onClick={() => update(fromPreset(preset))} />}>
              <RotateCcwIcon />
            </TooltipTrigger>
            <TooltipContent>Reset to {preset.label}</TooltipContent>
          </Tooltip>
        )}
        <div className="ml-auto flex items-center gap-2">
          <SegmentedControl ariaLabel="Viewport" value={viewport} onValueChange={setViewport} options={VIEWPORTS.map(({ value, label, icon }) => ({ value, label, icon, iconOnly: true }))} />
          <DensityToggle />
          <ThemeToggle />
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Open preview in a full window" nativeButton={false} render={<a href={url} target="_blank" rel="noreferrer" />} />}>
              <ExternalLinkIcon />
            </TooltipTrigger>
            <TooltipContent>Open in a full window</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger render={<Button ref={inspectorButton} variant={shown ? "secondary" : "outline"} size="icon" aria-label="Configure layout" aria-expanded={shown} onClick={() => setShown(!shown)} />}>
              <SlidersHorizontalIcon />
            </TooltipTrigger>
            <TooltipContent>{shown ? "Hide" : "Show"} layout options</TooltipContent>
          </Tooltip>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 justify-center p-2">
          <iframe
            title={`${concept.title} preview`}
            src={`${window.location.pathname}${url}`}
            style={{ maxWidth: VIEWPORTS.find((v) => v.value === viewport)?.width }}
            className="block h-full w-full min-w-0 rounded-lg border bg-background"
          />
        </div>
        {!compact && inspectorOpen && (
          <InspectorPanel
            title="Layout options"
            subtitle={`${concept.title}, ${preset.label}`}
            className="w-72 shrink-0 border-l md:rounded-br-xl"
            onClose={() => {
              setShown(false)
              inspectorButton.current?.focus()
            }}
          >
            {sections}
          </InspectorPanel>
        )}
      </div>

      {compact && (
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent className="gap-0 bg-card p-0">
            <div className="flex h-12 shrink-0 items-center border-b px-3">
              <SheetTitle className="text-sm">Layout options</SheetTitle>
              <SheetDescription className="sr-only">Adjust the {preset.label} preset</SheetDescription>
            </div>
            <div className="flex min-h-0 flex-1 flex-col divide-y overflow-auto">{sections}</div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}
