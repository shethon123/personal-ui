import { BoldIcon, ChevronDownIcon, InfoIcon, PlusIcon, SearchIcon, Settings2Icon, TrashIcon } from "lucide-react"
import { toast } from "sonner"
import { Area, AreaChart, CartesianGrid, XAxis } from "recharts"

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback, AvatarGroup, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart"
import { Checkbox } from "@/components/ui/checkbox"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Toggle } from "@/components/ui/toggle"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { CommandDemo } from "./demos"
import { story, type Control } from "./types"

const OPEN = ["open"]
const open = (state: string) => state === "open"
const disabled = (state: string, p: { disabled?: boolean }) => state === "disabled" || Boolean(p.disabled)
const invalid = (state: string) => state === "invalid" || undefined

const BUTTON_VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"]
const boolean = (name: string): Control => ({ name, kind: "boolean" })
const text = (name: string): Control => ({ name, kind: "text" })
const select = (name: string, options: string[]): Control => ({ name, kind: "select", options })

const FRUITS = ["Apple", "Banana", "Cherry"]
const chartConfig = { visits: { label: "Visits", color: "var(--chart-1)" } } satisfies ChartConfig
const chartData = Array.from({ length: 8 }, (_, i) => ({ day: `D${i + 1}`, visits: 20 + ((i * 29) % 40) }))

export const primitives = [
  story("alert-dialog", {
    fillStates: OPEN,
    controls: [text("title"), text("description")],
    base: { title: "Delete this item?", description: "This cannot be undone." },
    render: (p, { state }) => (
      <AlertDialog defaultOpen={open(state)} key={state}>
        <AlertDialogTrigger render={<Button variant="destructive" />}>Delete</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{p.title}</AlertDialogTitle>
            <AlertDialogDescription>{p.description}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    ),
  }),
  story("avatar", {
    controls: [select("size", ["sm", "default", "lg"]), boolean("group")],
    base: { size: "default" },
    states: { empty: {} },
    render: (p, { state }) =>
      p.group ? (
        <AvatarGroup>
          {["AL", "BK", "CM"].map((n) => (
            <Avatar key={n} size={p.size}>
              <AvatarFallback>{n}</AvatarFallback>
            </Avatar>
          ))}
        </AvatarGroup>
      ) : (
        <Avatar size={p.size}>
          {state !== "empty" && <AvatarImage src="/__none__.png" alt="" />}
          <AvatarFallback>AL</AvatarFallback>
        </Avatar>
      ),
  }),
  story("badge", {
    controls: [select("variant", ["default", "secondary", "destructive", "outline", "ghost", "link"]), text("label")],
    base: { variant: "default", label: "Badge" },
    render: (p) => <Badge variant={p.variant}>{p.label}</Badge>,
  }),
  story("breadcrumb", {
    controls: [text("current")],
    base: { current: "Settings" },
    render: (p) => (
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink href="#">Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink href="#">Projects</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{p.current}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    ),
  }),
  story("button", {
    controls: [select("variant", BUTTON_VARIANTS), select("size", ["xs", "sm", "default", "lg", "icon"]), text("label"), boolean("disabled")],
    base: { variant: "default", size: "default", label: "Button" },
    render: (p, { state }) => (
      <Button variant={p.variant} size={p.size} disabled={disabled(state, p) || state === "loading"}>
        {p.size === "icon" ? <PlusIcon /> : state === "loading" ? "Saving…" : p.label}
      </Button>
    ),
  }),
  story("card", {
    controls: [text("title"), text("description"), boolean("footer")],
    base: { title: "Card title", description: "A short description.", footer: true },
    render: (p) => (
      <Card>
        <CardHeader>
          <CardTitle>{p.title}</CardTitle>
          <CardDescription>{p.description}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm">Content goes here.</CardContent>
        {p.footer && (
          <CardFooter>
            <Button size="sm">Action</Button>
          </CardFooter>
        )}
      </Card>
    ),
  }),
  story("chart", {
    states: { loading: {}, empty: {} },
    render: (_p, { state }) =>
      state === "loading" ? (
        <Skeleton className="h-40 w-full" aria-busy />
      ) : (
        <ChartContainer config={chartConfig} className="h-40 w-full">
          <AreaChart data={state === "empty" ? [] : chartData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="day" tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Area dataKey="visits" type="natural" fill="var(--color-visits)" fillOpacity={0.2} stroke="var(--color-visits)" />
          </AreaChart>
        </ChartContainer>
      ),
  }),
  story("checkbox", {
    controls: [boolean("checked"), boolean("disabled"), text("label")],
    base: { label: "Accept the terms", checked: false },
    render: (p, { state }) => (
      <div className="flex items-center gap-2">
        <Checkbox id="cb" key={`${state}${p.checked}`} defaultChecked={Boolean(p.checked) || state === "selected"} disabled={disabled(state, p)} aria-invalid={invalid(state)} />
        <Label htmlFor="cb">{p.label}</Label>
      </div>
    ),
  }),
  story("collapsible", {
    base: { title: "Advanced options" },
    controls: [text("title")],
    render: (p, { state }) => (
      <Collapsible defaultOpen={open(state)} key={state} className="flex flex-col gap-2">
        <CollapsibleTrigger render={<Button variant="outline" size="sm" className="w-fit" />}>
          {p.title} <ChevronDownIcon />
        </CollapsibleTrigger>
        <CollapsibleContent className="rounded-lg border p-3 text-sm">Hidden until opened.</CollapsibleContent>
      </Collapsible>
    ),
  }),
  story("command", {
    controls: [text("placeholder")],
    base: { placeholder: "Type a command…" },
    states: { empty: {}, "no-results": {} },
    render: (p, { state }) => (
      <CommandDemo key={state} placeholder={p.placeholder} initial={state === "no-results" ? "zzz" : ""} empty={state === "empty"} />
    ),
  }),
  story("context-menu", {
    fillStates: OPEN,
    render: () => (
      <ContextMenu>
        <ContextMenuTrigger className="flex h-24 items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">Right-click here</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem>Rename</ContextMenuItem>
          <ContextMenuItem variant="destructive">Delete</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
    ),
  }),
  story("dialog", {
    fillStates: OPEN,
    controls: [text("title"), text("description")],
    base: { title: "Edit profile", description: "Make changes and save when you are done." },
    render: (p, { state }) => (
      <Dialog defaultOpen={open(state)} key={state}>
        <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{p.title}</DialogTitle>
            <DialogDescription>{p.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    ),
  }),
  story("drawer", {
    fillStates: OPEN,
    controls: [text("title")],
    base: { title: "Details" },
    render: (p, { state }) => (
      <Drawer defaultOpen={open(state)} key={state}>
        <DrawerTrigger render={<Button variant="outline" />}>Open drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{p.title}</DrawerTitle>
            <DrawerDescription>Secondary task in a panel from the edge.</DrawerDescription>
          </DrawerHeader>
        </DrawerContent>
      </Drawer>
    ),
  }),
  story("dropdown-menu", {
    fillStates: OPEN,
    render: (_p, { state }) => (
      <DropdownMenu defaultOpen={open(state)} key={state}>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          Actions <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Rename</DropdownMenuItem>
          <DropdownMenuItem>Duplicate</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive">
            <TrashIcon /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),
  story("field", {
    controls: [text("label"), text("description"), text("error")],
    base: { label: "Email", description: "We only use it for receipts.", error: "Enter a valid email address." },
    render: (p, { state }) => (
      <Field data-invalid={state === "invalid" || undefined} data-disabled={state === "disabled" || undefined}>
        <FieldLabel htmlFor="f-email">{p.label}</FieldLabel>
        <Input id="f-email" type="email" placeholder="you@example.com" disabled={state === "disabled"} aria-invalid={invalid(state)} />
        <FieldDescription>{p.description}</FieldDescription>
        {state === "invalid" && <FieldError>{p.error}</FieldError>}
      </Field>
    ),
  }),
  story("input-group", {
    controls: [text("placeholder"), boolean("disabled")],
    base: { placeholder: "Search…" },
    render: (p, { state }) => (
      <InputGroup>
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput placeholder={p.placeholder} disabled={disabled(state, p)} aria-invalid={invalid(state)} />
      </InputGroup>
    ),
  }),
  story("input", {
    controls: [text("placeholder"), select("type", ["text", "email", "password", "number"]), boolean("disabled")],
    base: { placeholder: "Type here", type: "text" },
    render: (p, { state }) => <Input type={p.type} placeholder={p.placeholder} disabled={disabled(state, p)} aria-invalid={invalid(state)} />,
  }),
  story("label", {
    controls: [text("text")],
    base: { text: "Your name" },
    render: (p) => (
      <div className="flex flex-col gap-2">
        <Label htmlFor="lbl">{p.text}</Label>
        <Input id="lbl" />
      </div>
    ),
  }),
  story("popover", {
    fillStates: OPEN,
    controls: [text("title")],
    base: { title: "Dimensions" },
    render: (p, { state }) => (
      <Popover defaultOpen={open(state)} key={state}>
        <PopoverTrigger render={<Button variant="outline" />}>
          <Settings2Icon /> Options
        </PopoverTrigger>
        <PopoverContent>
          <PopoverHeader>
            <PopoverTitle>{p.title}</PopoverTitle>
            <PopoverDescription>Set the dimensions for the layer.</PopoverDescription>
          </PopoverHeader>
        </PopoverContent>
      </Popover>
    ),
  }),
  story("progress", {
    controls: [{ name: "value", kind: "number", min: 0, max: 100, step: 5 }],
    base: { value: 60 },
    render: (p, { state }) => (
      <Progress value={state === "loading" ? null : p.value}>
        <div className="flex w-full justify-between">
          <ProgressLabel>Uploading</ProgressLabel>
          <ProgressValue />
        </div>
      </Progress>
    ),
  }),
  story("radio-group", {
    controls: [boolean("disabled")],
    render: (p, { state }) => (
      <RadioGroup key={state} defaultValue={state === "selected" ? "b" : "a"} disabled={disabled(state, p)} aria-invalid={invalid(state)}>
        {["a", "b", "c"].map((v) => (
          <div key={v} className="flex items-center gap-2">
            <RadioGroupItem id={`r-${v}`} value={v} />
            <Label htmlFor={`r-${v}`}>Option {v.toUpperCase()}</Label>
          </div>
        ))}
      </RadioGroup>
    ),
  }),
  story("resizable", {
    controls: [select("direction", ["horizontal", "vertical"])],
    base: { direction: "horizontal" },
    render: (p) => (
      <ResizablePanelGroup orientation={p.direction} className="h-40 rounded-lg border" key={p.direction}>
        <ResizablePanel defaultSize={40}>
          <div className="flex h-full items-center justify-center text-sm">One</div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={60}>
          <div className="flex h-full items-center justify-center text-sm">Two</div>
        </ResizablePanel>
      </ResizablePanelGroup>
    ),
  }),
  story("scroll-area", {
    render: () => (
      <ScrollArea className="h-32 rounded-lg border">
        <ul className="flex flex-col gap-2 p-3 text-sm">
          {Array.from({ length: 20 }, (_, i) => (
            <li key={i}>Row {i + 1}</li>
          ))}
        </ul>
      </ScrollArea>
    ),
  }),
  story("select", {
    fillStates: OPEN,
    controls: [boolean("disabled"), text("placeholder")],
    base: { placeholder: "Pick a fruit" },
    render: (p, { state }) => (
      <Select key={state} defaultOpen={open(state)} disabled={disabled(state, p)}>
        <SelectTrigger className="w-48" aria-invalid={invalid(state)}>
          <SelectValue placeholder={p.placeholder} />
        </SelectTrigger>
        <SelectContent>
          {FRUITS.map((f) => (
            <SelectItem key={f} value={f.toLowerCase()}>
              {f}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    ),
  }),
  story("separator", {
    controls: [select("orientation", ["horizontal", "vertical"])],
    base: { orientation: "horizontal" },
    render: (p) => (
      <div className={p.orientation === "vertical" ? "flex h-8 items-center gap-3 text-sm" : "flex flex-col gap-3 text-sm"}>
        <span>Above</span>
        <Separator orientation={p.orientation} />
        <span>Below</span>
      </div>
    ),
  }),
  story("sheet", {
    fillStates: OPEN,
    controls: [select("side", ["right", "left", "top", "bottom"]), text("title")],
    base: { side: "right", title: "Inspector" },
    render: (p, { state }) => (
      <Sheet defaultOpen={open(state)} key={`${state}${p.side}`}>
        <SheetTrigger render={<Button variant="outline" />}>Open sheet</SheetTrigger>
        <SheetContent side={p.side}>
          <SheetHeader>
            <SheetTitle>{p.title}</SheetTitle>
            <SheetDescription>Details for the selected item.</SheetDescription>
          </SheetHeader>
        </SheetContent>
      </Sheet>
    ),
  }),
  story("sidebar", {
    frame: "fill",
    controls: [select("collapsible", ["offcanvas", "icon", "none"]), select("variant", ["sidebar", "floating", "inset"])],
    base: { collapsible: "none", variant: "sidebar" },
    render: (p, { state }) => (
      <SidebarProvider className="min-h-0 h-full">
        <Sidebar collapsible={p.collapsible} variant={p.variant} className="absolute h-full">
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Workspace</SidebarGroupLabel>
              <SidebarMenu>
                {["Overview", "Reports", "Settings"].map((n, i) => (
                  <SidebarMenuItem key={n}>
                    <SidebarMenuButton isActive={state === "selected" ? i === 1 : i === 0}>{n}</SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>
        </Sidebar>
      </SidebarProvider>
    ),
  }),
  story("skeleton", {
    render: () => (
      <div className="flex items-center gap-3" aria-busy>
        <Skeleton className="size-10 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    ),
  }),
  story("slider", {
    controls: [{ name: "max", kind: "number", min: 10, max: 200, step: 10 }, boolean("disabled")],
    base: { max: 100 },
    render: (p, { state }) => <Slider key={p.max} defaultValue={[40]} max={p.max} disabled={disabled(state, p)} aria-label="Value" />,
  }),
  story("sonner", {
    render: () => <Button variant="outline" onClick={() => toast("Saved", { description: "Your changes were stored." })}>Show toast</Button>,
  }),
  story("switch", {
    controls: [boolean("disabled"), text("label")],
    base: { label: "Airplane mode" },
    render: (p, { state }) => (
      <div className="flex items-center gap-2">
        <Switch id="sw" key={state} defaultChecked={state === "selected"} disabled={disabled(state, p)} />
        <Label htmlFor="sw">{p.label}</Label>
      </div>
    ),
  }),
  story("table", {
    render: (_p, { state }) => (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {state === "empty" ? (
            <TableRow>
              <TableCell colSpan={2} className="text-center text-muted-foreground">
                No rows
              </TableCell>
            </TableRow>
          ) : (
            ["Alpha", "Beta", "Gamma"].map((n) => (
              <TableRow key={n}>
                <TableCell>{n}</TableCell>
                <TableCell>Active</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    ),
  }),
  story("tabs", {
    controls: [select("variant", ["default", "line"])],
    base: { variant: "default" },
    render: (p, { state }) => (
      <Tabs defaultValue={state === "selected" ? "two" : "one"} key={state}>
        <TabsList variant={p.variant}>
          <TabsTrigger value="one">Overview</TabsTrigger>
          <TabsTrigger value="two">Details</TabsTrigger>
          <TabsTrigger value="three" disabled={state === "disabled"}>
            Archive
          </TabsTrigger>
        </TabsList>
        <TabsContent value="one" className="text-sm">First panel</TabsContent>
        <TabsContent value="two" className="text-sm">Second panel</TabsContent>
      </Tabs>
    ),
  }),
  story("textarea", {
    controls: [text("placeholder"), boolean("disabled")],
    base: { placeholder: "Write a note…" },
    render: (p, { state }) => <Textarea placeholder={p.placeholder} disabled={disabled(state, p)} aria-invalid={invalid(state)} />,
  }),
  story("toggle-group", {
    controls: [select("variant", ["default", "outline"]), select("size", ["sm", "default", "lg"]), boolean("disabled")],
    base: { variant: "outline", size: "default" },
    render: (p, { state }) => (
      <ToggleGroup variant={p.variant} size={p.size} disabled={disabled(state, p)} defaultValue={state === "selected" ? ["list"] : []} key={state}>
        <ToggleGroupItem value="list">List</ToggleGroupItem>
        <ToggleGroupItem value="grid">Grid</ToggleGroupItem>
        <ToggleGroupItem value="board">Board</ToggleGroupItem>
      </ToggleGroup>
    ),
  }),
  story("toggle", {
    controls: [select("variant", ["default", "outline"]), select("size", ["sm", "default", "lg"]), boolean("disabled")],
    base: { variant: "outline", size: "default" },
    render: (p, { state }) => (
      <Toggle variant={p.variant} size={p.size} disabled={disabled(state, p)} defaultPressed={state === "selected"} key={state} aria-label="Bold">
        <BoldIcon />
      </Toggle>
    ),
  }),
  story("tooltip", {
    fillStates: OPEN,
    controls: [text("label")],
    base: { label: "Add to library" },
    render: (p, { state }) => (
      <Tooltip defaultOpen={open(state)} key={state}>
        <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Info" />}>
          <InfoIcon />
        </TooltipTrigger>
        <TooltipContent>{p.label}</TooltipContent>
      </Tooltip>
    ),
  }),
]

