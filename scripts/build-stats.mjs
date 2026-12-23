#!/usr/bin/env node
// @ts-check
/**
 * build-stats: what a Claude Code session in an app cost, to compare ways of working.
 *
 *   node scripts/build-stats.mjs <session.jsonl>    (in ~/.claude/projects/<folder>/)
 *
 * Reads the transcript and its subagents. Prints wall-clock time, tokens and list price per model, agent calls and the
 * time spent in checks. Sends nothing anywhere.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"

const file = process.argv[2]
if (!file || !existsSync(file)) {
  console.error("usage: node scripts/build-stats.mjs <session.jsonl>")
  process.exit(1)
}
/** USD per million tokens, 2026-12-23: input, cache write (5 minutes), cache write (1 hour), cache read, output. */
const PRICES = { opus: [4, 5, 8, 0.2, 20], sonnet: [2, 2.5, 4, 0.1, 10], haiku: [0.1, 0.125, 0.2, 0.01, 0.5] }
const CHECK = /\b(vitest|eslint|tsc|typecheck|test:e2e|test:packaged|pnpm (run )?(test|lint|package))\b/

const agentsDir = join(file.replace(/\.jsonl$/, ""), "subagents")
const files = [file, ...(existsSync(agentsDir) ? readdirSync(agentsDir).filter((f) => f.endsWith(".jsonl")).map((f) => join(agentsDir, f)) : [])]
/** @type {Map<string, number[]>} */ const tokens = new Map()
const calls = { Agent: 0, SendMessage: 0 }
let checks = 0
let first = Infinity
let last = 0
/** @type {[number, number][]} */ const checkSpans = []

for (const f of files) {
  /** @type {Map<string, { model: string, use: number[] }>} */ const messages = new Map()
  /** @type {Map<string, number>} */ const running = new Map()
  let from = Infinity
  let to = 0
  for (const line of readFileSync(f, "utf8").split("\n").filter(Boolean)) {
    const d = JSON.parse(line)
    const at = Date.parse(d.timestamp)
    if (at) [from, to] = [Math.min(from, at), Math.max(to, at)]
    const m = d.message
    if (d.type === "assistant" && m?.usage) {
      const u = m.usage
      const hour = u.cache_creation?.ephemeral_1h_input_tokens ?? 0
      // One message spans several lines; the last one has the final counts.
      messages.set(m.id, { model: m.model, use: [u.input_tokens ?? 0, (u.cache_creation_input_tokens ?? 0) - hour, hour, u.cache_read_input_tokens ?? 0, u.output_tokens ?? 0] })
    }
    for (const b of Array.isArray(m?.content) ? m.content : []) {
      if (b.type === "tool_use" && b.name in calls) calls[/** @type {keyof typeof calls} */ (b.name)]++
      if (b.type === "tool_use" && b.name === "Bash" && CHECK.test(b.input?.command ?? "")) running.set(b.id, at)
      const start = b.type === "tool_result" ? running.get(b.tool_use_id) : undefined
      if (start) {
        checks++
        checkSpans.push([start, at])
      }
    }
  }
  for (const { model, use } of messages.values()) tokens.set(model, (tokens.get(model) ?? [0, 0, 0, 0, 0]).map((n, i) => n + use[i]))
  if (f !== file) console.log(`agent ${f.split("/").pop()}: ${messages.size} turns, ${((to - from) / 60000).toFixed(1)} min`)
  ;[first, last] = [Math.min(first, from), Math.max(last, to)]
}

// Overlapping checks (parallel agents) count once against the clock.
let checkTime = 0
let end = 0
for (const [a, b] of checkSpans.sort((x, y) => x[0] - y[0])) {
  checkTime += Math.max(0, b - Math.max(a, end))
  end = Math.max(end, b)
}
let total = 0
for (const [model, use] of tokens) {
  const price = Object.entries(PRICES).find(([k]) => model.includes(k))?.[1]
  const usd = price ? use.reduce((s, n, i) => s + (n * price[i]) / 1e6, 0) : 0
  total += usd
  console.log(`${model}: input ${use[0]}, cache write ${use[1] + use[2]}, cache read ${use[3]}, output ${use[4]}${price ? `, $${usd.toFixed(2)}` : ", no price known"}`)
}
console.log(`wall clock ${((last - first) / 60000).toFixed(1)} min | checks ${checks} runs, ${(checkTime / 60000).toFixed(1)} min | agents ${calls.Agent} started, ${calls.SendMessage} follow-ups | list price $${total.toFixed(2)}`)
