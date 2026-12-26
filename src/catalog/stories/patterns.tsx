import { Example as MasterDetailExample } from "@/registry/patterns/master-detail/example"
import { Example as TaskFocusedExample } from "@/registry/patterns/task-focused/example"
import { story } from "./types"

const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 300))
/** Fails the first time, so the message and Retry can be tried. */
const failOnce = () => {
  let failed = false
  return async () => {
    await pause()
    if (failed) return
    failed = true
    throw new Error("offline")
  }
}

/** The patterns' own examples: what agents are shown is what is previewed and tested. */
export const patterns = [
  story("pattern-task-focused", {
    frame: "window",
    base: { defaultOpen: true, fails: false },
    render: (p) => <TaskFocusedExample defaultOpen={p.defaultOpen} save={p.fails ? failOnce() : pause} />,
  }),
  story("pattern-master-detail", {
    frame: "window",
    base: { empty: false },
    render: (p) => <MasterDetailExample items={p.empty ? [] : undefined} />,
  }),
]
