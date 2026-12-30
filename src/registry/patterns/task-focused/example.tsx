import * as React from "react"
import { WrenchIcon } from "lucide-react"
import { flushSync } from "react-dom"

import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmDialog } from "@/registry/components/confirm-dialog/confirm-dialog"
import { ErrorPanel } from "@/registry/components/error-panel/error-panel"
import { AppFrame } from "@/registry/layouts/app-frame-01/app-frame"

type Report = { problem: string; place: string; details: string }
const BLANK: Report = { problem: "", place: "", details: "" }
const REQUIRED = { problem: "Say what is wrong.", place: "Say where it is." }

const focus = (id: string) => document.getElementById(id)?.focus()
/** Runs once, when the message appears: it may be above what is in view. */
const bringIntoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" })

function ReportForm({ save, onLeave }: { save: (report: Report) => Promise<void>; onLeave: () => void }) {
  const [report, setReport] = React.useState(BLANK)
  const [submitted, setSubmitted] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const [asking, setAsking] = React.useState(false)
  const changed = Object.values(report).some((value) => value !== "")

  // Closing or reloading the window would lose what was typed. The browser asks then, and so does the desktop starter.
  React.useEffect(() => {
    if (!changed) return
    const hold = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", hold)
    return () => window.removeEventListener("beforeunload", hold)
  }, [changed])

  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault()
    if (saving) return
    setSubmitted(true)
    const missing = (["problem", "place"] as const).find((key) => !report[key].trim())
    if (missing) return focus(missing)
    setSaving(true)
    setFailed(false)
    try {
      await save(report)
      onLeave()
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }
  const field = (key: keyof Report, label: string, Control: typeof Input | typeof Textarea) => {
    const error = submitted && key in REQUIRED && !report[key].trim() ? REQUIRED[key as keyof typeof REQUIRED] : undefined
    return (
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor={key}>{label}</FieldLabel>
        <Control
          id={key}
          className="bg-card"
          value={report[key]}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${key}-error` : undefined}
          onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setReport({ ...report, [key]: e.target.value })}
        />
        {error && <FieldError id={`${key}-error`}>{error}</FieldError>}
      </Field>
    )
  }

  return (
    <AppFrame
      navigation="none"
      brand={{ name: "Workshop", icon: <WrenchIcon className="size-5" /> }}
      nav={[]}
      activeId=""
      onNavigate={() => {}}
      title="Report a problem"
      footer={
        <>
          <Button variant="outline" onClick={() => (changed ? setAsking(true) : onLeave())}>
            Cancel
          </Button>
          {/* Not disabled while saving: that would drop the focus. A second press does nothing. */}
          <Button type="submit" form="report" aria-disabled={saving || undefined}>
            {saving ? "Sending..." : "Send report"}
          </Button>
        </>
      }
    >
      <form id="report" noValidate onSubmit={submit} className="flex flex-col gap-5">
        {failed && (
          <div ref={bringIntoView}>
            <ErrorPanel title="The report was not sent" message="Everything you typed is still here. Check the connection and try again." onRetry={() => document.querySelector<HTMLFormElement>("#report")?.requestSubmit()} />
          </div>
        )}
        <FieldGroup>
          {field("problem", "What is wrong?", Input)}
          {field("place", "Where is it?", Input)}
          {field("details", "Details (optional)", Textarea)}
        </FieldGroup>
      </form>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Discard this report?"
        description="What you typed will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep writing"
        destructive
        onConfirm={onLeave}
        returnFocus={() => document.getElementById("start")}
      />
    </AppFrame>
  )
}

/** One task on its own screen, opened from wherever the app needs it. `save` is the app's; when it rejects, nothing is lost. */
export function Example({ save = async () => {}, defaultOpen = false }: { save?: (report: Report) => Promise<void>; defaultOpen?: boolean }) {
  const [open, setOpen] = React.useState(defaultOpen)
  /** Changes the screen, then moves the focus: the control that had it is gone. */
  const show = (next: boolean) => {
    flushSync(() => setOpen(next))
    focus(next ? "problem" : "start")
  }
  return (
    <div className="h-svh">
      {open ? (
        <ReportForm save={save} onLeave={() => show(false)} />
      ) : (
        <main className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
          <h1 className="text-lg font-semibold">Something not working?</h1>
          <Button id="start" onClick={() => show(true)}>
            Report a problem
          </Button>
        </main>
      )}
    </div>
  )
}
