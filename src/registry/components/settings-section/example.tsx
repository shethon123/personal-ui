import { Switch } from "@/components/ui/switch"
import { SettingsSection } from "@/registry/components/settings-section/settings-section"

/** A titled group of settings rows. */
export function Example() {
  return (
    <SettingsSection title="Notifications" description="Choose what you hear about.">
      <label className="flex items-center justify-between gap-2 text-sm">
        Email digest
        <Switch />
      </label>
    </SettingsSection>
  )
}
