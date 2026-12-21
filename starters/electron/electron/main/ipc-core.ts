/**
 * Transport-independent IPC router. It knows nothing about Electron, so every rule here is unit-tested.
 *
 * For each call it: checks the sender, finds the channel, validates the payload against the contract,
 * runs the handler, validates the response, and wraps the outcome in a result envelope. Failures return
 * a short, safe message; stack traces and payload contents never cross to the renderer.
 */
import { AppError, channels, type Channel, type ErrorCode, type IpcResult, type Request, type Response } from "../shared/contracts"

export type SenderInfo = { url: string; isMainFrame: boolean }
export type Handler<C extends Channel> = (payload: Request<C>) => Response<C> | Promise<Response<C>>
export type RouterOptions = {
  isTrustedSender: (sender: SenderInfo) => boolean
  /** Called for unexpected failures (not for validation or AppError). Log here. */
  onError?: (channel: string, error: unknown) => void
}

const fail = (code: ErrorCode, message: string): IpcResult<never> => ({ ok: false, error: { code, message } })

/** Describe what was wrong without echoing the offending values. */
const describeIssues = (issues: { path: PropertyKey[]; message: string }[]) =>
  issues
    .map((i) => `${i.path.length ? i.path.map(String).join(".") : "(payload)"}: ${i.message}`)
    .join("; ")
    .slice(0, 300)

export function createRouter(options: RouterOptions) {
  const handlers = new Map<string, Handler<Channel>>()

  return {
    register<C extends Channel>(channel: C, handler: Handler<C>) {
      if (handlers.has(channel)) throw new Error(`Handler already registered for "${channel}"`)
      handlers.set(channel, handler as unknown as Handler<Channel>)
    },
    registered: () => [...handlers.keys()],
    async dispatch(channel: string, sender: SenderInfo, payload: unknown): Promise<IpcResult<unknown>> {
      if (!options.isTrustedSender(sender)) return fail("INVALID_SENDER", "This window is not allowed to call the main process")
      const handler = Object.hasOwn(channels, channel) ? handlers.get(channel) : undefined
      if (!handler) return fail("NOT_FOUND", "Unknown channel")
      const contract = channels[channel as Channel]
      const request = contract.request.safeParse(payload)
      if (!request.success) return fail("INVALID_PAYLOAD", describeIssues(request.error.issues))
      try {
        const result = await handler(request.data as never)
        const response = contract.response.safeParse(result)
        if (!response.success) {
          options.onError?.(channel, response.error)
          return fail("INTERNAL", "The main process produced an invalid response")
        }
        return { ok: true, data: response.data }
      } catch (error) {
        if (error instanceof AppError) return fail(error.code, error.message)
        options.onError?.(channel, error)
        return fail("INTERNAL", "Something went wrong in the main process")
      }
    },
  }
}
export type Router = ReturnType<typeof createRouter>
