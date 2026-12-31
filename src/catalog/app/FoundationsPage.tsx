import * as React from "react"
import { AlertCircleIcon, CheckIcon, InboxIcon, LoaderCircleIcon, SearchIcon, SettingsIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Toggle } from "@/components/ui/toggle"
import { useDensity } from "@/components/density-provider"
import { useTheme } from "@/components/theme-provider"
import { cn } from "@/lib/utils"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { ErrorPanel } from "@/registry/components/error-panel/error-panel"
import { categoryDescription, categoryLabel } from "./taxonomy"
import { Page } from "./shared"

/** Re-renders when the theme or density changes, so values read from the live CSS stay current. */
function useLiveStyle() {
  const { theme } = useTheme()
  const { density } = useDensity()
  return `${theme}/${density}`
}

const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 className="text-base font-semibold">{title}</h3>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  )
}

const Panel = ({ className, ...props }: React.ComponentProps<"div">) => <div className={cn("rounded-lg border bg-card", className)} {...props} />

// ------------------------------------------------------------------ colors
const COLOR_GROUPS: { title: string; note: string; tokens: string[] }[] = [
  { title: "Surfaces", note: "Canvas, panels and floating layers. In light, text fields, outline buttons and the active tab have the fill of a panel.", tokens: ["background", "card", "popover", "sidebar"] },
  { title: "Text", note: "Primary and secondary text. Pair each fill with its -foreground.", tokens: ["foreground", "muted-foreground", "card-foreground", "popover-foreground"] },
  { title: "Accent", note: "The one saturated colour: primary actions, active navigation, focus.", tokens: ["primary", "primary-foreground", "ring"] },
  { title: "Neutral fills", note: "Tracks, skeletons, hover and selected tints. Muted stays darker than the canvas.", tokens: ["secondary", "muted", "accent"] },
  { title: "Lines", note: "Hairline borders and field outlines.", tokens: ["border", "input", "sidebar-border"] },
  { title: "Status", note: "Use at /10 to /15 for tinted tiles; solid for dots and icons. Always with a word.", tokens: ["destructive", "success", "warning", "info"] },
  { title: "Data series", note: "chart-1 is the accent; the rest are calm supporting hues.", tokens: ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] },
]

function Colors() {
  useLiveStyle()
  return (
    <>
      {COLOR_GROUPS.map((g) => (
        <Section key={g.title} title={g.title} description={g.note}>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {g.tokens.map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-lg border bg-card p-2.5">
                <span className="size-10 shrink-0 rounded-md border" style={{ background: `var(--${t})` }} aria-hidden />
                <span className="flex min-w-0 flex-col">
                  <code className="truncate font-mono text-xs font-medium">--{t}</code>
                  <span className="font-mono text-xs break-all text-muted-foreground">{cssVar(`--${t}`)}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <Section title="In use" description="Tokens combined the way components use them.">
        <Panel className="flex flex-wrap items-center gap-3 p-4">
          <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-medium text-success">Success</span>
          <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-medium text-warning-foreground dark:text-warning">Warning</span>
          <span className="rounded-full bg-info/10 px-2.5 py-0.5 text-xs font-medium text-info">Info</span>
          <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive">Destructive</span>
          <span className="text-sm text-muted-foreground">Switch theme in the header; every value above updates.</span>
        </Panel>
      </Section>
    </>
  )
}

// ------------------------------------------------------------------ typography
const TYPE_SCALE: { role: string; classes: string; use: string; sample: string }[] = [
  { role: "Page title", classes: "text-lg font-semibold", use: "One per page. Desktop apps avoid larger headings.", sample: "Quarterly report" },
  { role: "Large figure", classes: "text-xl font-semibold tabular-nums", use: "The number a strip or card is about, up to text-3xl. Not for headings.", sample: "1,284" },
  { role: "Section heading", classes: "text-base font-semibold", use: "Groups within a page.", sample: "Recent activity" },
  { role: "Body", classes: "text-sm", use: "Default text and controls.", sample: "Pick a file to preview its contents." },
  { role: "Label", classes: "text-sm font-medium", use: "Field and column labels.", sample: "Project name" },
  { role: "Caption", classes: "text-xs text-muted-foreground", use: "Hints and helper text under a control.", sample: "Letters, numbers and dashes only." },
  { role: "Metadata", classes: "text-xs text-muted-foreground", use: "Timestamps, counts, secondary details.", sample: "Updated 3 minutes ago" },
  { role: "Numbers", classes: "text-sm tabular-nums", use: "Columns of figures, counters. Aligns digits; right-align a column that people compare.", sample: "1,284.50  98.2%  42" },
  { role: "Code and logs", classes: "font-mono text-xs leading-relaxed", use: "Identifiers, paths, command output, log lines.", sample: "npm run ui -- install data-table" },
]

function Typography() {
  return (
    <>
      <Section title="Font" description="Geist Variable for everything; the system monospace stack for code. Body is 14px; text sizes do not change with density.">
        <Panel className="flex flex-wrap items-end gap-6 p-4">
          <span className="text-4xl font-semibold">Aa</span>
          <span className="text-sm text-muted-foreground">Geist Variable, weights 400, 500 and 600. Avoid 700 and above.</span>
        </Panel>
      </Section>
      <Section title="Type scale" description="Where to start, not a limit. How to use it on a screen: starters/electron/docs/design-guide.md.">
        <Panel className="overflow-hidden">
          <ul className="divide-y">
            {TYPE_SCALE.map((t) => (
              <li key={t.role} className="grid items-baseline gap-x-6 gap-y-1 p-3 md:grid-cols-[10rem_1fr_1fr]">
                <span className="text-sm font-medium">{t.role}</span>
                <span className={t.classes}>{t.sample}</span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">{t.use}</span>
                  <code className="font-mono text-xs">{t.classes}</code>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </Section>
    </>
  )
}

// ------------------------------------------------------------------ spacing & density
/** Renders a box with `classes` and reports its measured size, so the numbers follow the density setting. */
function Measured({ classes, axis }: { classes: string; axis: "h" | "w" }) {
  const key = useLiveStyle()
  const ref = React.useRef<HTMLDivElement>(null)
  const [px, setPx] = React.useState<number | null>(null)
  React.useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPx(Math.round(axis === "h" ? r.height : r.width))
  }, [key, axis])
  return (
    <div className="flex items-center gap-3">
      <div ref={ref} className={cn("rounded-sm bg-primary/20 ring-1 ring-primary/40", classes)} />
      <span className="font-mono text-xs text-muted-foreground tabular-nums">{px === null ? "" : `${px}px`}</span>
    </div>
  )
}

const SPACING_STEPS: [number, string][] = [[1, "w-1"], [2, "w-2"], [3, "w-3"], [4, "w-4"], [6, "w-6"], [8, "w-8"], [12, "w-12"]]
const MEASURES: { name: string; classes: string; use: string }[] = [
  { name: "Control height (default)", classes: "h-8 w-12", use: "Buttons, inputs, selects." },
  { name: "Control height (small)", classes: "h-7 w-12", use: "Dense toolbars, table actions." },
  { name: "Control height (extra small)", classes: "h-6 w-12", use: "Inline chips and badges." },
  { name: "Header", classes: "h-12 w-12", use: "Application and page headers." },
]

function SpacingDensity() {
  const { density } = useDensity()
  return (
    <>
      <Section title="Spacing scale" description={`One 4px grid. Every height, padding and gap derives from --spacing, so one variable retunes the UI. Now: ${density}.`}>
        <Panel className="flex flex-col gap-2 p-4">
          {SPACING_STEPS.map(([n, w]) => (
            <div key={n} className="grid grid-cols-[6rem_1fr] items-center gap-3">
              <code className="font-mono text-xs">spacing {n}</code>
              <Measured classes={`h-3 ${w}`} axis="w" />
            </div>
          ))}
        </Panel>
      </Section>
      <Section title="Density" description="Comfortable (4px grid, default) and compact (3.5px). Toggle it in the header and watch the measurements change. Text and icon glyphs stay the same size.">
        <Panel className="overflow-hidden">
          <ul className="divide-y">
            {MEASURES.map((m) => (
              <li key={m.name} className="grid items-center gap-3 p-3 sm:grid-cols-[16rem_8rem_1fr]">
                <span className="flex flex-col">
                  <span className="text-sm font-medium">{m.name}</span>
                  <code className="font-mono text-xs text-muted-foreground">{m.classes.split(" ")[0]}</code>
                </span>
                <Measured classes={m.classes} axis="h" />
                <span className="text-xs text-muted-foreground">{m.use}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </Section>
      <Section title="Rules">
        <ul className="list-disc pl-5 text-sm text-muted-foreground">
          <li>Size with spacing utilities (h-8, gap-2), never fixed pixels. Fixed-width things such as the sidebar use rem.</li>
          <li>Do not set the root font size; density must not scale text.</li>
          <li>Panels use p-4 (p-3 for dense lists); sections inside a page are gap-6 apart; controls in a row are gap-2.</li>
        </ul>
      </Section>
    </>
  )
}

// ------------------------------------------------------------------ borders & shadows
function Radius({ className }: { className: string }) {
  const [value, setValue] = React.useState("")
  return (
    <div ref={(el) => { if (el) setValue(getComputedStyle(el).borderRadius) }} className={cn("flex size-16 items-center justify-center border bg-muted font-mono text-xs text-muted-foreground tabular-nums", className)}>
      {value}
    </div>
  )
}

function BordersShadows() {
  const radii = ["rounded-sm", "rounded-md", "rounded-lg", "rounded-xl"]
  const shadows = [
    { name: "none", cls: "", use: "Panels, cards, tables, fields and buttons: flat with a hairline border." },
    { name: "ring", cls: "border-0 ring-1 ring-foreground/10", use: "Dialogs: a hairline ring, with the page dimmed behind them instead of a shadow." },
    { name: "shadow-md", cls: "border-0 shadow-md ring-1 ring-foreground/10", use: "Menus, popovers, select lists." },
    { name: "shadow-lg", cls: "border-0 shadow-lg ring-1 ring-foreground/10", use: "Sheets and submenus. Only the tooltip of a chart is higher (shadow-xl)." },
  ]
  return (
    <>
      <Section title="Radius" description="Everything derives from --radius (0.5rem). Controls use rounded-lg; panels rounded-lg to rounded-xl. Avoid larger.">
        <Panel className="flex flex-wrap gap-4 p-4">
          {radii.map((r) => (
            <div key={r} className="flex flex-col items-center gap-2">
              <Radius className={r} />
              <code className="font-mono text-xs">{r}</code>
            </div>
          ))}
        </Panel>
      </Section>
      <Section title="Borders" description="One width (1px) and one colour (--border). Field outlines use --input; checkboxes, radio buttons and the track of a switch that is off use --muted-foreground at 80%, because the line is all there is to see. Focus uses a 3px --ring/50 ring.">
        <Panel className="flex flex-wrap gap-4 p-4">
          <div className="flex h-16 w-40 items-center justify-center rounded-lg border text-xs">border</div>
          <div className="flex h-16 w-40 items-center justify-center rounded-lg border border-input text-xs">border-input</div>
          <div className="flex h-16 w-40 items-center justify-center rounded-lg border border-ring ring-3 ring-ring/50 text-xs">focus ring</div>
        </Panel>
      </Section>
      <Section title="Elevation" description="Flat by default. Only layers that float above the page stand out from it.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {shadows.map((s) => (
            <div key={s.name} className="flex flex-col gap-2 rounded-lg bg-background p-4">
              <div className={cn("flex h-16 items-center justify-center rounded-lg border bg-card text-xs", s.cls)}>{s.name}</div>
              <span className="text-xs text-muted-foreground">{s.use}</span>
            </div>
          ))}
        </div>
      </Section>
    </>
  )
}

// ------------------------------------------------------------------ iconography
function Iconography() {
  const sizes = [
    { cls: "size-3", use: "Extra small buttons and chips (set automatically)." },
    { cls: "size-3.5", use: "Small buttons and toolbars." },
    { cls: "size-4", use: "Default: buttons, menus, table actions, navigation." },
    { cls: "size-5", use: "Spacious navigation, and empty states (inside a muted size-10 tile)." },
  ]
  return (
    <>
      <Section title="Library and sizes" description="lucide-react only, stroke style, currentColor. Icons in buttons size themselves; do not set a size there.">
        <Panel className="overflow-hidden">
          <ul className="divide-y">
            {sizes.map((s) => (
              <li key={s.cls} className="grid items-center gap-3 p-3 sm:grid-cols-[8rem_10rem_1fr]">
                <code className="font-mono text-xs">{s.cls}</code>
                <span className="flex items-center gap-3">
                  <SettingsIcon className={s.cls} />
                  <SearchIcon className={s.cls} />
                  <Trash2Icon className={s.cls} />
                </span>
                <span className="text-xs text-muted-foreground">{s.use}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </Section>
      <Section title="Alignment and labels">
        <div className="grid gap-4 md:grid-cols-2">
          <Panel className="flex flex-col gap-3 p-4">
            <span className="text-sm font-medium">With text</span>
            <div className="flex gap-2">
              <Button><SettingsIcon data-icon="inline-start" /> Settings</Button>
              <Button variant="outline">Next <CheckIcon data-icon="inline-end" /></Button>
            </div>
            <span className="text-xs text-muted-foreground">Icon beside text: inline-start or inline-end, gap handled by the button.</span>
          </Panel>
          <Panel className="flex flex-col gap-3 p-4">
            <span className="text-sm font-medium">Icon only</span>
            <div className="flex gap-2">
              <Button size="icon" variant="outline" aria-label="Settings" title="Settings"><SettingsIcon /></Button>
              <Button size="icon" variant="ghost" aria-label="Delete" title="Delete"><Trash2Icon /></Button>
            </div>
            <span className="text-xs text-muted-foreground">Always an aria-label and a tooltip. Decorative icons next to text are aria-hidden.</span>
          </Panel>
        </div>
      </Section>
    </>
  )
}

// ------------------------------------------------------------------ interaction states
function InteractionStates() {
  const [pressed, setPressed] = React.useState(true)
  const [on, setOn] = React.useState(true)
  return (
    <>
      <Section title="Controls" description="Live samples: hover, press and Tab to them to see hover, active and focus. Selected is the accent tint with an accent outline, unlike hover. Focus is a 3px ring; never remove an outline without replacing it.">
        <Panel className="grid gap-px overflow-hidden bg-border sm:grid-cols-2 xl:grid-cols-3 [&>div]:bg-card [&>div]:p-4">
          <State name="Default and hover"><Button variant="outline">Button</Button></State>
          <State name="Focus"><Button variant="outline" className="border-ring ring-3 ring-ring/50">Focused</Button></State>
          <State name="Selected"><Toggle variant="outline" pressed={pressed} onPressedChange={setPressed}>Pinned</Toggle></State>
          <State name="On"><Switch checked={on} onCheckedChange={setOn} aria-label="Notifications" /></State>
          <State name="Disabled"><Button variant="outline" disabled>Disabled</Button></State>
          <State name="Loading"><Button variant="outline" aria-busy="true" disabled><LoaderCircleIcon className="animate-spin motion-reduce:animate-none" /> Saving</Button></State>
          <State name="Invalid"><Input aria-invalid defaultValue="not-an-email" aria-label="Email" /></State>
          <State name="Read only"><Input readOnly defaultValue="Fixed value" aria-label="Read only" /></State>
          <State name="Success"><span className="inline-flex items-center gap-1.5 text-sm text-success"><CheckIcon className="size-4" /> Saved</span></State>
        </Panel>
      </Section>
      <Section title="Content states" description="Use the shared components, never hand-rolled ones.">
        <div className="grid gap-4 md:grid-cols-2">
          <Panel><EmptyState title="Nothing here yet" description="Created items will appear in this list." icon={<InboxIcon />} /></Panel>
          <Panel className="p-4"><ErrorPanel title="Could not load" message="The server did not respond. Check the connection and try again." onRetry={() => {}} /></Panel>
        </div>
        <Panel className="flex flex-col gap-2 p-4" aria-busy="true">
          <span className="text-xs text-muted-foreground">Loading: skeletons shaped like the content, with aria-busy. Never a spinner alone.</span>
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-muted motion-reduce:animate-none" />
        </Panel>
      </Section>
      <Section title="Motion">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <AlertCircleIcon className="size-4 shrink-0" /> Transitions are 100 to 200ms and functional only. Anything that spins or pulses must stop under prefers-reduced-motion (motion-reduce:).
        </p>
      </Section>
    </>
  )
}

const State = ({ name, children }: { name: string; children: React.ReactNode }) => (
  <div className="flex flex-col items-start gap-3">
    <span className="text-xs text-muted-foreground">{name}</span>
    {children}
  </div>
)

const PAGES: Record<string, () => React.ReactElement> = {
  colors: Colors,
  typography: Typography,
  "spacing-density": SpacingDensity,
  "borders-shadows": BordersShadows,
  iconography: Iconography,
  "interaction-states": InteractionStates,
}

export function FoundationsPage({ id }: { id: string }) {
  const Content = PAGES[id]
  return (
    <Page title={categoryLabel(id)} description={categoryDescription(id)}>
      {Content ? <Content /> : <p className="text-sm text-muted-foreground">Unknown foundation.</p>}
    </Page>
  )
}
