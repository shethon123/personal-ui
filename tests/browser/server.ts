/** One Vite dev server for all the browser tests. */
import { createServer } from "vite"
import type { TestProject } from "vitest/node"

import { launch } from "./browser.ts"

declare module "vitest" {
  interface ProvidedContext {
    catalogUrl: string
  }
}

export default async function setup({ provide }: TestProject) {
  const server = await createServer({ server: { port: 0, host: "127.0.0.1" }, logLevel: "error" })
  await server.listen()
  const url = `http://127.0.0.1:${(server.httpServer!.address() as { port: number }).port}`
  provide("catalogUrl", url)
  // With a cold cache Vite bundles the dependencies on the first visit, then reloads the page. Do that before the tests.
  const browser = await launch()
  const page = await browser.newPage()
  for (const hash of ["dashboard-01", "/catalog/items/button", "desktop-01", "forms-01"]) {
    await page.goto(`${url}/#${hash}`, { timeout: 60_000 })
    await page.waitForFunction(() => document.querySelector("#root button"), null, { timeout: 60_000 })
    await page.waitForLoadState("networkidle")
  }
  await browser.close()
  return () => server.close()
}
