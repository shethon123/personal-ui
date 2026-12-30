import { afterAll, beforeAll, describe, expect, inject, it } from "vitest"

import { launch } from "./browser.ts"

/* eslint-disable @typescript-eslint/no-explicit-any -- playwright-core is borrowed without types */
let browser: any
beforeAll(async () => {
  browser = await launch()
  // Vite bundles what this page imports on its first visit, then reloads it. Do that before the tests.
  const page = await browser.newPage()
  await page.goto(`${inject("catalogUrl")}/tests/browser/primitives-page/index.html`, { timeout: 60_000 })
  await page.getByTestId("unchecked").waitFor({ timeout: 60_000 })
  await page.waitForLoadState("networkidle")
  await page.close()
})
afterAll(() => browser?.close())

async function open({ dark = false, width = 900, height = 900 } = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" })).newPage()
  page.setDefaultTimeout(5_000)
  await page.goto(`${inject("catalogUrl")}/tests/browser/primitives-page/index.html`, { timeout: 30_000 })
  await page.getByTestId("unchecked").waitFor({ timeout: 30_000 })
  if (dark) await page.evaluate(() => document.documentElement.classList.add("dark"))
  return page
}
const look = (locator: any) =>
  locator.evaluate((el: Element) => {
    const s = getComputedStyle(el)
    return { background: s.backgroundColor, color: s.color, border: s.borderTopColor, opacity: s.opacity, decoration: s.textDecorationLine, translate: s.translate }
  })
/** The look with the pointer elsewhere, on it, and held down on it. Colours change over time, so transitions are off. */
async function states(page: any, id: string) {
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important }" })
  const target = page.getByTestId(id)
  await page.mouse.move(0, 0)
  const rest = await look(target)
  const box = await target.boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  const hover = await look(target)
  await page.mouse.down()
  const press = await look(target)
  await page.mouse.up()
  await page.keyboard.press("Escape")
  return { rest, hover, press }
}

describe.each([false, true])("button, dark %s", (dark) => {
  it.each(["default", "outline", "secondary", "ghost", "destructive", "link"])("%s: both disabled kinds look alike and do not react", async (variant) => {
    const page = await open({ dark })
    const enabled = await states(page, `${variant}-on`)
    expect(enabled.hover).not.toEqual(enabled.rest)
    expect(enabled.press.translate).not.toBe(enabled.rest.translate)
    const native = await states(page, `${variant}-native`)
    const focusable = await states(page, `${variant}-focusable`)
    expect(focusable.rest).toEqual(native.rest)
    expect(native.rest.opacity).toBe("0.5")
    for (const s of [native, focusable]) expect([s.hover, s.press]).toEqual([s.rest, s.rest])
    await page.context().close()
  })

  it.each(["tip", "menu", "link-disabled", "toolbar"])("disabled through another element: %s", async (id) => {
    const page = await open({ dark })
    const s = await states(page, id)
    expect(s.rest.opacity).toBe("0.5")
    expect([s.hover, s.press]).toEqual([s.rest, s.rest])
    await page.context().close()
  })
})

describe("button behaviour", () => {
  it("keeps the tooltip and focus of a focusable disabled button, and does nothing when activated", async () => {
    const page = await open()
    await page.getByTestId("tip").hover()
    await expect.poll(() => page.getByText("Nothing to save").isVisible()).toBe(true)
    const button = page.getByTestId("default-focusable")
    await button.focus()
    await page.keyboard.press("Enter")
    await button.click({ force: true })
    expect(await page.getByTestId("clicks").textContent()).toBe("0")
    expect(await button.evaluate((el: Element) => el === document.activeElement)).toBe(true)
    await page.context().close()
  })

  it("lets an app's own hover class win while enabled", async () => {
    const page = await open()
    const own = await states(page, "own-hover")
    expect(own.hover.background).toBe((await look(page.getByTestId("default-on"))).background)
    await page.context().close()
  })
})

describe.each([false, true])("checkbox, dark %s", (dark) => {
  it("tells unchecked, mixed and checked apart by shape and fill", async () => {
    const page = await open({ dark })
    await page.addStyleTag({ content: "* { transition: none !important }" })
    const icons = (id: string) => page.getByTestId(id).evaluate((el: Element) => [...el.querySelectorAll("svg")].filter((svg) => getComputedStyle(svg).display !== "none").map((svg) => /lucide-(check|minus)/.exec(svg.getAttribute("class")!)![1]))
    expect([await icons("unchecked"), await icons("mixed"), await icons("checked")]).toEqual([[], ["minus"], ["check"]])
    const checked = await look(page.getByTestId("checked"))
    for (const id of ["mixed", "mixed-card", "mixed-disabled"]) expect(await look(page.getByTestId(id)), id).toMatchObject({ background: checked.background, border: checked.border, color: checked.color })
    expect((await look(page.getByTestId("mixed-invalid"))).border).toBe((await look(page.getByTestId("checked-invalid"))).border)
    // Focused inside a field label, a mixed box keeps its filled border like a checked one.
    await page.getByTestId("mixed-disabled").evaluate((el: Element) => (el as HTMLElement).blur())
    await page.getByTestId("checked-invalid").focus()
    await page.keyboard.press("Tab")
    expect(await page.getByTestId("mixed-card").evaluate((el: Element) => el.matches(":focus-visible"))).toBe(true)
    expect((await look(page.getByTestId("mixed-card"))).border).toBe(checked.border)
    expect(await page.getByTestId("mixed-disabled").evaluate((el: Element) => [getComputedStyle(el).opacity, getComputedStyle(el).cursor]), "a disabled box is dimmed").toEqual(["0.5", "not-allowed"])
    await page.context().close()
  })

  it("is mixed for assistive technology, and Space leaves that state", async () => {
    const page = await open({ dark })
    const box = page.getByTestId("mixed")
    expect(await box.getAttribute("aria-checked")).toBe("mixed")
    await box.focus()
    await page.keyboard.press("Space")
    await expect.poll(() => box.getAttribute("aria-checked")).toBe("true")
    await page.keyboard.press("Space")
    await expect.poll(() => box.getAttribute("aria-checked")).toBe("false")
    await page.context().close()
  })
})

describe("command list", () => {
  it.each([420, 480, 900])("keeps the palette inside a 720x%i window and scrolls the list", async (height) => {
    const page = await open({ width: 720, height })
    await page.getByRole("button", { name: "Open palette" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.waitFor()
    await page.waitForTimeout(200)
    const box = await dialog.boundingBox()
    expect(box.y).toBeGreaterThanOrEqual(0)
    expect(box.y + box.height).toBeLessThanOrEqual(height)
    const list = await dialog.locator('[data-slot="command-list"]').evaluate((el: Element) => ({ client: el.clientHeight, scroll: el.scrollHeight }))
    expect(list.scroll).toBeGreaterThan(list.client)
    // Where there is room, the list is as tall as before.
    if (height === 900) expect(list.client).toBe(288)
    // The last command is reachable with the keyboard.
    await page.keyboard.press("End")
    await expect.poll(() => dialog.getByRole("option", { name: "Command number 29" }).getAttribute("aria-selected")).toBe("true")
    await page.context().close()
  })
})
