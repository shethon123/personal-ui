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
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { CommandPalette } from "@/registry/components/command-palette/command-palette"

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

function App() {
  const [open, setOpen] = useState(false)
  return (
    <main className="bg-background text-foreground">
      <button type="button" onClick={() => setOpen(true)}>Open palette</button>
      <CommandPalette open={open} onOpenChange={setOpen} commands={commands} />
      <Buttons />
      <Checkboxes />
    </main>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
