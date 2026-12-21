import type { Density } from "@/components/density-provider"

/**
 * A component preview is its own hash route: `#preview/<id>?state=loading&theme=dark&density=compact&p=<json>`.
 * The catalog renders it in an iframe so theme, density and width can differ per frame, and so a component's own
 * overlays and viewport units behave as they would in an app.
 */
export type PreviewParams = {
  id: string
  state: string
  theme?: "light" | "dark"
  density?: Density
  props: Record<string, unknown>
}

export const PREVIEW_PREFIX = "preview/"

export function parsePreviewHash(hash: string): PreviewParams | null {
  const raw = hash.replace(/^#/, "")
  if (!raw.startsWith(PREVIEW_PREFIX)) return null
  const [path, search = ""] = raw.slice(PREVIEW_PREFIX.length).split("?")
  const q = new URLSearchParams(search)
  let props: Record<string, unknown> = {}
  try {
    const parsed = JSON.parse(q.get("p") ?? "{}")
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) props = parsed
  } catch {
    // A malformed props parameter falls back to the story's defaults.
  }
  const theme = q.get("theme")
  const density = q.get("density")
  return {
    id: decodeURIComponent(path),
    state: q.get("state") || "default",
    theme: theme === "light" || theme === "dark" ? theme : undefined,
    density: density === "compact" || density === "comfortable" ? density : undefined,
    props,
  }
}

export function previewHref(params: PreviewParams) {
  const q = new URLSearchParams()
  if (params.state !== "default") q.set("state", params.state)
  if (params.theme) q.set("theme", params.theme)
  if (params.density) q.set("density", params.density)
  if (Object.keys(params.props).length) q.set("p", JSON.stringify(params.props))
  const s = q.toString()
  return `#${PREVIEW_PREFIX}${encodeURIComponent(params.id)}${s ? `?${s}` : ""}`
}

/** Message a preview frame sends its parent so the frame can fit its content. */
export const PREVIEW_HEIGHT_MESSAGE = "personal-ui-preview-height"
