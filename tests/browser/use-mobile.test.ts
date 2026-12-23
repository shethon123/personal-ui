import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

describe("useIsMobile", () => {
  it("switches the sidebar at 768px, in both directions", async ({ expect }) => {
    const page = await catalog.open("reference-dashboard", { viewport: { width: 767, height: 800 } })
    const desktop = page.locator("[data-slot=sidebar-container]")
    await page.getByRole("button", { name: "Toggle Sidebar" }).first().waitFor()
    expect(await desktop.count()).toBe(0)
    await page.setViewportSize({ width: 768, height: 800 })
    await desktop.waitFor()
    await page.setViewportSize({ width: 767, height: 800 })
    await desktop.waitFor({ state: "detached" })
  })
})
