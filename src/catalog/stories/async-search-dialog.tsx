import { AsyncSearchDemo, type AsyncSearchDemoProps } from "./async-search-dialog-demos"
import { story, type Story } from "./types"

export const asyncSearchDialogStories: Story[] = [
  story("async-search-dialog", {
    fillStates: ["loading", "empty", "error"],
    controls: [
      { name: "useCase", kind: "select", label: "Use case", options: ["customer", "issue", "address"] },
      { name: "delay", kind: "number", label: "Server delay (ms)", min: 0, max: 5000, step: 100 },
      { name: "minLength", kind: "number", label: "Least characters", min: 0, max: 5 },
    ],
    base: { useCase: "customer", delay: 600 },
    render: (p, { state }) => <AsyncSearchDemo key={`${state} ${p.useCase}`} {...(p as AsyncSearchDemoProps)} state={state} />,
  }),
]
