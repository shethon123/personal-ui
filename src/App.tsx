import { useEffect, useState, type ComponentType } from "react"

import { CatalogApp } from "@/catalog/app/CatalogApp"
import { parseHash } from "@/catalog/app/router"
import { PreviewPage } from "@/catalog/preview/PreviewPage"
import { parsePreviewHash } from "@/catalog/preview/params"
import { LabFrame } from "@/catalog/lab/LabFrame"
import { parseLabHash } from "@/catalog/lab/params"
import { CheckpointDemo } from "@/catalog/CheckpointDemo"
import { Dashboard01Preview } from "@/catalog/previews/Dashboard01Preview"
import { DataView01Preview } from "@/catalog/previews/DataView01Preview"
import { Desktop01Preview } from "@/catalog/previews/Desktop01Preview"
import { Feedback01Preview } from "@/catalog/previews/Feedback01Preview"
import { Forms01Preview } from "@/catalog/previews/Forms01Preview"
import { Sidebar07Preview } from "@/catalog/previews/Sidebar07Preview"
import { ReferenceDashboardPreview } from "@/catalog/previews/ReferenceDashboardPreview"
import { WorkspaceSplit01Preview } from "@/catalog/previews/WorkspaceSplit01Preview"

// Minimal hash-routed preview list; replaced by the catalog app in the Catalog phase.
const PREVIEWS: Record<string, ComponentType> = {
  checkpoint: CheckpointDemo,
  "reference-dashboard": ReferenceDashboardPreview,
  "reference-dashboard-collapsed": () => <ReferenceDashboardPreview collapsed />,
  "dashboard-01": Dashboard01Preview,
  "data-view-01": DataView01Preview,
  "desktop-01": Desktop01Preview,
  "feedback-01": Feedback01Preview,
  "forms-01": Forms01Preview,
  "sidebar-07": Sidebar07Preview,
  "workspace-split-01": WorkspaceSplit01Preview,
}

const currentKey = () => window.location.hash.slice(1)

export default function App() {
  const [key, setKey] = useState(currentKey)
  useEffect(() => {
    const onChange = () => setKey(currentKey())
    window.addEventListener("hashchange", onChange)
    return () => window.removeEventListener("hashchange", onChange)
  }, [])
  // The catalog owns the empty hash and anything under #/catalog; every other hash is a preview route.
  if (parseHash(`#${key}`)) return <CatalogApp />
  const preview = parsePreviewHash(`#${key}`)
  if (preview) return <PreviewPage params={preview} />
  const lab = parseLabHash(`#${key}`)
  if (lab) return <LabFrame params={lab} />
  const Preview = PREVIEWS[key] ?? CheckpointDemo
  return <Preview />
}
