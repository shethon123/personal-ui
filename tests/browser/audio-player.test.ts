/** Every way playback stops must reach `onPlayingChange`, or the host believes audio is still playing. */
import { afterAll, beforeAll, describe, it } from "vitest"

import { openCatalog } from "./browser.ts"
import { log, mount, set, type Page } from "./fixtures/harness.ts"

let catalog: Awaited<ReturnType<typeof openCatalog>>
beforeAll(async () => {
  catalog = await openCatalog()
})
afterAll(() => catalog?.close())

const player = (props: Record<string, unknown> = {}) => mount(catalog, "audio", { src: "silence", record: ["onPlayingChange"], ...props })
const reports = async (page: Page) => (await log(page)).map((args) => args[0])
const play = async (page: Page) => {
  await page.getByRole("button", { name: "Play" }).click()
  await page.getByRole("button", { name: "Pause" }).waitFor()
  await page.waitForTimeout(200)
}

describe.concurrent("audio-player onPlayingChange", () => {
  it("says nothing before play, then reports play and pause once each", async ({ expect }) => {
    const page = await player()
    expect(await reports(page)).toEqual([])
    await play(page)
    await page.getByRole("button", { name: "Pause" }).click()
    await expect.poll(() => reports(page)).toEqual([true, false])
  })

  for (const [what, next] of [["the source changes", { src: "/other.wav" }], ["the source goes away", { src: null }], ["it is suspended", { suspended: "Saving" }]] as const) {
    it(`reports the stop when ${what}`, async ({ expect }) => {
      const page = await player()
      await play(page)
      await set(page, next)
      await expect.poll(() => reports(page), { timeout: 2000 }).toEqual([true, false])
    })
  }

  it("reports the stop when the audio fails to load", async ({ expect }) => {
    const page = await player({ src: "/missing-audio.mp3" })
    await page.getByRole("button", { name: "Play" }).click()
    await page.getByText("This audio could not be played").waitFor()
    await page.waitForTimeout(200)
    expect((await reports(page)).at(-1) ?? false).toBe(false)
  })

  it("reports the stop when an error interrupts playback", async ({ expect }) => {
    const page = await player()
    await play(page)
    await page.locator("#harness audio").dispatchEvent("error")
    await expect.poll(() => reports(page), { timeout: 2000 }).toEqual([true, false])
  })

  it("reports the stop when play() is rejected after playback was announced", async ({ expect }) => {
    const page = await player()
    await page.evaluate(() => {
      HTMLMediaElement.prototype.play = function () {
        this.dispatchEvent(new Event("play"))
        return new Promise((_, reject) => setTimeout(() => reject(new DOMException("no", "NotSupportedError")), 100))
      }
    })
    await page.getByRole("button", { name: "Play" }).click()
    await page.getByText("This audio could not be played").waitFor()
    await expect.poll(() => reports(page), { timeout: 2000 }).toEqual([true, false])
  })

  it("reports the stop when the player is removed", async ({ expect }) => {
    const page = await player()
    await play(page)
    await page.evaluate(() => (window as Page).harness.unmount())
    await expect.poll(() => reports(page), { timeout: 2000 }).toEqual([true, false])
  })

  it("releases the audio when the player is removed", async ({ expect }) => {
    const page = await player()
    await play(page)
    const audio = await page.locator("#harness audio").elementHandle()
    await page.evaluate(() => (window as Page).harness.unmount())
    expect(await audio.evaluate((a: HTMLAudioElement) => a.getAttribute("src"))).toBe(null)
  })
})
