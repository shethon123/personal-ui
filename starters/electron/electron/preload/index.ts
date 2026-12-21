/**
 * Preload script: the only bridge between the page and the main process.
 *
 * It exposes `window.desktop`, a fixed set of named functions. There is no generic `send`, no
 * `ipcRenderer`, and no Node access, so a compromised page can only do what these functions allow,
 * and the main process validates each call again.
 */
import { contextBridge, ipcRenderer } from "electron"

import {
  channels,
  events,
  type Channel,
  type DesktopBridge,
  type EventName,
  type EventPayload,
  type IpcResult,
  type Request,
  type Response,
} from "../shared/contracts"

async function invoke<C extends Channel>(channel: C, payload?: Request<C>): Promise<Response<C>> {
  const result = (await ipcRenderer.invoke(channel, payload)) as IpcResult<unknown>
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`)
  return channels[channel].response.parse(result.data) as Response<C>
}

function subscribe<E extends EventName>(name: E, listener: (payload: EventPayload<E>) => void): () => void {
  // The IPC event object is deliberately not passed on to the page.
  const handler = (_event: unknown, raw: unknown) => {
    const parsed = events[name].safeParse(raw)
    if (parsed.success) listener(parsed.data as EventPayload<E>)
  }
  ipcRenderer.on(name, handler)
  return () => {
    ipcRenderer.removeListener(name, handler)
  }
}

const desktop: DesktopBridge = {
  getInfo: () => invoke("app:info"),
  openFile: (options) => invoke("dialog:openFile", options),
  readFile: async (fileId) => (await invoke("file:read", { fileId })).text,
  saveFile: (options) => invoke("dialog:saveFile", options),
  getTheme: () => invoke("theme:get"),
  setTheme: (theme) => invoke("theme:set", theme),
  getLogs: () => invoke("log:get"),
  log: (level, message) => invoke("log:write", { level, message }),
  onThemeChange: (listener) => subscribe("theme:changed", listener),
  onLog: (listener) => subscribe("log:entry", listener),
  onCommand: (listener) => subscribe("menu:command", listener),
}

contextBridge.exposeInMainWorld("desktop", desktop)
