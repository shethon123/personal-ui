import type { ReactElement } from "react"
import { expect, it } from "vitest"

import { Button } from "@/components/ui/button"

// A server component (`"rsc": true`, such as a Next.js page) can render Button, whose file has no "use client" so that
// buttonVariants() works there too. It then must not hand a function to Base UI's client component: the app's build fails.
it.each([{}, { disabled: true }, { "aria-disabled": true }, { className: "w-full" }])("renders from a server component with %o", (props) => {
  const element = Button({ children: "Save", ...props }) as ReactElement<Record<string, unknown>>
  expect(Object.entries(element.props).filter(([, value]) => typeof value === "function")).toEqual([])
})
