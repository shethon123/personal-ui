import { useCallback } from "react"

const OPEN_MODAL = [...["dialog", "alert-dialog", "sheet", "drawer"].map((slot) => `[data-slot="${slot}-content"][data-open]`), "dialog:modal"].join(", ")

/**
 * Whether a dialog, sheet or drawer is open, for shortcuts that act on the page behind it: they should wait until it is
 * answered or closed. One that is fading out no longer counts. Returns a function to call when the key is pressed; give it
 * the element the shortcut belongs to if that may itself be in a dialog, which then does not count either.
 */
export function useModalGuard(): (owner?: Element | null) => boolean {
  return useCallback((owner) => [...document.querySelectorAll(OPEN_MODAL)].some((modal) => !owner || !modal.contains(owner)), [])
}
