import { useState } from "react"
import { AlignCenterIcon, AlignLeftIcon, ArchiveIcon, CopyIcon, FileCodeIcon, FileTextIcon, FolderIcon, ImageIcon, InboxIcon, MailIcon, PlayIcon, Redo2Icon, SaveIcon, Trash2Icon, Undo2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import type { ToolbarGroup } from "@/registry/components/app-toolbar/app-toolbar"
import type { LogEntry } from "@/registry/components/desktop-adapter/desktop-adapter-types"
import { EmptyState } from "@/registry/components/empty-state/empty-state"
import { KeyValueList } from "@/registry/components/key-value-list/key-value-list"
import { LogPanel } from "@/registry/components/log-panel/log-panel"
import { SegmentedControl } from "@/registry/components/segmented-control/segmented-control"
import { StatusBar } from "@/registry/components/status-bar/status-bar"
import { TreeView, type TreeNode } from "@/registry/components/tree-view/tree-view"
import { WorkspaceFrame, type WorkspaceFrameProps, type WorkspacePanel } from "@/registry/layouts/workspace-frame-01/workspace-frame"

type ProjectFile = { id: string; name: string; folder: string; kind: "Page" | "Style" | "Image" | "Text"; size: string; modified: string; text?: string }

const FILES: ProjectFile[] = [
  { id: "home", name: "home.html", folder: "pages", kind: "Page", size: "2.1 KB", modified: "Today, 10:42", text: '<section class="hero">\n  <h1>Row the harbour at sunrise</h1>\n  <p>Small groups, warm drinks, no experience needed.</p>\n  <a href="/book">Book a morning</a>\n</section>\n\n<section class="tours">\n  <h2>This season</h2>\n  <ul>\n    <li>Lighthouse loop, 2 hours</li>\n    <li>Seal bay, half day</li>\n  </ul>\n</section>\n' },
  { id: "book", name: "book.html", folder: "pages", kind: "Page", size: "1.4 KB", modified: "Yesterday, 16:05", text: '<h1>Book a morning</h1>\n<form action="/api/bookings" method="post">\n  <label>Date <input type="date" name="date" required></label>\n  <label>People <input type="number" name="people" min="1" max="8"></label>\n  <button>Request</button>\n</form>\n' },
  { id: "site", name: "site.css", folder: "styles", kind: "Style", size: "860 B", modified: "Yesterday, 15:20", text: ".hero {\n  padding: 6rem 2rem;\n  text-align: center;\n}\n\n.tours ul {\n  display: grid;\n  gap: 1rem;\n}\n" },
  { id: "harbour", name: "harbour.jpg", folder: "images", kind: "Image", size: "1.8 MB", modified: "12 December" },
  { id: "seals", name: "seals.jpg", folder: "images", kind: "Image", size: "2.3 MB", modified: "12 December" },
  { id: "readme", name: "notes.md", folder: "", kind: "Text", size: "320 B", modified: "8 December", text: "# Harbour Rowing\n\n- Winter timetable goes live on 5 January\n- Ask Ines for new seal photos\n" },
]
const FOLDERS = ["pages", "styles", "images"]
const ICON = { Page: FileCodeIcon, Style: FileCodeIcon, Image: ImageIcon, Text: FileTextIcon }
const fileIcon = (f: ProjectFile) => {
  const Icon = ICON[f.kind]
  return <Icon />
}

const fileTree: TreeNode[] = [
  ...FOLDERS.map((folder) => ({ id: `folder:${folder}`, label: folder, icon: <FolderIcon />, children: FILES.filter((f) => f.folder === folder).map((f) => ({ id: f.id, label: f.name, icon: fileIcon(f) })) })),
  ...FILES.filter((f) => !f.folder).map((f) => ({ id: f.id, label: f.name, icon: fileIcon(f) })),
]
const folderTree: TreeNode[] = [{ id: "all", label: "harbour-rowing", icon: <FolderIcon />, meta: String(FILES.length), children: FOLDERS.map((f) => ({ id: f, label: f, icon: <FolderIcon />, meta: String(FILES.filter((x) => x.folder === f).length) })) }]

const log = (n: number, level: LogEntry["level"], message: string): LogEntry => ({ id: String(n), time: new Date(2026, 11, 22, 10, 42, n).toISOString(), level, source: "main", message })
const FIRST_LOG = [log(1, "info", "Preview server ready"), log(2, "info", "Built 2 pages and 1 style sheet"), log(3, "warn", "images/seals.jpg is larger than 2 MB")]

type Arrangement = Pick<WorkspaceFrameProps, "toolbarPlacement" | "bottomSpan">
export type ProjectWorkspaceProps = Arrangement & { view?: "editor" | "explorer" | "inspector" | "reader"; left?: boolean; right?: boolean; bottom?: boolean }

type Shared = { frame: Arrangement; show: { left: boolean; right: boolean; bottom: boolean }; output: LogEntry[]; addLog: (level: LogEntry["level"], message: string) => void; clearLog: () => void }
const when = (on: boolean, panel: WorkspacePanel) => (on ? panel : undefined)
const outputPanel = (s: Shared): WorkspacePanel => ({ label: "Log", header: false, defaultSize: 170, content: <LogPanel entries={s.output} onClear={s.clearLog} /> })

function Editor(shared: Shared) {
  const { frame, show, addLog } = shared
  const [openId, setOpenId] = useState("home")
  const [saved, setSaved] = useState<Record<string, string>>(() => Object.fromEntries(FILES.filter((f) => f.text).map((f) => [f.id, f.text ?? ""])))
  const [edits, setEdits] = useState<Record<string, string>>({})
  const file = FILES.find((f) => f.id === openId) ?? FILES[0]
  const text = edits[file.id] ?? saved[file.id]
  const dirty = edits[file.id] !== undefined && edits[file.id] !== saved[file.id]
  const outline = (text ?? "").split("\n").flatMap((line, i) => {
    const heading = line.match(/<h[12]>(.*?)<\/h[12]>/)?.[1] ?? line.match(/^#+ (.*)/)?.[1] ?? line.match(/^(\.[^{]+)\{/)?.[1]
    return heading ? [{ line: i + 1, label: heading.trim() }] : []
  })
  const toolbar: ToolbarGroup[] = [
    { id: "file", actions: [
      { id: "save", label: "Save", icon: <SaveIcon />, showLabel: true, disabled: !dirty, onSelect: () => { setSaved((s) => ({ ...s, [file.id]: text })); addLog("info", `Saved ${file.name}`) } },
      { id: "revert", label: "Discard changes", icon: <Undo2Icon />, disabled: !dirty, onSelect: () => setEdits((e) => ({ ...e, [file.id]: saved[file.id] })) },
    ] },
    { id: "run", actions: [{ id: "build", label: "Build", icon: <PlayIcon />, showLabel: true, onSelect: () => addLog("info", "Built 2 pages and 1 style sheet") }] },
  ]
  return (
    <WorkspaceFrame
      id="lab-editor"
      {...frame}
      toolbar={toolbar}
      left={when(show.left, { label: "Files", content: <TreeView className="p-2" ariaLabel="Project files" nodes={fileTree} defaultExpandedIds={["folder:pages", "folder:styles"]} selectedId={file.id} onSelect={(id) => FILES.some((f) => f.id === id) && setOpenId(id)} /> })}
      right={when(show.right, {
        label: "Outline",
        defaultSize: 220,
        content: outline.length ? <ul className="flex flex-col gap-0.5 p-3 text-sm">{outline.map((o) => <li key={o.line} className="flex items-baseline justify-between gap-2 py-1"><span className="truncate">{o.label}</span><span className="text-xs text-muted-foreground tabular-nums">{o.line}</span></li>)}</ul> : <p className="p-3 text-sm text-muted-foreground">No headings in this file.</p>,
      })}
      bottom={when(show.bottom, outputPanel(shared))}
      statusBar={<StatusBar start={[{ id: "path", label: [file.folder, file.name].filter(Boolean).join("/") }, { id: "state", label: dirty ? "Unsaved changes" : "Saved", tone: dirty ? "warning" : "default" }]} end={[{ id: "lines", label: text === undefined ? file.size : `${text.split("\n").length} lines` }]} />}
    >
      {text === undefined ? (
        <EmptyState className="h-full" title={file.name} description="Images can't be edited as text." icon={<ImageIcon />} />
      ) : (
        <Textarea aria-label={`Contents of ${file.name}`} spellCheck={false} value={text} onChange={(e) => setEdits((all) => ({ ...all, [file.id]: e.target.value }))} className="field-sizing-fixed h-full resize-none rounded-none border-0 bg-transparent p-4 font-mono text-xs leading-relaxed shadow-none focus-visible:ring-1 focus-visible:ring-inset md:text-xs dark:bg-transparent" />
      )}
    </WorkspaceFrame>
  )
}

function Explorer(shared: Shared) {
  const { frame, show, addLog } = shared
  const [folder, setFolder] = useState("all")
  const [files, setFiles] = useState(FILES)
  const [selected, setSelected] = useState<string | null>("harbour")
  const shown = files.filter((f) => folder === "all" || f.folder === folder)
  const file = shown.find((f) => f.id === selected)
  const toolbar: ToolbarGroup[] = [{ id: "file", actions: [
    { id: "copy", label: "Duplicate", icon: <CopyIcon />, showLabel: true, disabled: !file, onSelect: () => { if (file) { const id = `${file.id}-${files.length}`; setFiles([...files, { ...file, id, name: `copy of ${file.name}`, modified: "Just now" }]); setSelected(id); addLog("info", `Duplicated ${file.name}`) } } },
  ] }]
  return (
    <WorkspaceFrame
      id="lab-explorer"
      {...frame}
      toolbar={toolbar}
      left={when(show.left, { label: "Folders", defaultSize: 210, content: <TreeView className="p-2" ariaLabel="Folders" nodes={folderTree} defaultExpandedIds={["all"]} selectedId={folder} onSelect={setFolder} /> })}
      right={when(show.right, {
        label: "Details",
        content: file ? (
          <div className="flex flex-col gap-3 p-3">
            <div className="flex aspect-video items-center justify-center rounded-lg border bg-muted text-muted-foreground [&_svg]:size-8">{fileIcon(file)}</div>
            <h3 className="text-base font-semibold break-words">{file.name}</h3>
            <KeyValueList items={[{ label: "Kind", value: file.kind }, { label: "Size", value: file.size }, { label: "Modified", value: file.modified }, { label: "Folder", value: `/${file.folder}`, mono: true }]} />
          </div>
        ) : (
          <p className="p-4 text-center text-sm text-muted-foreground">Select a file to see its details.</p>
        ),
      })}
      bottom={when(show.bottom, outputPanel(shared))}
      statusBar={<StatusBar start={[{ id: "n", label: `${shown.length} files` }, ...(file ? [{ id: "sel", label: `${file.name} selected` }] : [])]} end={[{ id: "free", label: "118 GB free" }]} />}
    >
      <div className="h-full overflow-auto">
        <Table>
          <TableHeader>
            <TableRow><TableHead className="pl-4">Name</TableHead><TableHead>Kind</TableHead><TableHead className="text-right">Size</TableHead><TableHead className="pr-4">Modified</TableHead></TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((f) => (
              <TableRow key={f.id} data-state={f.id === selected ? "selected" : undefined} onClick={() => setSelected(f.id)}>
                <TableCell className="pl-4">
                  <button type="button" aria-pressed={f.id === selected} className="flex items-center gap-2 rounded-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:text-muted-foreground">{fileIcon(f)} {f.name}</button>
                </TableCell>
                <TableCell>{f.kind}</TableCell>
                <TableCell className="text-right tabular-nums">{f.size}</TableCell>
                <TableCell className="pr-4 text-muted-foreground">{f.modified}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </WorkspaceFrame>
  )
}

type Block = { id: string; name: string; heading: string; text: string; align: "left" | "center"; tinted: boolean }
const BLOCKS: Block[] = [
  { id: "hero", name: "Hero", heading: "Row the harbour at sunrise", text: "Small groups, warm drinks, no experience needed.", align: "center", tinted: true },
  { id: "tours", name: "Tours", heading: "This season", text: "Lighthouse loop, 2 hours. Seal bay, half day.", align: "left", tinted: false },
  { id: "contact", name: "Contact", heading: "Find us at pier 4", text: "Open every day from 6:30 until the light goes.", align: "left", tinted: false },
]

function Designer(shared: Shared) {
  const { frame, show } = shared
  const [history, setHistory] = useState({ past: [] as Block[][], now: BLOCKS, future: [] as Block[][] })
  const [selected, setSelected] = useState("hero")
  const blocks = history.now
  const block = blocks.find((b) => b.id === selected)
  const commit = (next: Block[]) => setHistory((h) => ({ past: [...h.past, h.now], now: next, future: [] }))
  const change = (patch: Partial<Block>) => commit(blocks.map((b) => (b.id === selected ? { ...b, ...patch } : b)))
  const toolbar: ToolbarGroup[] = [
    { id: "history", actions: [
      { id: "undo", label: "Undo", icon: <Undo2Icon />, disabled: !history.past.length, onSelect: () => setHistory((h) => ({ past: h.past.slice(0, -1), now: h.past[h.past.length - 1], future: [h.now, ...h.future] })) },
      { id: "redo", label: "Redo", icon: <Redo2Icon />, disabled: !history.future.length, onSelect: () => setHistory((h) => ({ past: [...h.past, h.now], now: h.future[0], future: h.future.slice(1) })) },
    ] },
    { id: "align", actions: [
      { id: "left", label: "Align left", icon: <AlignLeftIcon />, pressed: block?.align === "left", disabled: !block, onSelect: () => change({ align: "left" }) },
      { id: "center", label: "Align center", icon: <AlignCenterIcon />, pressed: block?.align === "center", disabled: !block, onSelect: () => change({ align: "center" }) },
    ] },
    { id: "block", actions: [{ id: "delete", label: "Delete block", icon: <Trash2Icon />, disabled: !block, onSelect: () => commit(blocks.filter((b) => b.id !== selected)) }] },
  ]
  return (
    <WorkspaceFrame
      id="lab-inspector"
      {...frame}
      toolbar={toolbar}
      left={when(show.left, { label: "Blocks", defaultSize: 190, content: <TreeView className="p-2" ariaLabel="Page blocks" emptyMessage="The page is empty." nodes={blocks.map((b) => ({ id: b.id, label: b.name }))} selectedId={selected} onSelect={setSelected} /> })}
      right={when(show.right, {
        label: "Properties",
        content: block ? (
          <FieldGroup className="gap-4 p-3">
            <Field><FieldLabel htmlFor="heading">Heading</FieldLabel><Input id="heading" value={block.heading} onChange={(e) => change({ heading: e.target.value })} /></Field>
            <Field><FieldLabel htmlFor="text">Text</FieldLabel><Textarea id="text" value={block.text} onChange={(e) => change({ text: e.target.value })} /></Field>
            <Field><FieldLabel>Alignment</FieldLabel><SegmentedControl ariaLabel="Alignment" size="sm" fullWidth value={block.align} onValueChange={(align) => change({ align: align as Block["align"] })} options={[{ value: "left", label: "Left" }, { value: "center", label: "Center" }]} /></Field>
            <label className="flex items-center justify-between text-sm font-medium">Tinted background <Switch checked={block.tinted} onCheckedChange={(tinted) => change({ tinted })} /></label>
          </FieldGroup>
        ) : (
          <p className="p-4 text-center text-sm text-muted-foreground">Select a block to edit it.</p>
        ),
      })}
      bottom={when(show.bottom, outputPanel(shared))}
      statusBar={<StatusBar start={[{ id: "page", label: "home.html" }]} end={[{ id: "blocks", label: `${blocks.length} blocks` }]} />}
    >
      <div className="h-full overflow-auto bg-background p-4">
        <div className="mx-auto flex max-w-2xl flex-col overflow-hidden rounded-lg border bg-card">
          {blocks.length === 0 && <EmptyState title="Empty page" description="Undo to bring a block back." />}
          {blocks.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={b.id === selected}
              onClick={() => setSelected(b.id)}
              className={cn("flex flex-col gap-1 border-b px-6 py-8 text-left outline-none last:border-b-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset", b.align === "center" && "items-center text-center", b.tinted && "bg-accent", b.id === selected && "inset-ring-2 inset-ring-primary")}
            >
              <span className="text-lg font-semibold">{b.heading}</span>
              <span className="text-sm text-muted-foreground">{b.text}</span>
            </button>
          ))}
        </div>
      </div>
    </WorkspaceFrame>
  )
}

type Message = { id: string; from: string; role: string; email: string; subject: string; at: string; unread: boolean; files: string[]; thread: { from: string; at: string; text: string }[] }
const MESSAGES: Message[] = [
  { id: "timetable", from: "Ines Marsh", role: "Head coach", email: "ines@harbour-rowing.example", subject: "Winter timetable", at: "10:18", unread: true, files: ["timetable-january.pdf"], thread: [{ from: "Ines Marsh", at: "Today, 10:18", text: "The winter timetable is final. Mornings start at 7:30 from 5 January, and Sundays are for returning rowers only. Could the home page say so before the weekend?" }] },
  { id: "photos", from: "Theo Lind", role: "Photographer", email: "theo@lindphoto.example", subject: "New seal bay photos", at: "09:02", unread: true, files: ["seal-bay-01.jpg", "seal-bay-02.jpg"], thread: [{ from: "Theo Lind", at: "Today, 09:02", text: "Two favourites from Saturday are attached. The second one has room on the left for a heading." }] },
  { id: "form", from: "Rosa Quint", role: "Front desk", email: "rosa@harbour-rowing.example", subject: "Groups of nine", at: "Yesterday", unread: false, files: [], thread: [{ from: "Rosa Quint", at: "Yesterday, 14:20", text: "A school asked to book nine places, but the form stops at eight." }, { from: "You", at: "Yesterday, 15:47", text: "Eight is the limit per boat. I will add a line about splitting larger groups." }, { from: "Rosa Quint", at: "Yesterday, 16:05", text: "Perfect, that answers it." }] },
  { id: "parking", from: "Sam Okoro", role: "Harbour office", email: "sam@harbour-office.example", subject: "Parking during the works", at: "18 Dec", unread: false, files: ["parking-map.pdf"], thread: [{ from: "Sam Okoro", at: "18 December, 11:30", text: "The north car park closes for two weeks in January. Visitors can use the lot behind the fish market." }] },
]

/** Pick from a list, read in the middle, and see who and what it is about beside it. */
function Reader(shared: Shared) {
  const { frame, show, addLog } = shared
  const [messages, setMessages] = useState(MESSAGES)
  const [selected, setSelected] = useState<string | null>("form")
  const [reply, setReply] = useState("")
  const message = messages.find((m) => m.id === selected)
  const unread = messages.filter((m) => m.unread).length
  const update = (id: string, patch: (m: Message) => Partial<Message>) => setMessages((all) => all.map((m) => (m.id === id ? { ...m, ...patch(m) } : m)))
  const open = (id: string) => {
    setSelected(id)
    setReply("")
    update(id, () => ({ unread: false }))
  }
  const archive = () => {
    if (!message) return
    const at = messages.indexOf(message)
    const rest = messages.filter((m) => m !== message)
    setMessages(rest)
    setSelected(rest[Math.min(at, rest.length - 1)]?.id ?? null)
    setReply("")
    addLog("info", `Archived "${message.subject}"`)
  }
  const toolbar: ToolbarGroup[] = [
    { id: "message", actions: [
      { id: "archive", label: "Archive", icon: <ArchiveIcon />, showLabel: true, disabled: !message, onSelect: archive },
      { id: "unread", label: "Mark as unread", icon: <MailIcon />, disabled: !message || message.unread, onSelect: () => message && update(message.id, () => ({ unread: true })) },
    ] },
  ]
  return (
    <WorkspaceFrame
      id="lab-reader"
      {...frame}
      toolbar={toolbar}
      left={when(show.left, {
        label: "Messages",
        defaultSize: 280,
        content: messages.length ? (
          <ul className="flex flex-col gap-0.5 p-2">
            {messages.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  aria-current={m.id === selected ? "true" : undefined}
                  onClick={() => open(m.id)}
                  className={cn("flex w-full flex-col gap-0.5 rounded-md px-2.5 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring", m.id === selected ? "bg-accent text-accent-foreground" : "hover:bg-muted")}
                >
                  <span className="flex items-center gap-2">
                    {m.unread && <span role="img" aria-label="Unread" className="size-2 shrink-0 rounded-full bg-primary" />}
                    <span className={cn("min-w-0 flex-1 truncate", m.unread ? "font-semibold" : "font-medium")}>{m.from}</span>
                    <span className="text-xs text-muted-foreground">{m.at}</span>
                  </span>
                  <span className="truncate">{m.subject}</span>
                  <span className="truncate text-xs text-muted-foreground">{m.thread[m.thread.length - 1].text}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-center text-sm text-muted-foreground">No messages left.</p>
        ),
      })}
      right={when(show.right, {
        label: "Details",
        defaultSize: 210,
        minSize: 180,
        content: message ? (
          <div className="flex flex-col gap-3 p-3">
            <h3 className="text-base font-semibold">{message.from}</h3>
            <KeyValueList layout="stacked" items={[{ label: "Role", value: message.role }, { label: "Email", value: message.email }, { label: "Attachments", value: message.files.length ? message.files.join(", ") : "None" }]} />
          </div>
        ) : (
          <p className="p-4 text-center text-sm text-muted-foreground">Select a message to see who sent it.</p>
        ),
      })}
      bottom={when(show.bottom, outputPanel(shared))}
      statusBar={<StatusBar start={[{ id: "n", label: `${messages.length} messages` }, { id: "unread", label: `${unread} unread` }]} />}
    >
      {message ? (
        <div className="h-full overflow-auto">
          <article className="mx-auto flex max-w-2xl flex-col gap-5 p-6">
            <h2 className="text-lg font-semibold">{message.subject}</h2>
            <ol className="flex flex-col divide-y">
              {message.thread.map((t, i) => (
                <li key={i} className="flex flex-col gap-1 py-4 text-sm first:pt-0">
                  <span className="flex justify-between gap-2">
                    <span className="font-medium">{t.from}</span>
                    <span className="text-xs text-muted-foreground">{t.at}</span>
                  </span>
                  <p className="leading-relaxed">{t.text}</p>
                </li>
              ))}
            </ol>
            <div className="flex flex-col gap-2">
              <Textarea aria-label={`Reply to ${message.from}`} placeholder={`Reply to ${message.from}`} value={reply} onChange={(e) => setReply(e.target.value)} />
              <Button className="self-end" disabled={!reply.trim()} onClick={() => { update(message.id, (m) => ({ thread: [...m.thread, { from: "You", at: "Just now", text: reply.trim() }] })); setReply("") }}>
                Send
              </Button>
            </div>
          </article>
        </div>
      ) : (
        <EmptyState className="h-full" title="All caught up" description="Archived messages leave this list." icon={<InboxIcon />} />
      )}
    </WorkspaceFrame>
  )
}

const VIEWS = { editor: Editor, explorer: Explorer, inspector: Designer, reader: Reader }

/** One website project as an editor, a file explorer, a visual inspector and a message reader, all in `WorkspaceFrame`. */
export function ProjectWorkspace({ view = "editor", left = true, right = true, bottom = true, toolbarPlacement, bottomSpan }: ProjectWorkspaceProps) {
  const [output, setOutput] = useState(FIRST_LOG)
  const View = VIEWS[view]
  return (
    <View
      frame={{ toolbarPlacement, bottomSpan }}
      show={{ left, right, bottom }}
      output={output}
      addLog={(level, message) => setOutput((all) => [...all, { id: crypto.randomUUID(), time: new Date().toISOString(), level, source: "main", message }])}
      clearLog={() => setOutput([])}
    />
  )
}
