import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { BellIcon, FileSpreadsheetIcon, SlidersHorizontalIcon, UserRoundIcon } from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Switch } from "@/components/ui/switch"
import {
  FileUpload,
  ParameterPanel,
  SettingsSection,
  type Parameter,
  type ParameterValue,
  type UploadItem,
} from "@/registry/blocks/forms-01"
import { DensityToggle } from "@/catalog/DensityToggle"
import { ThemeToggle } from "@/catalog/ThemeToggle"

const PARAMETERS: Parameter[] = [
  { id: "temperature", type: "number", label: "Temperature", description: "Higher values give more varied results.", min: 0, max: 2, step: 0.1 },
  { id: "samples", type: "number", label: "Samples", min: 1, max: 100, unit: "items" },
  { id: "mode", type: "select", label: "Mode", options: [{ value: "fast", label: "Fast" }, { value: "balanced", label: "Balanced" }, { value: "thorough", label: "Thorough" }] },
  { id: "label", type: "text", label: "Run label", placeholder: "e.g. baseline", maxLength: 24 },
  { id: "cache", type: "boolean", label: "Use cache", description: "Reuse results from earlier runs." },
]
const DEFAULTS: Record<string, ParameterValue> = { temperature: 0.7, samples: 20, mode: "balanced", label: "", cache: true }

let nextId = 1

export function Forms01Preview() {
  // Profile
  const [name, setName] = useState("Jane Doe")
  const [email, setEmail] = useState("jane@example")
  const [submitted, setSubmitted] = useState(false)
  const emailError = submitted && !/^\S+@\S+\.\S+$/.test(email) ? "Enter a valid email address." : undefined
  // Appearance
  const [density, setDensity] = useState("comfortable")
  const [notifications, setNotifications] = useState(true)
  // Parameters
  const [values, setValues] = useState(DEFAULTS)
  // Uploads: simulated progress; a real host would upload and update items the same way
  const [items, setItems] = useState<UploadItem[]>([])
  const timers = useRef<Map<string, ReturnType<typeof setInterval>>>(new Map())

  const startUpload = (id: string) => {
    const timer = setInterval(() => {
      setItems((list) =>
        list.map((it) => {
          if (it.id !== id) return it
          const progress = Math.min(100, (it.progress ?? 0) + 25)
          if (progress === 100) {
            clearInterval(timers.current.get(id))
            timers.current.delete(id)
            return { ...it, progress, status: "done" }
          }
          return { ...it, progress }
        })
      )
    }, 300)
    timers.current.set(id, timer)
  }
  useEffect(() => {
    const active = timers.current
    return () => active.forEach(clearInterval)
  }, [])

  return (
    <div className="mx-auto my-6 max-w-4xl rounded-xl border bg-card px-6 py-2">
      <header className="flex items-start gap-2 border-b pb-4">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg font-semibold">Settings</h1>
          <p className="text-sm text-muted-foreground">Manage your profile, preferences and defaults.</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <DensityToggle />
          <ThemeToggle />
        </div>
      </header>

      <SettingsSection
        title="Profile"
        icon={<UserRoundIcon />}
        description="How you appear to others."
        footer={
          <Button
            onClick={() => {
              setSubmitted(true)
              if (/^\S+@\S+\.\S+$/.test(email)) toast.success("Profile saved")
            }}
          >
            Save profile
          </Button>
        }
      >
        <div className="flex items-center gap-4">
          <Avatar className="size-14">
            <AvatarFallback className="bg-primary/10 text-base font-semibold text-primary">
              {name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col items-start gap-1">
            <Button variant="outline" size="sm" onClick={() => toast("Change photo")}>
              Change photo
            </Button>
            <span className="text-xs text-muted-foreground">PNG or JPG, up to 2 MB.</span>
          </div>
        </div>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="name">Name</FieldLabel>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field data-invalid={emailError ? true : undefined}>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input id="email" type="email" value={email} aria-invalid={Boolean(emailError) || undefined} onChange={(e) => setEmail(e.target.value)} />
            <FieldDescription>Used for sign-in and notifications.</FieldDescription>
            <FieldError>{emailError}</FieldError>
          </Field>
        </FieldGroup>
      </SettingsSection>

      <SettingsSection title="Appearance" icon={<BellIcon />} description="Display preferences for this device.">
        <FieldGroup>
          <Field>
            <FieldLabel>Density</FieldLabel>
            <RadioGroup value={density} onValueChange={setDensity} className="flex gap-4" aria-label="Density">
              {["compact", "comfortable"].map((d) => (
                <div key={d} className="flex items-center gap-2">
                  <RadioGroupItem id={`d-${d}`} value={d} />
                  <FieldLabel htmlFor={`d-${d}`} className="font-normal capitalize">{d}</FieldLabel>
                </div>
              ))}
            </RadioGroup>
          </Field>
          <Field orientation="horizontal">
            <div className="flex flex-1 flex-col gap-0.5">
              <FieldLabel htmlFor="notify">Desktop notifications</FieldLabel>
              <FieldDescription>Show a notification when a run finishes.</FieldDescription>
            </div>
            <Switch id="notify" checked={notifications} onCheckedChange={setNotifications} />
          </Field>
        </FieldGroup>
      </SettingsSection>

      <SettingsSection title="Run parameters" icon={<SlidersHorizontalIcon />} description="Defaults applied to new runs.">
        <ParameterPanel
          parameters={PARAMETERS}
          values={values}
          onChange={(id, v) => setValues((s) => ({ ...s, [id]: v }))}
          onReset={() => setValues(DEFAULTS)}
          errors={{ label: String(values.label).includes(" ") ? "Use letters, numbers and dashes only." : undefined }}
        />
      </SettingsSection>

      <SettingsSection title="Data files" icon={<FileSpreadsheetIcon />} description="CSV files up to 1 MB, at most 3.">
        <FileUpload
          items={items}
          accept=".csv,text/csv"
          maxSizeBytes={1024 * 1024}
          maxFiles={3}
          hint="CSV only, up to 1 MB each"
          onAddFiles={(files) => {
            const added = files.map<UploadItem>((f) => ({ id: `f${nextId++}`, name: f.name, size: f.size, status: "uploading", progress: 0 }))
            setItems((list) => [...list, ...added])
            added.forEach((a) => startUpload(a.id))
          }}
          onRemove={(id) => {
            clearInterval(timers.current.get(id))
            timers.current.delete(id)
            setItems((list) => list.filter((i) => i.id !== id))
          }}
        />
      </SettingsSection>
    </div>
  )
}
