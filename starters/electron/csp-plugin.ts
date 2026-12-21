import type { Plugin } from "vite"

import { PRODUCTION_CSP } from "./electron/main/security"

/** The Vite dev server injects inline scripts and uses websockets for hot reload, so development is looser. */
const DEVELOPMENT_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' ws://localhost:* ws://127.0.0.1:* http://localhost:* http://127.0.0.1:*",
  "object-src 'none'",
  "base-uri 'none'",
].join("; ")

const PLACEHOLDER = "%CSP%"

/** Replaces the placeholder in index.html: strict policy in builds, the looser one only under the dev server. */
export function cspPlugin(): Plugin {
  return {
    name: "desktop-csp",
    transformIndexHtml: {
      order: "pre",
      handler: (html, ctx) => {
        // A missing placeholder would silently ship no policy, so fail the build instead.
        if (!html.includes(PLACEHOLDER)) throw new Error(`index.html must contain ${PLACEHOLDER} in its Content-Security-Policy meta tag`)
        return html.replaceAll(PLACEHOLDER, ctx.server ? DEVELOPMENT_CSP : PRODUCTION_CSP)
      },
    },
  }
}
