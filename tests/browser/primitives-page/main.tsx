/* eslint-disable react-refresh/only-export-components -- a test page, not hot reloaded */
/** A page with the primitive states that no catalog preview has, for tests/browser/primitives.test.ts. */
import { Toolbar } from "@base-ui/react/toolbar"
import { useState } from "react"
import { createRoot } from "react-dom/client"

import "@/index.css"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupInput } from "@/components/ui/input-group"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { CommandPalette } from "@/registry/components/command-palette/command-palette"
import { TagInput } from "@/registry/components/tag-input/tag-input"

const VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"] as const
const commands = Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, label: `Command number ${i}`, group: i < 15 ? "First" : "Second", onSelect: () => {} }))

function Buttons() {
  const [clicks, setClicks] = useState(0)
  const count = () => setClicks((n) => n + 1)
  return (
    <TooltipProvider delay={0}>
      {VARIANTS.map((v) => (
        <div key={v} className="flex gap-2 p-1">
          <Button variant={v} data-testid={`${v}-on`}>Enabled</Button>
          <Button variant={v} data-testid={`${v}-native`} disabled>Native</Button>
          <Button variant={v} data-testid={`${v}-focusable`} disabled focusableWhenDisabled onClick={count}>Focusable</Button>
        </div>
      ))}
      <div className="flex gap-2 p-1">
        <Tooltip>
          <TooltipTrigger render={<Button variant="outline" disabled focusableWhenDisabled data-testid="tip" />}>Save</TooltipTrigger>
          <TooltipContent>Nothing to save</TooltipContent>
        </Tooltip>
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button disabled focusableWhenDisabled data-testid="menu" />}>Menu</DropdownMenuTrigger>
          <DropdownMenuContent><DropdownMenuItem>One</DropdownMenuItem></DropdownMenuContent>
        </DropdownMenu>
        <Button render={<a href="#nowhere" />} nativeButton={false} disabled data-testid="link-disabled">Link</Button>
        <Toolbar.Root>
          <Toolbar.Button disabled render={<Button data-testid="toolbar" />}>In a toolbar</Toolbar.Button>
        </Toolbar.Root>
        <Button variant="ghost" className="hover:bg-primary" data-testid="own-hover">Own hover</Button>
      </div>
      <output data-testid="clicks">{clicks}</output>
    </TooltipProvider>
  )
}

function Checkboxes() {
  const [all, setAll] = useState<boolean | "mixed">("mixed")
  return (
    <div className="flex flex-col gap-3 p-4">
      <Checkbox data-testid="unchecked" aria-label="Unchecked" />
      <Checkbox data-testid="checked" aria-label="Checked" defaultChecked />
      <Checkbox data-testid="mixed" aria-label="Select all" indeterminate={all === "mixed"} checked={all === true} onCheckedChange={setAll} />
      <Checkbox data-testid="mixed-invalid" aria-label="Invalid" indeterminate aria-invalid />
      <Checkbox data-testid="checked-invalid" aria-label="Invalid checked" defaultChecked aria-invalid />
      <Checkbox data-testid="mixed-disabled" aria-label="Disabled" indeterminate disabled />
      <FieldLabel htmlFor="card">
        <Field orientation="horizontal">
          <Checkbox id="card" data-testid="mixed-card" indeterminate />
          In a field label
        </Field>
      </FieldLabel>
    </div>
  )
}

/** The controls whose state is shown by a line or a fill, on each surface they are used on. */
function Surface({ name, className }: { name: string; className: string }) {
  const id = (part: string) => `${name}-${part}`
  return (
    <section className={`flex flex-wrap items-center gap-6 p-4 ${className}`}>
      <Checkbox data-testid={id("checkbox")} aria-label="Off" />
      <Checkbox data-testid={id("checkbox-on")} aria-label="On" defaultChecked />
      <Checkbox data-testid={id("checkbox-mixed")} aria-label="Mixed" indeterminate />
      <RadioGroup defaultValue="b" aria-label="Choice" className="w-auto">
        <RadioGroupItem value="a" data-testid={id("radio")} aria-label="Off" />
        <RadioGroupItem value="b" data-testid={id("radio-on")} aria-label="On" />
      </RadioGroup>
      <Switch data-testid={id("switch")} aria-label="Off" />
      <Switch data-testid={id("switch-on")} aria-label="On" defaultChecked />
      <Switch data-testid={id("switch-sm")} size="sm" aria-label="Small off" />
      {(["default", "outline"] as const).map((variant) => (
        <span key={variant} className="flex gap-2">
          <Toggle variant={variant} data-testid={id(`toggle-${variant}`)}>Off</Toggle>
          <Toggle variant={variant} data-testid={id(`toggle-${variant}-on`)} defaultPressed>On</Toggle>
        </span>
      ))}
      {([2, 0] as const).map((spacing) => (
        <ToggleGroup key={spacing} spacing={spacing} variant="outline" defaultValue={["b"]} aria-label={`Spacing ${spacing}`}>
          <ToggleGroupItem value="a" data-testid={id(`group-${spacing}`)}>Off</ToggleGroupItem>
          <ToggleGroupItem value="b" data-testid={id(`group-${spacing}-on`)}>On</ToggleGroupItem>
          <ToggleGroupItem value="c">Other</ToggleGroupItem>
        </ToggleGroup>
      ))}
      {/* How a toolbar and a list of rows show a button that is on. */}
      <Button variant="ghost" data-testid={id("button")} aria-pressed={false}>Off</Button>
      <Button variant="secondary" data-testid={id("button-on")} aria-pressed>On</Button>
      {VARIANTS.map((v) => <Button key={v} variant={v} data-testid={id(`text-${v}`)}>Action</Button>)}
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a" data-testid={id("tab-on")}>Active</TabsTrigger>
          <TabsTrigger value="b" data-testid={id("tab")}>Other</TabsTrigger>
        </TabsList>
      </Tabs>
      <Input data-testid={id("field-input")} aria-label="Input" className="w-32" />
      <Textarea data-testid={id("field-textarea")} aria-label="Textarea" className="w-32" />
      <Select><SelectTrigger data-testid={id("field-select")} aria-label="Select"><SelectValue placeholder="Pick" /></SelectTrigger></Select>
      <InputGroup data-testid={id("field-group")} className="w-32"><InputGroupInput aria-label="Group" /></InputGroup>
      <div ref={(el) => el?.querySelector("input")?.parentElement?.setAttribute("data-testid", id("field-tags"))}><TagInput value={["one"]} onValueChange={() => {}} ariaLabel="Tags" /></div>
    </section>
  )
}

function App() {
  const [open, setOpen] = useState(false)
  return (
    <main className="bg-background text-foreground">
      <button type="button" onClick={() => setOpen(true)}>Open palette</button>
      <CommandPalette open={open} onOpenChange={setOpen} commands={commands} />
      <Buttons />
      <Checkboxes />
      <Input data-testid="input" aria-label="Input" />
      <Textarea data-testid="textarea" aria-label="Textarea" />
      <Surface name="canvas" className="bg-background" />
      <Surface name="card" className="bg-card" />
      <Surface name="muted" className="bg-muted" />
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
