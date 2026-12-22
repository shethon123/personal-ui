/** Keys joined with "+", such as "mod+enter", "alt+c" or "delete". `mod` is Cmd on a Mac and Ctrl elsewhere. */
export type Shortcut = string

type Keys = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">

export const isMac = () => typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform)

function parse(shortcut: Shortcut, mac: boolean) {
  const parts = shortcut.toLowerCase().split("+")
  const has = (name: string) => parts.includes(name)
  return { key: parts[parts.length - 1], ctrl: has("ctrl") || (has("mod") && !mac), meta: has("meta") || (has("mod") && mac), alt: has("alt"), shift: has("shift") }
}

export function matchesShortcut(e: Keys, shortcut: Shortcut, mac = isMac()): boolean {
  const s = parse(shortcut, mac)
  if (e.ctrlKey !== s.ctrl || e.metaKey !== s.meta || e.altKey !== s.alt || e.shiftKey !== s.shift) return false
  // Option on a Mac types another character ("ç" for C), so a letter with Alt is also recognized by its key position.
  return e.key.toLowerCase() === s.key || (s.alt && e.code.toLowerCase() === `key${s.key}`)
}

/** True for keys that type or edit text ("delete", "shift+a"): they must not run an action from inside a text field. */
export const isPlainKey = (shortcut: Shortcut) => !/(^|\+)(mod|ctrl|meta|alt)\+/i.test(shortcut)

const NAMES: Record<string, string> = { enter: "Enter", escape: "Esc", delete: "Del", backspace: "Backspace", arrowup: "↑", arrowdown: "↓" }

export function shortcutLabel(shortcut: Shortcut, mac = isMac()): string {
  const s = parse(shortcut, mac)
  const key = NAMES[s.key] ?? (s.key.length === 1 ? s.key.toUpperCase() : s.key[0].toUpperCase() + s.key.slice(1))
  return [s.ctrl && "Ctrl", s.alt && (mac ? "⌥" : "Alt"), s.shift && (mac ? "⇧" : "Shift"), s.meta && (mac ? "⌘" : "Win"), key].filter(Boolean).join(" ")
}
