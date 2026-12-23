/**
 * Headless Chromium for the behaviour tests. playwright-core comes from starters/electron/node_modules, as in
 * scripts/qa-previews.mjs. Needs `pnpm install` there and a Chromium that Playwright can find
 * (`npx playwright-core install chromium-headless-shell`). The dev server is started once, in server.ts.
 */
import { createRequire } from "node:module"
import { inject } from "vitest"

const require = createRequire(new URL("../../starters/electron/package.json", import.meta.url))
export const launch = () => require("playwright-core").chromium.launch()

export async function openCatalog() {
  const browser = await launch()
  return {
    /** Opens a hash route in a fresh context, for example `dashboard-01` or `preview/data-table`. */
    async open(hash: string, context: Record<string, unknown> = {}) {
      const page = await (await browser.newContext({ viewport: { width: 1300, height: 1000 }, ...context })).newPage()
      page.setDefaultTimeout(5_000)
      await page.goto(`${inject("catalogUrl")}/#${hash}`, { timeout: 20_000 })
      return page
    },
    close: () => browser.close(),
  }
}
