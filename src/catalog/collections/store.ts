import { useSyncExternalStore } from "react"

import { everything } from "@/catalog/app/registry-data"
import * as model from "./model"

const KEY = "personal-ui.catalog.collections.v1"
const known = new Set(everything.map((i) => i.id))

function read(): model.CollectionsState {
  try {
    return model.sanitize(JSON.parse(localStorage.getItem(KEY) ?? "null"), known)
  } catch {
    return model.EMPTY
  }
}

let state = read()
const listeners = new Set<() => void>()

function commit(next: model.CollectionsState) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Storage can be full or blocked; the selection still works for this session.
  }
  listeners.forEach((l) => l())
}

// Another tab changed the collections: follow it.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY || e.key === null) {
      state = read()
      listeners.forEach((l) => l())
    }
  })
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const collections = {
  add: (id: string, config?: Record<string, unknown>) => commit(model.addItem(state, id, config)),
  remove: (id: string) => commit(model.removeItem(state, id)),
  toggle: (id: string) => commit(model.toggleItem(state, id)),
  clear: () => commit(model.clearSelection(state)),
  save: (name: string) => commit(model.saveCollection(state, name, new Date().toISOString())),
  load: (id: string) => commit(model.loadCollection(state, id)),
  delete: (id: string) => commit(model.deleteCollection(state, id)),
  /** Replace the working selection (used when importing a manifest). */
  setSelection: (selection: model.CollectionsState["selection"]) => commit({ ...state, selection }),
}

export const useCollections = () => useSyncExternalStore(subscribe, () => state)
