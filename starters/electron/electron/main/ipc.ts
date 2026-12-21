/** Binds the pure router to Electron's ipcMain, and sends validated events to windows. */
import { BrowserWindow, ipcMain } from "electron"

import { channels, events, type Channel, type EventName, type EventPayload } from "../shared/contracts"
import type { Router } from "./ipc-core"

export function bindIpc(router: Router) {
  for (const channel of Object.keys(channels) as Channel[]) {
    ipcMain.handle(channel, (event, payload: unknown) =>
      router.dispatch(
        channel,
        {
          // The frame that made the call, not the page's current URL: a navigated or embedded frame is judged on its own.
          url: event.senderFrame?.url ?? "",
          isMainFrame: event.senderFrame !== null && event.senderFrame === event.sender.mainFrame,
        },
        payload,
      ),
    )
  }
}

/** Send an event to every window. The payload is validated first, so a bug cannot leak malformed data. */
export function broadcast<E extends EventName>(name: E, payload: EventPayload<E>) {
  const valid = events[name].parse(payload)
  for (const win of BrowserWindow.getAllWindows()) if (!win.isDestroyed()) win.webContents.send(name, valid)
}
