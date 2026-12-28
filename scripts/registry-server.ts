import fs from "node:fs/promises"
import path from "node:path"
import type { Plugin } from "vite"

/** Set by `scripts/dev.mjs`, which builds the registry beside the server and sends one message when that has ended. */
const BUILDING = "PERSONAL_UI_REGISTRY_BUILDING"

const buildEnded = () =>
  new Promise<void>((resolve) => {
    if (!process.env[BUILDING] || !process.connected) return resolve()
    process.once("message", () => resolve())
    process.once("disconnect", resolve)
  })

/**
 * Serves `/r/*.json` from the disk in development. Vite lists `public/` once, when it starts, and learns of later files only from
 * file events. A Windows folder mounted in a dev container sends none, so Vite answered with the catalog's page, status 200, for
 * every item that was new since. Here a missing item is a 404, and requests wait until the build beside the server has ended, so
 * that nobody installs a file of the previous build.
 */
export function registryServer(): Plugin {
  return {
    name: "personal-ui:registry",
    apply: "serve",
    configureServer(server) {
      const ready = buildEnded()
      server.middlewares.use(async (request, response, next) => {
        const { pathname } = new URL(request.url ?? "/", "http://localhost")
        if (!pathname.startsWith("/r/")) return next()
        await ready
        // The names the registry build writes; nothing else in the address can reach the disk.
        const name = /^\/r\/((?:docs\/)?[\w-]+\.json)$/.exec(pathname)?.[1]
        const body = name && (await fs.readFile(path.join(server.config.publicDir, "r", name)).catch(() => null))
        if (!body) {
          response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not in the registry.\n")
          return
        }
        response.writeHead(200, { "content-type": "application/json", "cache-control": "no-cache" }).end(request.method === "HEAD" ? undefined : body)
      })
    },
  }
}
