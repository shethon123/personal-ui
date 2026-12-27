/** Small helpers for the install tests: run a command, serve a folder. */
import { spawn } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import type { AddressInfo } from "node:net"
import path from "node:path"

export const REPO = path.resolve(import.meta.dirname, "../..")
export type Manager = "npm" | "pnpm"
/** The version the registry is built with. Read from the lockfile, not from the CLI, whose pin is being tested. */
export const SHADCN = `shadcn@${JSON.parse(fs.readFileSync(path.join(REPO, "package-lock.json"), "utf8")).packages["node_modules/shadcn"].version}`

declare module "vitest" {
  interface ProvidedContext {
    work: string
  }
}

/** What `npm run` sets would tell the tools below that npm started them, also in the pnpm app. */
const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(npm_|INIT_CWD$)/i.test(name)))

export type Result = { code: number; output: string }
export function attempt(cwd: string, command: string, ...args: string[]): Promise<Result> {
  return new Promise((resolve, reject) => {
    let output = ""
    const child = spawn(command, args, { cwd, env, stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32" })
    child.stdout.on("data", (data) => (output += data))
    child.stderr.on("data", (data) => (output += data))
    child.on("error", reject)
    child.on("close", (code) => resolve({ code: code ?? 1, output }))
  })
}
export async function sh(cwd: string, command: string, ...args: string[]): Promise<string> {
  const { code, output } = await attempt(cwd, command, ...args)
  if (code !== 0) throw new Error(`${command} ${args.join(" ").slice(0, 200)} failed (${code}) in ${cwd}:\n${output.trim().split("\n").slice(0, 60).join("\n")}`)
  return output
}

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" }
/** Serves the files in `root` as they are, with a 404 for anything else. */
export async function serve(root: string): Promise<{ url: string; close: () => void }> {
  const server = http.createServer((request, response) => {
    const name = new URL(request.url ?? "/", "http://localhost").pathname
    const file = path.join(root, name.endsWith("/") ? `${name}index.html` : name)
    if (!file.startsWith(root) || !fs.existsSync(file)) return void response.writeHead(404).end()
    response.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file))
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => server.close() }
}
