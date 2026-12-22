import { useState, type ReactNode } from "react"
import { BuildingIcon, CalculatorIcon, CalendarIcon, CameraIcon, CopyIcon, FileTextIcon, FolderIcon, ImageIcon, MailIcon, MoonIcon, MusicIcon, PinIcon, PlusIcon, ReceiptIcon, SendIcon, SettingsIcon, SquareArrowOutUpRightIcon, TerminalIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { KeyValueList } from "@/registry/components/key-value-list/key-value-list"
import { StatusIndicator } from "@/registry/components/status-indicator/status-indicator"
import { CommandStage, type CommandStageProps, type StageItem, type StagePanel } from "@/registry/layouts/command-stage-01/command-stage"

const CUSTOMERS = [
  { name: "Fernleigh Bakery", contact: "Marta Ruiz", email: "marta@fernleigh.example", plan: "Team", since: "March 2023", spend: "$1,240" },
  { name: "Northgate Cycles", contact: "Tom Alder", email: "tom@northgate.example", plan: "Business", since: "August 2021", spend: "$4,860" },
  { name: "Harbour Dental", contact: "Imani Cole", email: "imani@harbour.example", plan: "Business", since: "January 2024", spend: "$3,120" },
  { name: "Kestrel Logistics", contact: "Owen Price", email: "owen@kestrel.example", plan: "Enterprise", since: "May 2020", spend: "$18,400" },
]
const INVOICES = [
  { id: "INV-2231", customer: "Northgate Cycles", amount: "$405.00", due: "28 December", status: "Due" },
  { id: "INV-2227", customer: "Fernleigh Bakery", amount: "$103.00", due: "12 December", status: "Overdue" },
  { id: "INV-2214", customer: "Kestrel Logistics", amount: "$1,533.00", due: "30 November", status: "Paid" },
]
const TONE: Record<string, "success" | "warning" | "error"> = { Paid: "success", Due: "warning", Overdue: "error" }

const FOLDERS = ["Contracts/2026/Northgate Cycles/Signed originals and countersigned copies", "Finance/Quarterly reports", "Brand/Photography/Autumn campaign/Selected and retouched", "Product/Research/Interviews"]
const FILES = [
  ["Master services agreement with Northgate Cycles, amended December 2026 (final, countersigned).pdf", "2.4 MB"], ["Renewal terms.docx", "88 KB"], ["Price schedule.xlsx", "41 KB"], ["Data processing addendum.pdf", "310 KB"],
  ["Q3 revenue by region.xlsx", "126 KB"], ["Q3 board summary.pdf", "1.1 MB"], ["Q4 forecast.xlsx", "98 KB"], ["Cash flow notes.md", "6 KB"],
  ["bakery-window-morning-light-3840x2160-retouched-v12-export-for-web-and-print.tiff", "148 MB"], ["Workshop portrait.jpg", "8.2 MB"], ["Storefront.jpg", "7.6 MB"], ["Usage rights.pdf", "204 KB"],
  ["Interview, Marta.md", "14 KB"], ["Interview, Tom.md", "17 KB"], ["Interview guide.docx", "52 KB"], ["Findings.md", "23 KB"],
].map(([name, size], i) => ({ id: `file-${i}`, name, size, folder: FOLDERS[Math.floor(i / 4)], modified: `${20 - i} December 2026` }))

const APPS: [name: string, about: string, icon: ReactNode][] = [
  ["Calculator", "Quick sums and unit conversion", <CalculatorIcon />], ["Calendar", "Next: team planning at 14:00", <CalendarIcon />], ["Camera", "Photos and scans", <CameraIcon />], ["Files", "Documents on this computer", <FolderIcon />],
  ["Mail", "3 unread", <MailIcon />], ["Music", "Paused", <MusicIcon />], ["Notes", "Last edited 10 minutes ago", <FileTextIcon />], ["Settings", "Display, sound, network", <SettingsIcon />], ["Terminal", "Command line", <TerminalIcon />],
]

export type LauncherProps = {
  /** Which app this pretends to be. */
  view: "lookup" | "apps" | "resources" | "actions"
  presentation: CommandStageProps["presentation"]
  previewPlacement: CommandStageProps["previewPlacement"]
  contentWidth: CommandStageProps["contentWidth"]
  activateOn: CommandStageProps["activateOn"]
  autoFocus?: boolean
  search: boolean
  grouped: boolean
  footer: boolean
  resizable: boolean
  // Numbers arrive as text from the inspector.
  split: string
  panelWidth: string
  panelHeight: string
  position: StagePanel["position"]
  align: StagePanel["align"]
}

const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast(`Copied ${text}`), () => toast.error("Could not copy to the clipboard"))

function Preview({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 p-4">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {children}
    </div>
  )
}

/** Search-driven apps of different kinds, all shown in the same `CommandStage`. */
export function Launcher({ view, split, panelWidth, panelHeight, position, align, ...stage }: LauncherProps) {
  const size = Number(split)
  const shared = {
    ...stage,
    previewSize: { right: size, bottom: size },
    panel: { width: Number(panelWidth), maxHeight: Number(panelHeight), position, align },
    onDismiss: () => toast("Escape: an app would hide the launcher here", { id: "dismiss" }),
  }
  if (view === "resources") return <Resources {...shared} />
  if (view === "apps") return <Apps {...shared} />
  if (view === "actions") return <Actions {...shared} />
  return <Lookup {...shared} />
}

type Shared = Omit<CommandStageProps, "items" | "label">

function Apps(props: Shared) {
  return (
    <CommandStage
      {...props}
      label="Search apps"
      placeholder="Open an app"
      items={APPS.map(([name, about, icon]): StageItem => ({
        id: name,
        label: name,
        description: about,
        icon,
        group: ["Calendar", "Mail", "Notes"].includes(name) ? "Recent" : "All apps",
        actions: [
          { id: "open", label: "Open", icon: <SquareArrowOutUpRightIcon />, onSelect: () => toast(`Opened ${name}`) },
          { id: "pin", label: "Keep at the top", icon: <PinIcon />, shortcut: "alt+p", onSelect: () => toast(`${name} stays at the top`) },
        ],
      }))}
      renderPreview={(item) => <Preview title={item.label} subtitle={item.description} />}
      context="9 apps"
    />
  )
}

function Actions(props: Shared) {
  const row = (label: string, icon: ReactNode, group: string, meta?: string): StageItem => ({ id: label, label, icon, group, meta, actions: [{ id: "run", label: "Run", onSelect: () => toast(label) }] })
  return (
    <CommandStage
      {...props}
      label="Document actions"
      items={[
        row("Duplicate", <CopyIcon />, "Document"), row("Share a link", <SendIcon />, "Document"), { ...row("Export as PDF", <FileTextIcon />, "Document", "Last: Friday"), actions: [{ id: "run", label: "Export all pages", onSelect: () => toast("Export as PDF") }, { id: "pages", label: "Choose pages", shortcut: "mod+enter", onSelect: () => toast("Choose pages to export") }] },
        row("Pin to the sidebar", <PinIcon />, "View"), row("Dim the background", <MoonIcon />, "View", "Off"),
      ]}
      renderPreview={(item) => <Preview title={item.label} subtitle={item.group} />}
      context="Quarterly report"
    />
  )
}

/** Finds files itself, as an app asking a server would: the stage only shows the answer (`filter={false}`). */
function Resources(props: Shared) {
  const [query, setQuery] = useState("")
  const [removed, setRemoved] = useState<string[]>([])
  const words = query.toLowerCase().split(/\s+/)
  const found = FILES.filter((f) => !removed.includes(f.id) && words.every((w) => `${f.folder}/${f.name}`.toLowerCase().includes(w)))
  return (
    <CommandStage
      {...props}
      label="Search files"
      placeholder="Search by name or folder"
      filter={false}
      onQueryChange={setQuery}
      items={found.map((f): StageItem => ({
        id: f.id,
        label: f.name,
        description: f.folder,
        group: f.folder.split("/")[0],
        meta: f.size,
        icon: f.name.endsWith("jpg") || f.name.endsWith("tiff") ? <ImageIcon /> : <FileTextIcon />,
        actions: [
          { id: "open", label: "Open", icon: <SquareArrowOutUpRightIcon />, onSelect: () => toast(`Opened ${f.name}`) },
          { id: "folder", label: "Show in folder", icon: <FolderIcon />, shortcut: "mod+enter", onSelect: () => toast(`Showing ${f.folder}`) },
          { id: "copy", label: "Copy path", icon: <CopyIcon />, shortcut: "alt+c", onSelect: () => void copy(`${f.folder}/${f.name}`) },
          { id: "remove", label: "Move to trash", icon: <Trash2Icon />, shortcut: "alt+delete", destructive: true, onSelect: () => { setRemoved((r) => [...r, f.id]); toast(`${f.name} moved to trash`, { action: { label: "Undo", onClick: () => setRemoved((r) => r.filter((id) => id !== f.id)) } }) } },
        ],
      }))}
      context={`${found.length} files in Shared documents`}
      empty={<EmptyState title="No files" description="Try part of a file name or a folder." />}
      renderPreview={(item) => {
        const f = FILES.find((x) => x.id === item.id)!
        return (
          <Preview title={f.name} subtitle={f.folder.split("/").at(-1)}>
            <KeyValueList items={[{ label: "Path", value: `${f.folder}/${f.name}`, mono: true }, { label: "Size", value: f.size }, { label: "Modified", value: f.modified }, { label: "Shared with", value: "Marta Ruiz, Tom Alder, Imani Cole, Owen Price" }, { label: "Checksum", value: "9f2c4be17a60d83e5b1c7742aa90ef3316d85c0b4e7f21993ad6085bc4f1e27d", mono: true }]} />
            <Button size="sm" variant="outline" className="self-start" onClick={() => void copy(f.name)}>Copy name</Button>
          </Preview>
        )
      }}
    />
  )
}

function Lookup(props: Shared) {
  const [paid, setPaid] = useState<string[]>([])
  const statusOf = (i: (typeof INVOICES)[number]) => (paid.includes(i.id) ? "Paid" : i.status)

  const items: StageItem[] = [
    ...CUSTOMERS.map((c): StageItem => ({
      id: c.name,
      label: c.name,
      description: `${c.contact} · ${c.plan}`,
      group: "Customers",
      icon: <BuildingIcon />,
      keywords: [c.email],
      actions: [
        { id: "open", label: "Open customer", icon: <SquareArrowOutUpRightIcon />, onSelect: () => toast(`Opened ${c.name}`) },
        { id: "email", label: "Write an email", icon: <MailIcon />, shortcut: "mod+enter", onSelect: () => toast(`New email to ${c.contact}`) },
        { id: "copy", label: "Copy email address", icon: <CopyIcon />, shortcut: "alt+c", onSelect: () => void copy(c.email) },
      ],
    })),
    ...INVOICES.map((i): StageItem => {
      const status = statusOf(i)
      return {
        id: i.id,
        label: i.id,
        description: `${i.customer} · ${status}`,
        group: "Invoices",
        icon: <ReceiptIcon />,
        meta: i.amount,
        actions: [
          { id: "open", label: "Open invoice", icon: <SquareArrowOutUpRightIcon />, onSelect: () => toast(`Opened ${i.id}`) },
          status === "Paid"
            ? { id: "receipt", label: "Send receipt", icon: <SendIcon />, shortcut: "mod+enter", onSelect: () => toast.success(`Receipt for ${i.id} sent`) }
            : { id: "paid", label: "Mark as paid", icon: <ReceiptIcon />, shortcut: "mod+enter", onSelect: () => { setPaid((p) => [...p, i.id]); toast.success(`${i.id} marked as paid`) } },
          { id: "copy", label: "Copy invoice number", icon: <CopyIcon />, shortcut: "alt+c", onSelect: () => void copy(i.id) },
        ],
      }
    }),
    { id: "new-invoice", label: "New invoice", description: "Start a blank invoice", group: "Actions", icon: <PlusIcon />, meta: "Action", actions: [{ id: "run", label: "Create", icon: <PlusIcon />, onSelect: () => toast("New invoice started") }] },
    { id: "statement", label: "Monthly statement", description: "December so far", group: "Actions", icon: <FileTextIcon />, meta: "Action", actions: [{ id: "run", label: "Prepare", icon: <FileTextIcon />, onSelect: () => toast("Statement is being prepared") }] },
    { id: "quiet", label: "Quiet hours", description: "Pause notifications until 08:00", group: "Actions", icon: <MoonIcon />, meta: "Action", keywords: ["mute", "do not disturb"], actions: [{ id: "run", label: "Turn on", icon: <MoonIcon />, onSelect: () => toast("Notifications paused until 08:00") }] },
  ]

  return (
    <CommandStage
      {...props}
      label="Search Ledgerly"
      placeholder="Find a customer, an invoice or an action"
      items={items}
      context={<StatusIndicator size="sm" tone="success" label="Synced 2 min ago" />}
      empty={<EmptyState title="No matches" description="Try a customer name, an invoice number or a verb such as “new”." />}
      renderPreview={(item) => {
        const customer = CUSTOMERS.find((c) => c.name === item.id)
        const invoice = INVOICES.find((i) => i.id === item.id)
        return (
          <Preview title={item.label} subtitle={customer?.contact ?? invoice?.customer ?? item.description}>
            {customer && (
              <KeyValueList items={[{ label: "Email", value: customer.email }, { label: "Plan", value: customer.plan }, { label: "Customer since", value: customer.since }, { label: "Paid this year", value: customer.spend }, { label: "Invoices", value: INVOICES.filter((i) => i.customer === customer.name).map((i) => i.id).join(", ") }]} />
            )}
            {invoice && (
              <>
                <StatusIndicator tone={TONE[statusOf(invoice)]} label={statusOf(invoice)} />
                <KeyValueList items={[{ label: "Amount", value: invoice.amount }, { label: "Due", value: invoice.due }, { label: "Customer", value: invoice.customer }]} />
              </>
            )}
          </Preview>
        )
      }}
    />
  )
}
