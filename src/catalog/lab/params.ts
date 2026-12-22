import { parsePreviewHash, previewHref, PREVIEW_PREFIX, type PreviewParams } from "@/catalog/preview/params"

/** A lab frame is `#lab/<concept>?theme=&density=&p=<json>`: the preview format under its own prefix. */
const LAB_PREFIX = "lab/"

export function parseLabHash(hash: string): PreviewParams | null {
  const raw = hash.replace(/^#/, "")
  return raw.startsWith(LAB_PREFIX) ? parsePreviewHash(PREVIEW_PREFIX + raw.slice(LAB_PREFIX.length)) : null
}

export const labHref = (params: Omit<PreviewParams, "state">) => previewHref({ ...params, state: "default" }).replace(PREVIEW_PREFIX, LAB_PREFIX)
