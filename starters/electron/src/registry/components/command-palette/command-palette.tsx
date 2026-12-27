import * as React from "react"

import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandShortcut } from "@/components/ui/command"
import { useModalGuard } from "@/hooks/use-modal-guard"

export type PaletteCommand = {
  id: string
  label: string
  /** Section heading. Commands without one appear first, ungrouped. */
  group?: string
  /** Display only, for example "Ctrl O". The host binds the real shortcut. */
  shortcut?: string
  /** Extra words that should match the search. */
  keywords?: string[]
  onSelect: () => void
}

export type CommandPaletteProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  commands: PaletteCommand[]
  placeholder?: string
  /** Key that opens the palette with Ctrl or Cmd held. Set to `null` to bind no shortcut. Default "k". */
  hotkey?: string | null
}

/**
 * Searchable command list. Registers Ctrl/Cmd+K itself, in the capture phase, so it wins over other handlers. The shortcut
 * does not open the palette over another dialog, which has to be answered or closed first.
 */
export function CommandPalette({ open, onOpenChange, commands, placeholder = "Type a command", hotkey = "k" }: CommandPaletteProps) {
  const isModalOpen = useModalGuard()
  React.useEffect(() => {
    if (!hotkey) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === hotkey.toLowerCase()) {
        e.preventDefault()
        e.stopPropagation()
        if (open || !isModalOpen()) onOpenChange(!open)
      }
    }
    document.addEventListener("keydown", onKey, true)
    return () => document.removeEventListener("keydown", onKey, true)
  }, [hotkey, open, onOpenChange, isModalOpen])

  const groups = new Map<string, PaletteCommand[]>()
  for (const c of commands) groups.set(c.group ?? "", [...(groups.get(c.group ?? "") ?? []), c])

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title="Command palette" description="Search for a command to run">
      <Command>
        <CommandInput placeholder={placeholder} />
        <CommandList>
          <CommandEmpty>No matching commands.</CommandEmpty>
          {[...groups].map(([group, list]) => (
            <CommandGroup key={group || "_"} heading={group || undefined}>
              {list.map((c) => (
                <CommandItem
                  key={c.id}
                  value={[c.label, ...(c.keywords ?? [])].join(" ")}
                  onSelect={() => {
                    onOpenChange(false)
                    c.onSelect()
                  }}
                >
                  {c.label}
                  {c.shortcut && <CommandShortcut>{c.shortcut}</CommandShortcut>}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
