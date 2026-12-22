import { describe, expect, it } from "vitest"

import { isPlainKey, matchesShortcut, shortcutLabel } from "../../src/registry/layouts/command-stage-01/stage-shortcuts.ts"

const press = (key: string, mods: Partial<Record<"ctrlKey" | "metaKey" | "altKey" | "shiftKey", boolean>> = {}, code = "") => ({ key, code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods })

describe("command stage shortcuts", () => {
  it("reads mod as Ctrl, or Cmd on a Mac", () => {
    expect(matchesShortcut(press("k", { ctrlKey: true }), "mod+k", false)).toBe(true)
    expect(matchesShortcut(press("k", { ctrlKey: true }), "mod+k", true)).toBe(false)
    expect(matchesShortcut(press("k", { metaKey: true }), "mod+k", true)).toBe(true)
  })
  it("needs exactly the named modifiers", () => {
    expect(matchesShortcut(press("Enter"), "mod+enter", false)).toBe(false)
    expect(matchesShortcut(press("K", { ctrlKey: true, shiftKey: true }), "mod+k", false)).toBe(false)
    expect(matchesShortcut(press("K", { ctrlKey: true, shiftKey: true }), "mod+shift+k", false)).toBe(true)
  })
  it("recognizes Option letters that type another character", () => {
    expect(matchesShortcut(press("ç", { altKey: true }, "KeyC"), "alt+c", true)).toBe(true)
    expect(matchesShortcut(press("ç", {}, "KeyC"), "c", true)).toBe(false)
  })
  it("knows which shortcuts would get in the way of typing", () => {
    expect(["delete", "shift+a"].every(isPlainKey)).toBe(true)
    expect(["mod+k", "alt+c", "shift+ctrl+a"].some(isPlainKey)).toBe(false)
  })
  it("names keys for the platform", () => {
    expect(shortcutLabel("mod+k", false)).toBe("Ctrl K")
    expect(shortcutLabel("mod+k", true)).toBe("⌘ K")
    expect(shortcutLabel("alt+delete", false)).toBe("Alt Del")
  })
})
