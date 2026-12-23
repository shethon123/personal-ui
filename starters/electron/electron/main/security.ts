/**
 * What counts as "our" content, and which windows and links the app may open. Pure, so it is unit-tested.
 *
 * The built renderer is served from a custom `app://renderer` scheme instead of `file://`, so the page gets
 * no special file-system privileges and a request can only ever reach files inside the renderer folder.
 */
import { join, normalize, sep } from "node:path"

export const APP_SCHEME = "app"
export const APP_HOST = "renderer"
export const APP_INDEX_URL = `${APP_SCHEME}://${APP_HOST}/index.html`

export type UrlPolicyOptions = {
  /** Vite dev server URL, set only in development. */
  devServerUrl?: string
}

export function createUrlPolicy({ devServerUrl }: UrlPolicyOptions = {}) {
  const devOrigin = devServerUrl ? new URL(devServerUrl).origin : null

  /** True only for the renderer's own pages (any path, hash or query), never for another host or scheme. */
  const isAppUrl = (raw: string): boolean => {
    let url: URL
    try {
      url = new URL(raw)
    } catch {
      return false
    }
    if (url.username || url.password) return false
    if (devOrigin) return url.origin === devOrigin
    return url.protocol === `${APP_SCHEME}:` && url.host === APP_HOST
  }

  /** Links that may be handed to the OS browser. Everything else is dropped. */
  const isSafeExternalUrl = (raw: string): boolean => {
    try {
      return new URL(raw).protocol === "https:"
    } catch {
      return false
    }
  }

  /**
   * The one web permission the app uses: writing text to the clipboard, for copy buttons. Only the app's own main frame
   * gets it. Everything else, reading the clipboard included, is refused.
   */
  const isAllowedPermission = (permission: string, from: { isMainFrame: boolean; requestingUrl?: string }): boolean =>
    permission === "clipboard-sanitized-write" && from.isMainFrame && isAppUrl(from.requestingUrl ?? "")

  return { isAppUrl, isSafeExternalUrl, isAllowedPermission }
}
export type UrlPolicy = ReturnType<typeof createUrlPolicy>

/**
 * Map an `app://renderer/...` request to a file inside `rendererDir`, or `null` if it is not a valid request.
 * Anything that would escape the folder (dot segments, encoded dots, backslashes, NUL bytes) is refused.
 */
export function resolveAppRequest(requestUrl: string, rendererDir: string): string | null {
  let url: URL
  try {
    url = new URL(requestUrl)
  } catch {
    return null
  }
  if (url.protocol !== `${APP_SCHEME}:` || url.host !== APP_HOST) return null
  let pathname: string
  try {
    pathname = decodeURIComponent(url.pathname)
  } catch {
    return null
  }
  if (pathname.includes("\0") || pathname.includes("\\")) return null
  if (pathname.split("/").includes("..")) return null
  const root = normalize(rendererDir)
  const file = normalize(join(root, pathname === "/" ? "index.html" : pathname))
  return file === root || file.startsWith(root + sep) ? file : null
}

/** The Content-Security-Policy the production renderer ships with (see electron.vite.config.ts). */
export const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ")
