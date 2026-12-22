import { useState } from "react"
import { ArrowLeftIcon, BarChart3Icon, CheckIcon, InboxIcon, LifeBuoyIcon, PlusIcon, SettingsIcon, UsersIcon } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { MetricStrip } from "@/registry/components/metric-strip/metric-strip"
import { PageHeader } from "@/registry/components/page-header/page-header"
import { SegmentedControl } from "@/registry/components/segmented-control/segmented-control"
import { SettingsSection } from "@/registry/components/settings-section/settings-section"
import { StatusIndicator } from "@/registry/components/status-indicator/status-indicator"
import { AppFrame, type AppFrameNavItem, type AppFrameProps } from "@/registry/layouts/app-frame-01/app-frame"

type Ticket = { id: string; subject: string; customer: string; assignee: string | null; status: "Open" | "Waiting" | "Solved"; updated: string; urgent?: boolean; thread: { from: string; at: string; text: string }[] }

const ME = "Priya Shah"
const TICKETS: Ticket[] = [
  { id: "4821", subject: "Card declined when renewing annual plan", customer: "Fernleigh Bakery", assignee: null, status: "Open", updated: "8 min ago", urgent: true, thread: [{ from: "Marta Ruiz", at: "09:12", text: "Our card was declined twice this morning, but the bank says nothing is blocked. The plan ends on Friday." }] },
  { id: "4819", subject: "Export is missing the VAT column", customer: "Northgate Cycles", assignee: ME, status: "Open", updated: "24 min ago", thread: [{ from: "Tom Alder", at: "08:40", text: "The CSV export used to include VAT per line. Since Monday the column is gone and our bookkeeper needs it." }, { from: ME, at: "08:58", text: "Thanks Tom, I can see it too. I have passed it to the export team and will update you today." }] },
  { id: "4816", subject: "Two staff members share one login", customer: "Harbour Dental", assignee: "Leo Brandt", status: "Waiting", updated: "1 h ago", thread: [{ from: "Dr. Imani Cole", at: "Yesterday", text: "We would like to split one login into two without losing the appointment history." }] },
  { id: "4807", subject: "How do I move bookings to a new location?", customer: "Studio Aldine", assignee: ME, status: "Waiting", updated: "3 h ago", thread: [{ from: "Noor Haddad", at: "Yesterday", text: "We move on the 14th and have 40 bookings on the old address." }] },
  { id: "4798", subject: "Invoice shows the old company name", customer: "Kestrel Logistics", assignee: null, status: "Open", updated: "Yesterday", thread: [{ from: "Owen Price", at: "Yesterday", text: "We changed our name in November. Can invoice 2214 be reissued?" }] },
  { id: "4783", subject: "Reset link never arrives", customer: "Wren & Co", assignee: "Leo Brandt", status: "Solved", updated: "2 days ago", thread: [{ from: "Ada Wren", at: "2 days ago", text: "Found it, it was in quarantine. Thank you!" }] },
]
const CUSTOMERS = [
  ["Fernleigh Bakery", "Team", "1 open"],
  ["Northgate Cycles", "Business", "1 open"],
  ["Harbour Dental", "Business", "1 waiting"],
  ["Studio Aldine", "Team", "1 waiting"],
  ["Kestrel Logistics", "Enterprise", "1 open"],
  ["Wren & Co", "Team", "None"],
]
const TONE = { Open: "info", Waiting: "warning", Solved: "success" } as const

const NAV: AppFrameNavItem[] = [
  { id: "inbox", label: "Inbox", icon: <InboxIcon />, sections: [{ id: "all", label: "All tickets" }, { id: "unassigned", label: "Unassigned" }, { id: "mine", label: "Assigned to me" }, { id: "solved", label: "Solved" }] },
  { id: "customers", label: "Customers", icon: <UsersIcon /> },
  { id: "reports", label: "Reports", icon: <BarChart3Icon /> },
]
const NAV_END: AppFrameNavItem[] = [{ id: "settings", label: "Settings", icon: <SettingsIcon />, sections: [{ id: "notifications", label: "Notifications" }, { id: "hours", label: "Working hours" }] }]
const FIRST_SECTION: Record<string, string> = { inbox: "all", settings: "notifications" }
const BRAND = { name: "Relay Desk", icon: <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"><LifeBuoyIcon className="size-3.5" /></span> }

function Inbox({ tickets, section, onOpen }: { tickets: Ticket[]; section: string; onOpen: (id: string) => void }) {
  const title = NAV[0].sections?.find((s) => s.id === section)?.label ?? "Inbox"
  const shown = tickets.filter((t) => (section === "unassigned" ? !t.assignee : section === "mine" ? t.assignee === ME : section === "solved" ? t.status === "Solved" : true))
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={title} level={2} meta={`${shown.length} tickets`} />
      {shown.length === 0 ? (
        <EmptyState title="Nothing here" description="Tickets that match this view will appear here." icon={<InboxIcon />} />
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Ticket</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden @2xl/page:table-cell">Assignee</TableHead>
                <TableHead className="hidden pr-4 text-right @xl/page:table-cell">Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="max-w-0 min-w-44 pl-4">
                    <button type="button" onClick={() => onOpen(t.id)} className="block w-full truncate rounded-sm text-left font-medium outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">
                      {t.subject}
                    </button>
                    <span className="flex items-center gap-2 truncate text-xs text-muted-foreground">
                      #{t.id} · {t.customer} {t.urgent && <Badge variant="destructive">Urgent</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="w-28">
                    <StatusIndicator tone={TONE[t.status]} label={t.status} size="sm" />
                  </TableCell>
                  <TableCell className="hidden w-36 @2xl/page:table-cell">{t.assignee ?? <span className="text-muted-foreground">Unassigned</span>}</TableCell>
                  <TableCell className="hidden w-32 pr-4 text-right text-muted-foreground @xl/page:table-cell">{t.updated}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

function TicketPage({ ticket, onBack, onReply, onToggle }: { ticket: Ticket; onBack: () => void; onReply: (text: string) => void; onToggle: () => void }) {
  const [reply, setReply] = useState("")
  const solved = ticket.status === "Solved"
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Button variant="ghost" size="sm" className="-ml-2 w-fit" onClick={onBack}>
        <ArrowLeftIcon /> Inbox
      </Button>
      <PageHeader
        title={ticket.subject}
        level={2}
        description={`#${ticket.id} from ${ticket.customer}, ${ticket.assignee ? `assigned to ${ticket.assignee}` : "unassigned"}`}
        actions={
          <Button size="sm" variant="outline" onClick={onToggle}>
            <CheckIcon /> {solved ? "Reopen" : "Mark solved"}
          </Button>
        }
      />
      <StatusIndicator tone={TONE[ticket.status]} label={ticket.status} />
      <ol className="flex flex-col gap-3">
        {ticket.thread.map((m, i) => (
          <li key={i} className="rounded-lg border bg-card p-4 text-sm">
            <p className="mb-1 flex justify-between gap-2">
              <span className="font-medium">{m.from}</span>
              <span className="text-xs text-muted-foreground">{m.at}</span>
            </p>
            <p className="leading-relaxed">{m.text}</p>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-2">
        <Textarea aria-label="Reply" placeholder="Write a reply" value={reply} onChange={(e) => setReply(e.target.value)} className="bg-card" />
        <Button className="self-end" disabled={!reply.trim()} onClick={() => { onReply(reply.trim()); setReply("") }}>
          Send reply
        </Button>
      </div>
    </div>
  )
}

function Reports() {
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="This week" level={2} description="15 to 21 December" />
      <MetricStrip items={[{ id: "new", label: "New tickets", value: "148" }, { id: "solved", label: "Solved", value: "131" }, { id: "first", label: "First reply", value: "42 min" }, { id: "csat", label: "Satisfaction", value: "94%" }]} />
      <Card>
        <CardHeader>
          <CardTitle>Tickets by topic</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {([["Billing", 52], ["Exports", 37], ["Accounts", 31], ["Bookings", 28]] as const).map(([topic, n]) => (
            <div key={topic} className="flex flex-col gap-1.5 text-sm">
              <span className="flex justify-between"><span>{topic}</span><span className="text-muted-foreground tabular-nums">{n}</span></span>
              <Progress value={(n / 148) * 100} aria-label={`${topic}: ${n} of 148 tickets`} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function Settings({ section }: { section: string }) {
  if (section === "hours")
    return (
      <SettingsSection title="Reply targets" description="Targets pause outside these hours.">
        <div className="grid grid-cols-2 gap-3">
          <Field><FieldLabel htmlFor="from">From</FieldLabel><Input id="from" type="time" className="bg-card" defaultValue="09:00" /></Field>
          <Field><FieldLabel htmlFor="to">To</FieldLabel><Input id="to" type="time" className="bg-card" defaultValue="17:30" /></Field>
        </div>
      </SettingsSection>
    )
  return (
    <SettingsSection title="Alerts" description="Choose what interrupts you.">
      {[["Urgent tickets", true], ["Replies to my tickets", true], ["Daily summary", false]].map(([label, on]) => (
        <label key={String(label)} className="flex items-center justify-between gap-3 text-sm">
          {label} <Switch defaultChecked={Boolean(on)} />
        </label>
      ))}
    </SettingsSection>
  )
}

type Draft = { subject: string; customer: string; details: string; priority: string }
const EMPTY: Draft = { subject: "", customer: "", details: "", priority: "normal" }

function TicketForm({ draft, onChange, showErrors }: { draft: Draft; onChange: (d: Draft) => void; showErrors: boolean }) {
  const missing = (v: string) => showErrors && !v.trim()
  return (
    <FieldGroup>
      <PageHeader title="What does the customer need?" level={2} description="The team sees this first, so a clear subject helps." />
      <Field data-invalid={missing(draft.subject) || undefined}>
        <FieldLabel htmlFor="subject">Subject</FieldLabel>
        <Input id="subject" className="bg-card" value={draft.subject} aria-invalid={missing(draft.subject) || undefined} onChange={(e) => onChange({ ...draft, subject: e.target.value })} />
        {missing(draft.subject) && <FieldError>Enter a subject.</FieldError>}
      </Field>
      <Field data-invalid={missing(draft.customer) || undefined}>
        <FieldLabel htmlFor="customer">Customer</FieldLabel>
        <Input id="customer" className="bg-card" value={draft.customer} aria-invalid={missing(draft.customer) || undefined} onChange={(e) => onChange({ ...draft, customer: e.target.value })} />
        {missing(draft.customer) && <FieldError>Enter the customer's name.</FieldError>}
      </Field>
      <Field>
        <FieldLabel>Priority</FieldLabel>
        <div>
          <SegmentedControl ariaLabel="Priority" className="bg-card" value={draft.priority} onValueChange={(priority) => onChange({ ...draft, priority })} options={[{ value: "low", label: "Low" }, { value: "normal", label: "Normal" }, { value: "urgent", label: "Urgent" }]} />
        </div>
      </Field>
      <Field>
        <FieldLabel htmlFor="details">Details</FieldLabel>
        <Textarea id="details" className="min-h-32 bg-card" value={draft.details} onChange={(e) => onChange({ ...draft, details: e.target.value })} />
        <FieldDescription>What happened, and what the customer has already tried.</FieldDescription>
      </Field>
    </FieldGroup>
  )
}

export type SupportDeskProps = Pick<AppFrameProps, "navigation" | "contentWidth" | "sectionPanel">

/** A support desk shown in `AppFrame`. "New ticket" switches to the focused arrangement and back. */
export function SupportDesk({ navigation = "sidebar", contentWidth, sectionPanel }: SupportDeskProps) {
  const [tickets, setTickets] = useState(TICKETS)
  const [place, setPlace] = useState({ id: "inbox", section: "all" })
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState(EMPTY)
  const [showErrors, setShowErrors] = useState(false)
  const ticket = tickets.find((t) => t.id === openId)
  const update = (id: string, change: (t: Ticket) => Ticket) => setTickets((all) => all.map((t) => (t.id === id ? change(t) : t)))
  const title = [...NAV, ...NAV_END].find((n) => n.id === place.id)?.label ?? ""

  const navigate = (id: string, section?: string) => {
    setPlace({ id, section: section ?? FIRST_SECTION[id] ?? "" })
    setOpenId(null)
  }
  const finish = () => {
    setCreating(false)
    setShowErrors(false)
    setDraft(EMPTY)
  }
  const submit = () => {
    if (!draft.subject.trim() || !draft.customer.trim()) return setShowErrors(true)
    const id = String(4822 + tickets.length - TICKETS.length)
    setTickets([{ id, subject: draft.subject, customer: draft.customer, assignee: ME, status: "Open", updated: "Just now", urgent: draft.priority === "urgent", thread: [{ from: ME, at: "Now", text: draft.details || "No details given." }] }, ...tickets])
    toast.success(`Ticket #${id} created`)
    finish()
    navigate("inbox", "all")
  }

  if (creating || navigation === "none")
    return (
      <AppFrame
        brand={BRAND}
        nav={[]}
        activeId=""
        onNavigate={navigate}
        navigation="none"
        title="New ticket"
        contentWidth={navigation === "none" ? contentWidth : undefined}
        footer={
          <>
            <Button variant="outline" onClick={finish}>{creating ? "Cancel" : "Clear"}</Button>
            <Button onClick={submit}>Create ticket</Button>
          </>
        }
      >
        <TicketForm draft={draft} onChange={setDraft} showErrors={showErrors} />
      </AppFrame>
    )

  return (
    <AppFrame
      brand={BRAND}
      nav={NAV}
      navEnd={NAV_END}
      activeId={place.id}
      activeSectionId={place.section}
      onNavigate={navigate}
      navigation={navigation}
      sectionPanel={sectionPanel}
      contentWidth={contentWidth}
      title={title}
      actions={
        <Button size="sm" onClick={() => setCreating(true)}>
          <PlusIcon /> New ticket
        </Button>
      }
    >
      {place.id === "inbox" && !ticket && <Inbox tickets={tickets} section={place.section} onOpen={setOpenId} />}
      {place.id === "inbox" && ticket && (
        <TicketPage
          key={ticket.id}
          ticket={ticket}
          onBack={() => setOpenId(null)}
          onReply={(text) => update(ticket.id, (t) => ({ ...t, status: "Waiting", updated: "Just now", thread: [...t.thread, { from: ME, at: "Now", text }] }))}
          onToggle={() => update(ticket.id, (t) => ({ ...t, status: t.status === "Solved" ? "Open" : "Solved" }))}
        />
      )}
      {place.id === "customers" && (
        <div className="flex flex-col gap-4">
          <PageHeader title="Customers" level={2} meta={`${CUSTOMERS.length} accounts`} />
          <div className="overflow-hidden rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow><TableHead className="pl-4">Name</TableHead><TableHead>Plan</TableHead><TableHead>Tickets</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {CUSTOMERS.map(([name, plan, open]) => (
                  <TableRow key={name}><TableCell className="pl-4 font-medium">{name}</TableCell><TableCell>{plan}</TableCell><TableCell className="text-muted-foreground">{open}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
      {place.id === "reports" && <Reports />}
      {place.id === "settings" && (
        <div className="max-w-3xl">
          <PageHeader title={NAV_END[0].sections?.find((s) => s.id === place.section)?.label ?? "Settings"} level={2} />
          <Settings section={place.section} />
        </div>
      )}
    </AppFrame>
  )
}
