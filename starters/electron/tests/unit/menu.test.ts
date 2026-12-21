import type { MenuItemConstructorOptions } from "electron"
import { describe, expect, it, vi } from "vitest"

import { buildMenuTemplate, type MenuDeps } from "../../electron/main/menu"

const deps = (over: Partial<MenuDeps> = {}): MenuDeps => ({
  appName: "Starter",
  platform: "linux",
  isPackaged: true,
  theme: "system",
  sendCommand: vi.fn(),
  setTheme: vi.fn(),
  showAbout: vi.fn(),
  ...over,
})

const submenu = (items: MenuItemConstructorOptions[], label: string) => (items.find((i) => i.label === label)?.submenu ?? []) as MenuItemConstructorOptions[]
const flat = (items: MenuItemConstructorOptions[]): MenuItemConstructorOptions[] => items.flatMap((i) => [i, ...(Array.isArray(i.submenu) ? flat(i.submenu) : [])])

describe("menu template", () => {
  it("has File > Open File... on CmdOrCtrl+O, which sends the open-file command", () => {
    const d = deps()
    const open = flat(buildMenuTemplate(d)).find((i) => i.label === "&Open File...")
    expect(open?.accelerator).toBe("CmdOrCtrl+O")
    ;(open?.click as () => void)()
    expect(d.sendCommand).toHaveBeenCalledWith("open-file")
  })

  it("marks the current theme in a radio group and switches theme on click", () => {
    const d = deps({ theme: "dark" })
    const radios = flat(buildMenuTemplate(d)).filter((i) => i.type === "radio")
    expect(radios.map((r) => [r.label, r.checked])).toEqual([["Light", false], ["Dark", true], ["System", false]])
    ;(radios[0].click as () => void)()
    expect(d.setTheme).toHaveBeenCalledWith("light")
  })

  it("offers developer tools only in development builds", () => {
    expect(flat(buildMenuTemplate(deps({ isPackaged: true }))).some((i) => i.role === "toggleDevTools")).toBe(false)
    expect(flat(buildMenuTemplate(deps({ isPackaged: false }))).some((i) => i.role === "toggleDevTools")).toBe(true)
  })

  it("puts About in the app menu on macOS and in Help elsewhere", () => {
    const mac = buildMenuTemplate(deps({ platform: "darwin" }))
    expect(mac[0].label).toBe("Starter")
    expect(submenu(buildMenuTemplate(deps()), "&Help").map((i) => i.label)).toEqual(["About Starter"])
    expect(submenu(mac, "&Help")).toEqual([])
  })

  it("includes the standard Edit commands so copy and paste work in text fields", () => {
    const roles = submenu(buildMenuTemplate(deps()), "&Edit").map((i) => i.role)
    expect(roles).toEqual(expect.arrayContaining(["undo", "redo", "cut", "copy", "paste", "selectAll"]))
  })
})
