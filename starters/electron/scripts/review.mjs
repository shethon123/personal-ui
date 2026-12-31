#!/usr/bin/env node
/**
 * review: takes a picture of every screen in tests/screens.json and measures it. No AI and no judgement: the same app gives
 * the same result. How usable the screens are is a separate question, for the usability-review skill.
 *
 *   pnpm run review                                    this app
 *   node scripts/review.mjs <app folder> [--screens <file>] [--out <folder>] [--only <id,id>]
 *                          [--views <id|WxH:theme[:density],...>] [--baseline <folder>]
 *
 * --views takes ids from screens.json or sizes such as 1920x1080:light and 720x480:dark:compact. --only and --views make a
 * partial run, which the report says. --baseline compares with the pictures in that folder instead of those of the last run;
 * it is only read, and every picture of this run is written to --out, so to start one, copy out/review somewhere.
 *
 * A screen may list "inView": texts that must be on the screen as it is, without scrolling. The steps "hover" and "focus"
 * take a role and a name, like "click". End with a "see" of what they show: a tooltip comes late.
 * It opens the app's browser version (vite.config.ts) on its sample data, with a fixed clock, so nothing real is read or
 * changed. Writes report.md, results.json and the pictures to out/review, which git ignores and packaging leaves out.
 * Exits with 1 when something measurable is wrong and 2 when it could not run.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const require = createRequire(import.meta.url)
const NOW = new Date("2026-03-10T14:30:00Z")
const STEPS = { click: 2, fill: 2, press: 1, see: 1, hover: 2, focus: 2 }
const CHECKS = ["contrast and names", "keyboard"]
/** Playwright waits this long for each step. */
const PATIENCE = 15_000

/** What is wrong with a screens file, in words. */
export function screensProblems(config) {
  const problems = []
  const unique = (list, what) => {
    if (!Array.isArray(list) || !list.length) return problems.push(`"${what}" must be a list with at least one entry`)
    const seen = new Set()
    for (const { id } of list) {
      if (!/^[a-z0-9-]+$/.test(id ?? "")) problems.push(`${what}: id "${id}" must be lowercase letters, digits and dashes`)
      if (seen.has(id)) problems.push(`${what}: id "${id}" is used twice`)
      seen.add(id)
    }
  }
  unique(config.views, "views")
  unique(config.screens, "screens")
  for (const v of config.views ?? []) if (!(v.width > 0 && v.height > 0)) problems.push(`view "${v.id}" needs a width and a height`)
  for (const s of config.screens ?? []) {
    if (!s.task) problems.push(`screen "${s.id}" needs a "task": what people come here to do`)
    if (!s.see) problems.push(`screen "${s.id}" needs a "see": text that shows it has loaded`)
    for (const [verb, ...rest] of s.steps ?? []) if (STEPS[verb] !== rest.length) problems.push(`screen "${s.id}": step ${JSON.stringify([verb, ...rest])} is not one of ["click", role, name], ["fill", label, text], ["press", key], ["see", text], ["hover", role, name], ["focus", role, name]`)
    if (s.inView !== undefined && !(Array.isArray(s.inView) && s.inView.every((text) => typeof text === "string" && text.trim()))) problems.push(`screen "${s.id}": "inView" must be a list of texts`)
    for (const [check, why] of Object.entries(s.skip ?? {})) if (!CHECKS.includes(check) || !why) problems.push(`screen "${s.id}": "skip" takes ${CHECKS.map((c) => `"${c}"`).join(" or ")}, with the reason`)
  }
  return problems
}

/** Runs in the page: helpers the checks share, kept on window. */
function installHelpers() {
  const CONTROLS = "button, a[href], input:not([type=hidden]), select, textarea, [tabindex], [role=button], [role=tab], [role=menuitem], [role=option]"
  /** 1 by 1 pixel: text that is only for screen readers. A divider that can be dragged is thin one way only. */
  const dot = (el) => Math.max(el.getBoundingClientRect().width, el.getBoundingClientRect().height) <= 2
  const shown = (el) => {
    const { width, height } = el.getBoundingClientRect()
    if (!width || !height || dot(el) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || el.closest("[inert], [aria-hidden=true]")) return false
    for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflow === "hidden" && dot(p)) return false
    return true
  }
  /** An open dialog is all people can use, so only that is checked. */
  const scope = () => [...document.querySelectorAll("[role=dialog], [role=alertdialog]")].filter(shown).at(-1) ?? document.body
  const describe = (el) => {
    const label = el.getAttribute("aria-label") || el.labels?.[0]?.textContent || el.textContent || el.getAttribute("placeholder") || ""
    return `${el.getAttribute("role") ?? el.tagName.toLowerCase()} "${label.trim().replace(/\s+/g, " ").slice(0, 60)}"`
  }
  /** The part of a box that can be seen, now or after scrolling, and what cuts the rest off. */
  const visiblePart = (el, box = el.getBoundingClientRect()) => {
    const part = { left: box.left, right: box.right, top: box.top, bottom: box.bottom }
    let cutBy = null
    let scrolls = false
    for (let p = el; p && getComputedStyle(p).position !== "fixed"; ) {
      p = p.parentElement
      if (!p) break
      const style = getComputedStyle(p)
      const b = p.getBoundingClientRect()
      for (const [overflow, low, high] of [[style.overflowX, "left", "right"], [style.overflowY, "top", "bottom"]]) {
        if (overflow === "visible" || p === document.documentElement || p === document.body) continue
        if (part[low] < b[low] - 1 || part[high] > b[high] + 1) {
          if (overflow === "hidden" || overflow === "clip") cutBy ??= describe(p).slice(0, 50)
          else scrolls = true
        }
        part[low] = Math.max(part[low], b[low])
        part[high] = Math.min(part[high], b[high])
      }
    }
    if (!cutBy && !scrolls && (part.left < -1 || part.top < -1 || part.right > innerWidth + 1 || part.bottom > innerHeight + 1)) cutBy = "the window"
    return { ...part, cutBy, inSight: part.right > part.left && part.bottom > part.top && part.left < innerWidth && part.top < innerHeight && part.right > 0 && part.bottom > 0 }
  }
  window.__review = { CONTROLS, shown, scope, describe, visiblePart }
}

/** Runs in the page: what sticks out, is cut off, shortened, covered or printed over something else. */
function measureLayout() {
  const { CONTROLS, shown, scope, describe, visiblePart } = window.__review
  /** Fixed and sticky parts lie over what scrolls under them. That is their purpose. */
  const floats = (el) => {
    for (let p = el; p && p !== scope(); p = p.parentElement) if (["fixed", "sticky"].includes(getComputedStyle(p).position)) return true
    return false
  }
  const found = []
  const page = document.documentElement
  if (page.scrollWidth > innerWidth + 1) found.push(["window scrolls", "problem", `the whole window scrolls sideways by ${page.scrollWidth - innerWidth}px`])
  if (page.scrollHeight > innerHeight + 1) found.push(["window scrolls", "problem", `the whole window scrolls down by ${page.scrollHeight - innerHeight}px; only the page area should`])
  for (const el of scope().querySelectorAll(CONTROLS)) {
    if (!shown(el)) continue
    const part = visiblePart(el)
    if (part.cutBy) found.push(["cut off", "problem", `${describe(el)} is cut off by ${part.cutBy}`])
    else if (part.inSight) {
      const at = document.elementFromPoint((part.left + part.right) / 2, (part.top + part.bottom) / 2)
      if (at && !el.contains(at) && !at.contains(el) && !el.labels?.[0]?.contains(at)) found.push(["covered", "problem", `${describe(el)} is covered by ${describe(at)}`])
    }
  }
  const texts = []
  for (const el of scope().querySelectorAll("*")) {
    const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())
    if (!own.length || !shown(el) || el.closest("textarea, .xterm")) continue
    const style = getComputedStyle(el)
    const hides = (o) => o === "hidden" || o === "clip"
    if ((hides(style.overflowX) && el.scrollWidth > el.clientWidth + 1) || (hides(style.overflowY) && el.scrollHeight > el.clientHeight + 1)) {
      found.push(["shortened text", "look", `${describe(el)} does not fit; is the rest available somewhere?`])
      continue
    }
    const range = document.createRange()
    range.setStartBefore(own[0])
    range.setEndAfter(own.at(-1))
    const part = visiblePart(el, range.getBoundingClientRect())
    if (part.inSight && el instanceof HTMLElement && !floats(el)) texts.push({ el, lines: [...range.getClientRects()].map((r) => ({ left: Math.max(r.left, part.left), right: Math.min(r.right, part.right), top: Math.max(r.top, part.top), bottom: Math.min(r.bottom, part.bottom) })) })
    const control = el.closest(CONTROLS)
    if (!part.cutBy || (control && visiblePart(control).cutBy)) continue // a control that is cut off is reported once
    const shortened = getComputedStyle(el.parentElement).textOverflow === "ellipsis"
    found.push(shortened ? ["shortened text", "look", `${describe(el)} does not fit; is the rest available somewhere?`] : ["cut off", "problem", `the text ${describe(el)} is cut off by ${part.cutBy}`])
  }
  const collide = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > Math.min(a.bottom - a.top, b.bottom - b.top) / 2
  texts.forEach((a, i) => {
    const over = texts.slice(i + 1).find((b) => !a.el.contains(b.el) && !b.el.contains(a.el) && a.lines.some((x) => b.lines.some((y) => collide(x, y))))
    if (over) found.push(["overlapping text", "problem", `${describe(a.el)} is printed over ${describe(over.el)}`])
  })
  return found
}

/** Runs in the page: why the first of these elements that is wholly in view is not, or null when one is. */
function whyNotInView(elements) {
  const { shown, visiblePart } = window.__review
  const reasons = elements.filter(shown).map((el) => {
    const box = el.getBoundingClientRect()
    const part = visiblePart(el)
    if (part.cutBy) return `it is cut off by ${part.cutBy}`
    if (part.left > box.left + 1 || part.top > box.top + 1 || part.right < box.right - 1 || part.bottom < box.bottom - 1) return "it is scrolled out of sight"
    if (box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) return "it is outside the window"
    const style = getComputedStyle(el)
    return ["hidden", "clip"].includes(style.overflowX) && el.scrollWidth > el.clientWidth + 1 ? "it does not fit" : null
  })
  return !reasons.length ? "it is not on the screen" : reasons.includes(null) ? null : reasons[0]
}

/** A screen's "inView" texts. A text that is something's whole text counts before one that only contains it. */
async function checkInView(page, texts) {
  const found = []
  for (const text of texts) {
    const matches = (exact) => page.getByText(text, { exact }).filter({ visible: true }).elementHandles()
    let elements = await matches(true)
    if (!elements.length) elements = await matches(false)
    const why = await page.evaluate(whyNotInView, elements)
    if (why) found.push(["in view", "problem", `"${text}" is not in view: ${why}`])
  }
  return found
}

/** Runs in the page: lists what Tab should reach. */
function startKeyboard() {
  const { CONTROLS, shown, scope } = window.__review
  const root = scope()
  const list = [...root.querySelectorAll(CONTROLS)].filter((el) => el.tabIndex >= 0 && !el.disabled && shown(el))
  // Tab stops once per radio group, at the chosen one or the first.
  const stops = list.filter((el) => el.type !== "radio" || el.checked || !list.some((o) => o.type === "radio" && o.name === el.name && (o.checked || list.indexOf(o) < list.indexOf(el))))
  const look = (el) => {
    const parts = [el, el.parentElement, el.parentElement?.parentElement, ...(el.getBoundingClientRect().width <= 2 ? [el.previousElementSibling, el.nextElementSibling] : [])]
    return JSON.stringify(parts.map((p) => p && ["outline", "boxShadow", "borderColor", "backgroundColor", "color", "textDecorationLine"].map((k) => getComputedStyle(p)[k])))
  }
  Object.assign(window.__review, { stops, look, last: null })
  return stops.length
}
/** Runs in the page after each Tab: where the focus is, and whether the one before it had looked any different with it. */
function readFocus() {
  const r = window.__review
  // A text field shows its cursor, which is enough.
  const plain = r.last && !r.last.el.matches("input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit]), textarea, [contenteditable]") && r.look(r.last.el) === r.last.look ? r.describe(r.last.el) : null
  const el = document.activeElement
  const at = r.stops.indexOf(el)
  r.last = el && el !== document.body ? { el, look: r.look(el) } : null
  return { at, plain, outOfSight: r.last && !r.visiblePart(el).inSight ? r.describe(el) : null }
}

async function checkKeyboard(page) {
  const found = []
  const count = await page.evaluate(startKeyboard)
  const reached = new Set()
  const read = async () => {
    const { at, plain, outOfSight } = await page.evaluate(readFocus)
    if (plain) found.push(["keyboard", "problem", `${plain} looks the same with the focus as without`])
    if (outOfSight) found.push(["keyboard", "problem", `${outOfSight} gets the focus out of sight`])
    return at
  }
  for (let i = 0; i < count * 2 + 5; i++) {
    await page.keyboard.press("Tab")
    const at = await read()
    if (reached.has(at) && reached.size >= count) break
    if (at >= 0) reached.add(at)
  }
  await page.evaluate(() => document.activeElement?.blur())
  await read()
  const missed = await page.evaluate((seen) => window.__review.stops.filter((_, i) => !seen.includes(i)).map(window.__review.describe), [...reached])
  return [...found, ...missed.map((m) => ["keyboard", "problem", `Tab never reaches ${m}`])]
}

async function checkAxe(page, axe) {
  await page.evaluate(axe)
  const { violations, unsure } = await page.evaluate(async () => {
    const result = await window.axe.run(window.__review.scope() === document.body ? document : window.__review.scope(), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations", "incomplete"] })
    const flat = (rules) => rules.flatMap((rule) => rule.nodes.map((node) => {
      const el = document.querySelector(node.target.flat().at(-1))
      const data = node.any[0]?.data
      const measured = data?.contrastRatio ? ` (${data.contrastRatio}:1, needs ${data.expectedContrastRatio})` : data?.width !== undefined ? ` (${Math.round(data.width)} by ${Math.round(data.height)}px)` : ""
      return { rule: rule.id, text: `${rule.help}: ${el ? window.__review.describe(el) : node.target.join(" ")}${measured}` }
    }))
    return { violations: flat(result.violations), unsure: result.incomplete.map(({ id, help }) => ({ rule: id, help })) }
  })
  return [...violations.map((v) => [`axe: ${v.rule}`, "problem", v.text]), ...unsure.map((u) => [`axe: ${u.rule}`, "look", `a program could not decide this everywhere: ${u.help}`])]
}

/** Two pictures in a row that are the same: loading and transitions are over. */
async function steadyPicture(page) {
  let before = null
  for (let i = 0; i < 12; i++) {
    const now = await page.screenshot({ animations: "disabled" })
    if (before?.equals(now)) return { picture: now, steady: true }
    before = now
    await page.waitForTimeout(250)
  }
  return { picture: before, steady: false }
}

async function visit(browser, base, screen, view, axe) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, colorScheme: view.theme === "dark" ? "dark" : "light", reducedMotion: "reduce", locale: "en-US", timezoneId: "UTC" })
  const page = await context.newPage()
  page.setDefaultTimeout(PATIENCE)
  const found = []
  page.on("console", (m) => m.type() === "error" && found.push(["error", "problem", `console: ${m.text().split("\n")[0].slice(0, 200)}`]))
  page.on("pageerror", (e) => found.push(["error", "problem", `the page threw: ${String(e).split("\n")[0].slice(0, 200)}`]))
  const origin = new URL(base).origin
  page.on("request", (r) => /^https?:/.test(r.url()) && !r.url().startsWith(origin) && found.push(["network", "problem", `contacts ${new URL(r.url()).host}`]))
  try {
    await page.clock.setFixedTime(NOW)
    await page.addInitScript((v) => {
      localStorage.setItem("theme", v.theme ?? "light")
      localStorage.setItem("density", v.density ?? "comfortable")
      let seed = 1
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    }, view)
    const see = (text) => page.getByText(text).filter({ visible: true }).first().waitFor()
    const control = (role, name) => page.getByRole(role, { name: startsWith(name) }).filter({ visible: true }).first()
    const hovering = screen.steps?.findLast(([verb]) => verb !== "see")?.[0] === "hover"
    let reached = true
    try {
      await page.goto(new URL(screen.open ?? "", base).href)
      for (const [verb, a, b] of screen.steps ?? []) {
        if (verb === "click") await control(a, b).click()
        else if (verb === "hover") await control(a, b).hover()
        else if (verb === "focus") {
          await page.keyboard.press("Shift") // after a click, focus would otherwise not count as the keyboard's
          await control(a, b).focus()
        }
        else if (verb === "fill") await page.getByLabel(a, { exact: true }).filter({ visible: true }).first().fill(b)
        else if (verb === "press") await page.keyboard.press(a)
        else await see(a)
      }
      await see(screen.see)
      if (!hovering) await page.mouse.move(0, 0) // so that nothing looks hovered, unless the picture is of a hover
    } catch (e) {
      reached = false
      found.push(["not reached", "problem", `this screen could not be opened: ${e.message.split("\n").filter((l, i) => i === 0 || l.includes("waiting for")).slice(0, 2).join(" ").replace(/\x1b\[\d+m/g, "").slice(0, 240)}`])
    }
    const { picture, steady } = await steadyPicture(page)
    if (!steady) found.push(["keeps moving", "look", "the picture keeps changing, so it can differ between runs"])
    if (reached) {
      await page.addStyleTag({ content: "*, ::before, ::after { transition: none !important; animation: none !important }" })
      await page.evaluate(installHelpers)
      found.push(...(await page.evaluate(measureLayout)))
      found.push(...(await checkInView(page, screen.inView ?? [])))
      if (!screen.skip?.["contrast and names"]) found.push(...(await checkAxe(page, axe)))
      if (hovering) await page.mouse.move(0, 0)
      if (!screen.skip?.keyboard) found.push(...(await checkKeyboard(page)))
    }
    return { picture, found }
  } finally {
    await context.close()
  }
}

/** A control whose name is `text` or begins with it: a card is often named by everything written on it. */
const startsWith = (text) => new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?!\\w)`)

/** Whether people could see a difference. Two drawings of the same page can differ by a shade that nobody can see. */
async function looksDifferent(page, before, after) {
  return page.evaluate(async (pictures) => {
    const [a, b] = await Promise.all(pictures.map(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d")
      canvas.drawImage(image, 0, 0)
      return canvas.getImageData(0, 0, image.width, image.height)
    }))
    return a.width !== b.width || a.height !== b.height || a.data.some((value, i) => Math.abs(value - b.data[i]) > 8)
  }, [before.toString("base64"), after.toString("base64")])
}

const fileOf = ({ screen, view }) => `${screen.id}.${view.id}.png`

/** The views that `spec` ("--views") names: ids from the screens file, or WxH:theme[:density]. */
export function selectViews(views, spec) {
  const chosen = new Map()
  const problems = []
  for (const word of spec.split(",")) {
    const [, width, height, theme, density] = word.match(/^([1-9]\d*)x([1-9]\d*):(light|dark)(?::(comfortable|compact))?$/) ?? []
    const view = views.find((v) => v.id === word) ?? (width && { id: [`${width}x${height}`, theme, density].filter(Boolean).join("-"), width: Number(width), height: Number(height), theme, ...(density && { density }) })
    if (view) chosen.set(view.id, view)
    else problems.push(`--views: there is no view "${word}"; use ${views.map((v) => v.id).join(", ")} or WxH:light|dark[:comfortable|compact]`)
  }
  return { views: [...chosen.values()], problems }
}

/**
 * Opens every screen in every view. `base` is where the app is served; `out` may hold the pictures of the last run. With
 * `baseline`, the pictures are compared with the ones there instead.
 */
export async function reviewScreens({ base, config, only, out, baseline }) {
  const { chromium } = require("playwright-core")
  const axe = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8")
  const jobs = config.screens.filter((s) => !only || only.includes(s.id)).flatMap((screen) => config.views.map((view) => ({ screen, view })))
  const browser = await chromium.launch()
  try {
    // The first visit makes Vite prepare the app's packages; nothing is measured until that is done.
    const page = await browser.newPage()
    await page.goto(base, { timeout: 90_000 })
    await page.locator("#root > *").first().waitFor({ timeout: 90_000 })
    await page.close()
    const next = jobs.values()
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (const job of next) Object.assign(job, await visit(browser, base, job.screen, job.view, axe))
    }))
    const blank = await browser.newPage()
    for (const job of jobs) {
      const last = join(baseline ?? out, fileOf(job))
      job.state = !existsSync(last) ? "new" : (await looksDifferent(blank, readFileSync(last), job.picture)) ? "changed" : "same"
    }
  } finally {
    await browser.close()
  }
  return jobs
}

/** The same finding in several places is one finding. */
export function groupFindings(jobs) {
  const groups = new Map()
  for (const { screen, view, found } of jobs)
    for (const [check, level, text] of found) {
      const key = `${check}\n${level}\n${text}`
      const group = groups.get(key) ?? { check, level, text, where: [] }
      const place = `${screen.id} (${view.id})`
      if (!group.where.includes(place)) group.where.push(place)
      groups.set(key, group)
    }
  return [...groups.values()].sort((a, b) => a.check.localeCompare(b.check) || b.where.length - a.where.length || a.text.localeCompare(b.text))
}

export function formatReport({ name, config, pictures, findings, baseline, partial }) {
  const list = (level) => findings.filter((f) => f.level === level).map((f) => `- **${f.check}**: ${f.text.replace(/[<>|]/g, " ")}\n  ${f.where.slice(0, 6).join(", ")}${f.where.length > 6 ? ` and ${f.where.length - 6} more` : ""}`).join("\n") || "None."
  const screens = config.screens.filter((s) => pictures.some((p) => p.screen === s.id))
  const count = (level) => findings.filter((f) => f.level === level).length
  const skipped = screens.flatMap((s) => Object.entries(s.skip ?? {}).map(([check, why]) => `- ${s.id}, ${check}: ${why}`))
  const differ = pictures.filter((p) => p.state !== "same").map((p) => `- ${p.state}: ${p.file}`)
  return `# Screen checks: ${name}
${partial ? `\n**Partial run** (\`${partial}\`): only some screens or views were checked, so this is not a full verification.\n` : ""}
${pictures.length} pictures of ${screens.length} screens in ${config.views.length} views. ${count("problem")} problems, ${count("look")} to look at.
Measured by \`scripts/review.mjs\`; nothing here is an opinion.

## New and changed pictures

Compared with ${baseline ? `the baseline \`${baseline}\`` : "the last run"}.

${differ.join("\n") || "None."}

## Problems

${list("problem")}

## To look at

${list("look")}

## Not checked

- How clear, useful or pleasant the screens are: that is the usability review.
- The contrast of lines and fills that show a control or its state (3:1), and of text while the pointer is on it.
- Native windows, menus and files, and real data: the e2e tests.
${skipped.join("\n")}

## Pictures

${screens.map((s) => `### ${s.id}\n\n${s.task}\n\n${pictures.filter((p) => p.screen === s.id).map((p) => `${p.view} (${p.state}):\n\n<img src="${p.file}" alt="${s.id}, ${p.view}" width="${Math.min(720, config.views.find((v) => v.id === p.view).width)}">`).join("\n\n")}`).join("\n\n")}
`
}

/** Writes the pictures and the report. Without a baseline, a picture that looks the same is left as it was. */
export function writeResults({ out, name, config, jobs, baseline, partial }) {
  mkdirSync(out, { recursive: true })
  const pictures = jobs.map((job) => {
    if (baseline || job.state !== "same") writeFileSync(join(out, fileOf(job)), job.picture)
    return { screen: job.screen.id, view: job.view.id, file: fileOf(job), state: job.state }
  })
  const findings = groupFindings(jobs)
  writeFileSync(join(out, "results.json"), `${JSON.stringify({ name, partial, baseline, pictures, findings }, null, 1)}\n`)
  writeFileSync(join(out, "report.md"), formatReport({ name, config, pictures, findings, baseline, partial }))
  return { pictures, findings }
}

/** Serves the app's browser version. Its cache goes to a temporary folder and it ignores edits made meanwhile. */
async function serve(app) {
  const { createServer } = await import(pathToFileURL(createRequire(join(app, "package.json")).resolve("vite")).href)
  const cacheDir = mkdtempSync(join(tmpdir(), "review-"))
  const server = await createServer({ root: app, configFile: join(app, "vite.config.ts"), cacheDir, logLevel: "error", server: { port: 0, host: "127.0.0.1", watch: null, hmr: false } })
  await server.listen()
  return {
    base: `http://127.0.0.1:${server.httpServer.address().port}/`,
    close: async () => {
      await server.close()
      rmSync(cacheDir, { recursive: true, force: true })
    },
  }
}

/** The folder itself, also when it is reached through a link. A folder that is not there yet keeps its name. */
const real = (path) => (existsSync(path) ? realpathSync(path) : join(real(dirname(path)), basename(path)))

export async function main(argv) {
  const flags = {}
  const words = []
  for (let i = 0; i < argv.length; i++) argv[i].startsWith("--") ? (flags[argv[i].slice(2)] = argv[++i]) : words.push(argv[i])
  const unknown = Object.keys(flags).filter((f) => !["screens", "out", "only", "views", "baseline"].includes(f) || !flags[f])
  const app = resolve(words[0] ?? ".")
  const screensFile = resolve(flags.screens ?? join(app, "tests", "screens.json"))
  const fail = (message) => (console.error(message), 2)
  if (unknown.length || words.length > 1) return fail("Usage: node scripts/review.mjs [<app folder>] [--screens <file>] [--out <folder>] [--only <id,id>] [--views <id|WxH:theme[:density],...>] [--baseline <folder>]")
  for (const [file, hint] of [[join(app, "vite.config.ts"), "It needs an app made with personal-ui's new-app."], [screensFile, "List the app's screens there, or name another file with --screens."]]) if (!existsSync(file)) return fail(`No ${file}. ${hint}`)
  const config = JSON.parse(readFileSync(screensFile, "utf8"))
  const problems = screensProblems(config)
  const only = flags.only?.split(",")
  for (const id of only ?? []) if (!config.screens?.some((s) => s.id === id)) problems.push(`--only: there is no screen "${id}"`)
  if (problems.length) return fail(`${screensFile}:\n- ${problems.join("\n- ")}`)
  const chosen = flags.views && selectViews(config.views, flags.views)
  if (chosen?.problems.length) return fail(chosen.problems.join("\n"))
  const run = chosen ? { ...config, views: chosen.views } : config
  const partial = ["only", "views"].filter((f) => flags[f]).map((f) => `--${f} ${flags[f]}`).join(" ") || undefined

  const name = JSON.parse(readFileSync(join(app, "package.json"), "utf8")).name ?? basename(app)
  const out = resolve(flags.out ?? join(app, "out", "review"))
  const baseline = flags.baseline && resolve(flags.baseline)
  if (baseline) {
    if (!existsSync(baseline)) return fail(`No baseline folder ${baseline}. Copy the pictures of an earlier run there.`)
    const inside = relative(real(baseline), real(out))
    if (!isAbsolute(inside) && inside.split(sep)[0] !== "..") return fail(`--out (${out}) must not be the baseline or inside it: the baseline is never written to.`)
  }
  process.chdir(app) // Tailwind and the app's config look from here
  const server = await serve(app)
  let jobs
  try {
    jobs = await reviewScreens({ base: server.base, config: run, only, out, baseline })
  } finally {
    await server.close()
  }
  const { pictures, findings } = writeResults({ out, name, config: run, jobs, baseline, partial })
  const wrong = findings.filter((f) => f.level === "problem")
  for (const f of wrong) console.log(`${f.check}: ${f.text}\n    ${f.where.join(", ")}`)
  for (const state of ["new", "changed"]) {
    const files = pictures.filter((p) => p.state === state).map((p) => p.file)
    if (files.length) console.log(`${state}: ${files.join(", ")}`)
  }
  if (partial) console.log(`Partial run (${partial}): not a full verification.`)
  console.log(`${pictures.length} pictures (${pictures.filter((p) => p.state === "changed").length} changed ${baseline ? "from the baseline" : "since the last run"}), ${wrong.length} problems, ${findings.length - wrong.length} to look at. Report: ${join(out, "report.md")}`)
  return wrong.length ? 1 : 0
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then((code) => process.exit(code), (e) => {
    console.error(e)
    process.exit(2)
  })
}
