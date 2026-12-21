import { createBrowserAdapter } from "@/registry/components/desktop-adapter/browser-adapter"
import { DesktopProvider } from "@/registry/components/desktop-adapter/desktop-provider"
import { useDesktop } from "@/registry/components/desktop-adapter/use-desktop"

function Runtime() {
  return <span>{useDesktop().runtime}</span>
}

/** Components call useDesktop(); the host supplies an adapter (browser fallback by default). */
export function Example() {
  return (
    <DesktopProvider adapter={createBrowserAdapter()}>
      <Runtime />
    </DesktopProvider>
  )
}
