import { Rows3Icon, Rows4Icon } from "lucide-react"

import { useDensity } from "@/components/density-provider"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/** Icon button that flips between comfortable and compact. Shows the density it will switch to. */
export function DensityToggle() {
  const { density, setDensity } = useDensity()
  const next = density === "compact" ? "comfortable" : "compact"
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label="Toggle density"
            onClick={() => setDensity(next)}
          />
        }
      >
        {next === "compact" ? <Rows4Icon /> : <Rows3Icon />}
      </TooltipTrigger>
      <TooltipContent>Switch to {next} density</TooltipContent>
    </Tooltip>
  )
}
