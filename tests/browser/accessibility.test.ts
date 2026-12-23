import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const preview = (id: string) => `preview/${id}?state=default&theme=light&density=comfortable`

describe.concurrent("command palette title", () => {
  it("is in the page only while the palette is open, and names it", async ({ expect }) => {
    const page = await catalog.open("desktop-01")
    await page.getByRole("button", { name: /Commands/ }).waitFor()
    expect(await page.locator("[data-slot=dialog-title]").count()).toBe(0)
    await page.keyboard.press("Control+k")
    await page.getByRole("dialog", { name: "Command palette" }).waitFor()
    expect(await page.locator("[role=dialog] [data-slot=dialog-title]").count()).toBe(1)
  })
})

describe.concurrent("markup", () => {
  it("keeps every term and value of the metric strip in a direct group of the list", async ({ expect }) => {
    const page = await catalog.open(preview("metric-strip"))
    await page.locator("dl dt").first().waitFor()
    const orphans = await page.locator("dl :is(dt, dd)").evaluateAll((els: Element[]) => els.filter((e) => e.parentElement?.tagName !== "DL" && e.parentElement?.parentElement?.tagName !== "DL").length)
    expect(orphans).toBe(0)
  })

  it("puts no control inside an option in the master-detail demo", async ({ expect }) => {
    const page = await catalog.open(preview("master-detail-01"))
    const files = page.getByRole("list", { name: "Files" }).getByRole("button")
    await files.nth(1).click()
    expect(await files.nth(1).getAttribute("aria-current")).toBe("true")
    expect(await page.locator("[role=option] button").count()).toBe(0)
  })
})

describe.concurrent("copy button", () => {
  const withClipboard = async (works: boolean) => {
    const page = await catalog.open("checkpoint")
    await page.context().addInitScript((ok: boolean) => {
      Object.defineProperty(navigator, "clipboard", { value: { writeText: () => (ok ? Promise.resolve() : Promise.reject(new DOMException("denied", "NotAllowedError"))) } })
    }, works)
    const errors: string[] = []
    page.on("pageerror", (e: Error) => errors.push(e.message))
    await page.goto(`${page.url().split("#")[0]}?copy#${preview("code-viewer")}`)
    await page.getByRole("button", { name: "Copy code" }).click()
    return { page, errors }
  }

  it("says so when the clipboard refuses, instead of failing silently", async ({ expect }) => {
    const { page, errors } = await withClipboard(false)
    await page.getByRole("status").getByText("Could not copy").waitFor({ state: "attached" })
    await page.getByRole("button", { name: "Could not copy" }).waitFor()
    expect(errors).toEqual([])
  })

  it("confirms a copy", async () => {
    const { page } = await withClipboard(true)
    await page.getByRole("button", { name: "Copied" }).waitFor()
  })
})
