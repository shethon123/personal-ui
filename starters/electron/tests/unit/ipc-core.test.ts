import { describe, expect, it, vi } from "vitest"

import { AppError } from "../../electron/shared/contracts"
import { createRouter, type SenderInfo } from "../../electron/main/ipc-core"

const trusted: SenderInfo = { url: "app://main", isMainFrame: true }
const make = () => {
  const onError = vi.fn()
  const router = createRouter({ isTrustedSender: (s) => s.isMainFrame && s.url === "app://main", onError })
  return { router, onError }
}

describe("router sender checks", () => {
  it("rejects an untrusted URL before running the handler", async () => {
    const { router } = make()
    const handler = vi.fn(() => "system" as const)
    router.register("theme:get", handler)
    const result = await router.dispatch("theme:get", { url: "https://evil.example", isMainFrame: true }, undefined)
    expect(result).toEqual({ ok: false, error: { code: "INVALID_SENDER", message: expect.any(String) } })
    expect(handler).not.toHaveBeenCalled()
  })

  it("rejects a call from a child frame even on the right URL", async () => {
    const { router } = make()
    const handler = vi.fn(() => "system" as const)
    router.register("theme:get", handler)
    const result = await router.dispatch("theme:get", { url: "app://main", isMainFrame: false }, undefined)
    expect(result).toMatchObject({ ok: false, error: { code: "INVALID_SENDER" } })
    expect(handler).not.toHaveBeenCalled()
  })

  it("checks the sender before the channel name, so probing reveals nothing", async () => {
    const { router } = make()
    const result = await router.dispatch("no-such-channel", { url: "https://evil.example", isMainFrame: true }, undefined)
    expect(result).toMatchObject({ ok: false, error: { code: "INVALID_SENDER" } })
  })
})

describe("router channels", () => {
  it("returns NOT_FOUND for unknown channels, including names inherited from Object", async () => {
    const { router } = make()
    for (const name of ["nope", "constructor", "__proto__", "toString", "hasOwnProperty"]) {
      expect(await router.dispatch(name, trusted, undefined)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
    }
  })

  it("returns NOT_FOUND for a known channel with no registered handler", async () => {
    const { router } = make()
    expect(await router.dispatch("theme:get", trusted, undefined)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
  })

  it("never treats a handler registered under a non-contract name as a channel", async () => {
    // The types forbid this, but a runtime mistake must still fail closed instead of throwing.
    const { router } = make()
    router.register("constructor" as never, (() => "x") as never)
    expect(await router.dispatch("constructor", trusted, undefined)).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } })
  })

  it("refuses to register a channel twice", () => {
    const { router } = make()
    router.register("theme:get", () => "light")
    expect(() => router.register("theme:get", () => "dark")).toThrow(/already registered/)
  })
})

describe("router validation", () => {
  it("rejects an invalid payload without running the handler or echoing the value", async () => {
    const { router } = make()
    const handler = vi.fn()
    router.register("theme:set", handler)
    const result = await router.dispatch("theme:set", trusted, "SECRET-VALUE-purple")
    expect(result).toMatchObject({ ok: false, error: { code: "INVALID_PAYLOAD" } })
    expect(JSON.stringify(result)).not.toContain("SECRET-VALUE")
    expect(handler).not.toHaveBeenCalled()
  })

  it("rejects missing, wrongly typed and out-of-range fields", async () => {
    const { router } = make()
    router.register("log:write", () => undefined)
    for (const bad of [undefined, null, {}, { level: "info" }, { level: "loud", message: "x" }, { level: "info", message: "" }, { level: "info", message: "x".repeat(2001) }, { level: "info", message: 5 }]) {
      expect(await router.dispatch("log:write", trusted, bad)).toMatchObject({ ok: false, error: { code: "INVALID_PAYLOAD" } })
    }
    expect(await router.dispatch("log:write", trusted, { level: "info", message: "ok" })).toEqual({ ok: true, data: undefined })
  })

  it("rejects a file id that is not a UUID, so a path can never be smuggled in", async () => {
    const { router } = make()
    router.register("file:read", () => ({ text: "" }))
    for (const bad of ["../../etc/passwd", "/etc/passwd", "C:\\Windows\\win.ini", "not-a-uuid", ""]) {
      expect(await router.dispatch("file:read", trusted, { fileId: bad })).toMatchObject({ ok: false, error: { code: "INVALID_PAYLOAD" } })
    }
  })

  it("only allows plain alphanumeric file extensions in the open dialog request", async () => {
    const { router } = make()
    router.register("dialog:openFile", () => null)
    expect(await router.dispatch("dialog:openFile", trusted, { extensions: ["txt", "csv"] })).toEqual({ ok: true, data: null })
    expect(await router.dispatch("dialog:openFile", trusted, undefined)).toEqual({ ok: true, data: null })
    for (const bad of [["*"], ["../x"], ["a b"], [".txt"], new Array(21).fill("txt")]) {
      expect(await router.dispatch("dialog:openFile", trusted, { extensions: bad })).toMatchObject({ ok: false, error: { code: "INVALID_PAYLOAD" } })
    }
  })
})

describe("router handler outcomes", () => {
  it("wraps a handler result in an ok envelope and supports async handlers", async () => {
    const { router } = make()
    router.register("theme:get", async () => "dark" as const)
    expect(await router.dispatch("theme:get", trusted, undefined)).toEqual({ ok: true, data: "dark" })
  })

  it("passes an AppError's code and message through", async () => {
    const { router, onError } = make()
    router.register("theme:get", () => {
      throw new AppError("NOT_FOUND", "nothing here")
    })
    expect(await router.dispatch("theme:get", trusted, undefined)).toEqual({ ok: false, error: { code: "NOT_FOUND", message: "nothing here" } })
    expect(onError).not.toHaveBeenCalled()
  })

  it("hides unexpected errors behind a generic INTERNAL message and reports the real one", async () => {
    const { router, onError } = make()
    router.register("theme:get", () => {
      throw new Error("ENOENT: /home/someone/secret/path stack trace here")
    })
    const result = await router.dispatch("theme:get", trusted, undefined)
    expect(result).toMatchObject({ ok: false, error: { code: "INTERNAL" } })
    expect(JSON.stringify(result)).not.toMatch(/secret|ENOENT|stack/)
    expect(onError).toHaveBeenCalledWith("theme:get", expect.objectContaining({ message: expect.stringContaining("ENOENT") }))
  })

  it("returns INTERNAL when a handler produces a response that breaks the contract", async () => {
    const { router, onError } = make()
    router.register("theme:get", () => "purple" as never)
    expect(await router.dispatch("theme:get", trusted, undefined)).toMatchObject({ ok: false, error: { code: "INTERNAL" } })
    expect(onError).toHaveBeenCalled()
  })

  it("strips fields the contract does not know about", async () => {
    const { router } = make()
    const handler = vi.fn(() => undefined)
    router.register("log:write", handler)
    await router.dispatch("log:write", trusted, { level: "info", message: "hi", __proto__: { admin: true }, extra: 1 })
    expect(handler).toHaveBeenCalledWith({ level: "info", message: "hi" })
  })
})
