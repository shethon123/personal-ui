import { join, sep } from "node:path"
import { describe, expect, it } from "vitest"

import { APP_INDEX_URL, PRODUCTION_CSP, createUrlPolicy, resolveAppRequest } from "../../electron/main/security"

describe("URL policy (packaged: app://renderer)", () => {
  const { isAppUrl } = createUrlPolicy()

  it("accepts the renderer on any path, hash or query", () => {
    expect(APP_INDEX_URL).toBe("app://renderer/index.html")
    for (const url of ["app://renderer/index.html", "app://renderer/", "app://renderer/index.html#/x?y=1", "app://renderer/assets/a.js?v=2"]) {
      expect(isAppUrl(url), url).toBe(true)
    }
  })

  it("rejects every other host, scheme and disguised URL", () => {
    for (const url of [
      "app://evil/index.html",
      "app://renderer.evil.example/index.html",
      "app://user:pass@renderer/index.html",
      "app://renderer@evil.example/index.html",
      "file:///opt/app/dist/renderer/index.html",
      "file:///etc/passwd",
      "https://renderer/index.html",
      "http://localhost:5173/",
      "data:text/html,<p>x</p>",
      "javascript:alert(1)",
      "about:blank",
      "",
      "not a url",
    ]) {
      expect(isAppUrl(url), url).toBe(false)
    }
  })
})

describe("URL policy (development: dev server)", () => {
  const { isAppUrl } = createUrlPolicy({ devServerUrl: "http://localhost:5173/" })

  it("accepts only the dev server's origin", () => {
    expect(isAppUrl("http://localhost:5173/")).toBe(true)
    expect(isAppUrl("http://localhost:5173/src/main.tsx")).toBe(true)
    expect(isAppUrl("http://localhost:5174/")).toBe(false)
    expect(isAppUrl("http://localhost.evil.example:5173/")).toBe(false)
    expect(isAppUrl("https://localhost:5173/")).toBe(false)
    expect(isAppUrl("app://renderer/index.html")).toBe(false)
    expect(isAppUrl("file:///opt/app/dist/renderer/index.html")).toBe(false)
  })
})

describe("external links", () => {
  const { isSafeExternalUrl } = createUrlPolicy()

  it("allows https only", () => {
    expect(isSafeExternalUrl("https://example.com/page")).toBe(true)
    for (const url of ["http://example.com", "file:///etc/passwd", "javascript:alert(1)", "mailto:a@b.c", "ftp://x", "smb://host/share", "vscode://x", "app://renderer/", "", "nope"]) {
      expect(isSafeExternalUrl(url), url).toBe(false)
    }
  })
})

describe("resolveAppRequest (the app:// file server's path guard)", () => {
  const root = join(sep, "opt", "app", "dist", "renderer")

  it("maps requests to files inside the renderer folder", () => {
    expect(resolveAppRequest("app://renderer/", root)).toBe(join(root, "index.html"))
    expect(resolveAppRequest("app://renderer/index.html", root)).toBe(join(root, "index.html"))
    expect(resolveAppRequest("app://renderer/assets/index-abc.js", root)).toBe(join(root, "assets", "index-abc.js"))
    expect(resolveAppRequest("app://renderer/assets/a%20b.css?v=1#x", root)).toBe(join(root, "assets", "a b.css"))
  })

  it("refuses encoded separators, backslashes and NUL bytes outright", () => {
    for (const url of [
      "app://renderer/..%2fmain/index.cjs",
      "app://renderer/assets/..%2F..%2Fmain/index.cjs",
      "app://renderer/%2e%2e%2f%2e%2e%2fetc%2fpasswd",
      "app://renderer/..\\main\\index.cjs",
      "app://renderer/assets\\..\\..\\x",
      "app://renderer/%5c..%5cmain",
      "app://renderer/index.html%00.png",
    ]) {
      expect(resolveAppRequest(url, root), url).toBeNull()
    }
  })

  it("keeps dot-segment traversal inside the folder (the URL parser collapses it first)", () => {
    for (const url of ["app://renderer/../main/index.cjs", "app://renderer/assets/../../main/index.cjs", "app://renderer/%2e%2e/main/index.cjs", "app://renderer/%2E%2E/%2E%2E/etc/passwd", "app://renderer//etc/passwd/../../.."]) {
      const file = resolveAppRequest(url, root)
      expect(file, url).not.toBeNull()
      expect(file!.startsWith(root + sep) || file === root, `${url} -> ${file}`).toBe(true)
    }
  })

  it("never returns a path outside the folder for any combination of hostile segments", () => {
    const parts = ["..", "%2e%2e", ".", "%2e", "..%2f", "%2f", "%5c", "\\", "%00", "%", "%zz", "a", "etc", "passwd", "", "~", "C:", "assets"]
    let seed = 12345
    const rand = (n: number) => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), seed % n)
    for (let i = 0; i < 5000; i++) {
      const segments = Array.from({ length: 1 + rand(8) }, () => parts[rand(parts.length)])
      const url = `app://renderer/${segments.join(rand(2) ? "/" : "")}`
      const file = resolveAppRequest(url, root)
      expect(file === null || file === root || file.startsWith(root + sep), `${url} -> ${file}`).toBe(true)
    }
  })

  it("refuses other hosts, schemes, malformed URLs and bad percent-encoding", () => {
    for (const url of ["app://other/index.html", "file:///etc/passwd", "https://renderer/index.html", "app://renderer:99/x", "", "nope", "app://renderer/%E0%A4%A"]) {
      expect(resolveAppRequest(url, root), url).toBeNull()
    }
  })
})

describe("production CSP", () => {
  it("forbids inline and eval scripts, plugins, base and form targets, and remote connections", () => {
    expect(PRODUCTION_CSP).toContain("script-src 'self'")
    expect(PRODUCTION_CSP).not.toMatch(/script-src[^;]*unsafe/)
    expect(PRODUCTION_CSP).toContain("default-src 'self'")
    expect(PRODUCTION_CSP).toContain("object-src 'none'")
    expect(PRODUCTION_CSP).toContain("base-uri 'none'")
    expect(PRODUCTION_CSP).toContain("form-action 'none'")
    expect(PRODUCTION_CSP).toContain("connect-src 'self'")
    expect(PRODUCTION_CSP).not.toMatch(/https?:|\*/)
  })
})

describe("web permissions", () => {
  const { isAllowedPermission } = createUrlPolicy()
  const app = { isMainFrame: true, requestingUrl: APP_INDEX_URL }

  it("allows only writing to the clipboard, only from the app's own main frame", () => {
    expect(isAllowedPermission("clipboard-sanitized-write", app)).toBe(true)
    expect(isAllowedPermission("clipboard-sanitized-write", { ...app, isMainFrame: false })).toBe(false)
    for (const requestingUrl of [undefined, "", "https://example.com/", "app://evil/index.html", "data:text/html,x"]) {
      expect(isAllowedPermission("clipboard-sanitized-write", { isMainFrame: true, requestingUrl }), requestingUrl).toBe(false)
    }
  })

  it("refuses every other permission, reading the clipboard included", () => {
    for (const p of ["clipboard-read", "deprecated-sync-clipboard-read", "media", "geolocation", "notifications", "fileSystem", "openExternal", "unknown", ""]) {
      expect(isAllowedPermission(p, app), p).toBe(false)
    }
  })
})
