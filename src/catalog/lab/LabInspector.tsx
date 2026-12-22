import { useId } from "react"

import { Field, FieldDescription, FieldTitle } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import type { Props } from "@/catalog/stories/types"
import { InspectorSection } from "@/registry/components/inspector-panel/inspector-panel"
import { KeyValueList } from "@/registry/components/key-value-list/key-value-list"
import { SegmentedControl } from "@/registry/components/segmented-control/segmented-control"
import type { LabConcept, LabControl } from "./concepts"

function Control({ control, props, onChange }: { control: LabControl; props: Props; onChange: (value: unknown) => void }) {
  const id = useId()
  const reason = control.unavailable?.(props)
  const hint = reason && <FieldDescription id={`${id}-hint`} className="text-xs">{reason}</FieldDescription>
  if (control.kind === "boolean")
    return (
      <div className="flex flex-col gap-1">
        <label className="flex min-h-7 items-center justify-between gap-3 text-sm">
          {control.label}
          <Switch checked={Boolean(props[control.name]) && !reason} disabled={Boolean(reason)} aria-describedby={reason ? `${id}-hint` : undefined} onCheckedChange={onChange} />
        </label>
        {hint}
      </div>
    )
  return (
    <Field className="gap-1.5">
      <FieldTitle className="font-normal">{control.label}</FieldTitle>
      <SegmentedControl ariaLabel={control.label} size="sm" fullWidth disabled={Boolean(reason)} value={String(props[control.name])} onValueChange={onChange} options={control.options} />
      {hint}
    </Field>
  )
}

/** Sections for the inspector: what can be adjusted on top of the preset, then the notes about the layout. */
export function LabInspector({ concept, props, onChange }: { concept: LabConcept; props: Props; onChange: (name: string, value: unknown) => void }) {
  return (
    <>
      {concept.groups.map((g) => (
        <InspectorSection key={`${concept.id}-${g.title}`} title={g.title}>
          {g.controls.map((c) => (
            <Control key={c.name} control={c} props={props} onChange={(value) => onChange(c.name, value)} />
          ))}
        </InspectorSection>
      ))}
      <InspectorSection key={`${concept.id}-about`} title="About this layout" defaultOpen={false}>
        <KeyValueList
          layout="stacked"
          dividers={false}
          items={[
            { label: "Status", value: concept.item ? `In the catalog as ${concept.item}` : "Draft, not in the catalog" },
            { label: "Structure", value: concept.structure },
            { label: "Use it for", value: concept.use },
            { label: "What is different", value: concept.different },
          ]}
        />
      </InspectorSection>
    </>
  )
}
