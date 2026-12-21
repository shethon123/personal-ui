/** Native menu template. A pure function of its inputs, so it is unit-tested; `index.ts` turns it into a real Menu. */
import type { MenuItemConstructorOptions } from "electron"

import type { DesktopCommand, ThemeSetting } from "../shared/contracts"

export type MenuDeps = {
  appName: string
  platform: NodeJS.Platform
  isPackaged: boolean
  theme: ThemeSetting
  sendCommand: (command: DesktopCommand) => void
  setTheme: (theme: ThemeSetting) => void
  showAbout: () => void
}

export function buildMenuTemplate(d: MenuDeps): MenuItemConstructorOptions[] {
  const mac = d.platform === "darwin"
  const themeItem = (label: string, value: ThemeSetting): MenuItemConstructorOptions => ({
    label,
    type: "radio",
    checked: d.theme === value,
    click: () => d.setTheme(value),
  })

  return [
    ...(mac ? ([{ label: d.appName, submenu: [{ label: `About ${d.appName}`, click: d.showAbout }, { type: "separator" }, { role: "hide" }, { role: "hideOthers" }, { role: "unhide" }, { type: "separator" }, { role: "quit" }] }] as MenuItemConstructorOptions[]) : []),
    {
      label: "&File",
      submenu: [
        { label: "&Open File...", accelerator: "CmdOrCtrl+O", click: () => d.sendCommand("open-file") },
        { type: "separator" },
        mac ? { role: "close" } : { role: "quit" },
      ],
    },
    { label: "&Edit", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
    {
      label: "&View",
      submenu: [
        { label: "Command Palette...", click: () => d.sendCommand("command-palette") },
        { type: "separator" },
        { label: "Theme", submenu: [themeItem("Light", "light"), themeItem("Dark", "dark"), themeItem("System", "system")] },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
        // Developer tools are available only in development builds.
        ...(d.isPackaged ? [] : ([{ type: "separator" }, { role: "toggleDevTools" }] as MenuItemConstructorOptions[])),
      ],
    },
    { label: "&Window", submenu: [{ role: "minimize" }, ...(mac ? ([{ role: "zoom" }, { role: "front" }] as MenuItemConstructorOptions[]) : ([{ role: "close" }] as MenuItemConstructorOptions[]))] },
    { label: "&Help", submenu: mac ? [] : [{ label: `About ${d.appName}`, click: d.showAbout }] },
  ]
}
