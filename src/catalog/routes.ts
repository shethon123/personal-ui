import { parseHash } from "@/catalog/app/router"
import { parseLabHash } from "@/catalog/lab/params"
import { parsePreviewHash } from "@/catalog/preview/params"
import { preloadable } from "./preloadable"

// Each route loads its own code, so a preview frame does not download the catalog and every template.
export const CatalogApp = preloadable(() => import("@/catalog/app/CatalogApp").then((m) => m.CatalogApp))
export const PreviewPage = preloadable(() => import("@/catalog/preview/PreviewPage").then((m) => m.PreviewPage))
export const LabFrame = preloadable(() => import("@/catalog/lab/LabFrame").then((m) => m.LabFrame))

/** Catalog pages that bring the component stories, the layout drafts or the table with them. */
export const pages = {
  item: preloadable(() => import("@/catalog/app/ItemPage").then((m) => m.ItemPage)),
  foundation: preloadable(() => import("@/catalog/app/FoundationsPage").then((m) => m.FoundationsPage)),
  health: preloadable(() => import("@/catalog/app/HealthPage").then((m) => m.HealthPage)),
  lab: preloadable(() => import("@/catalog/lab/LabPage").then((m) => m.LabPage)),
}

/** Full-window previews, by hash. The registry build reads these names. */
export const PREVIEWS = {
  checkpoint: preloadable(() => import("@/catalog/CheckpointDemo").then((m) => m.CheckpointDemo)),
  "reference-dashboard": preloadable(() => import("@/catalog/previews/ReferenceDashboardPreview").then((m) => m.ReferenceDashboardPreview)),
  "reference-dashboard-collapsed": preloadable(() => import("@/catalog/previews/ReferenceDashboardPreview").then((m) => m.ReferenceDashboardCollapsedPreview)),
  "dashboard-01": preloadable(() => import("@/catalog/previews/Dashboard01Preview").then((m) => m.Dashboard01Preview)),
  "data-view-01": preloadable(() => import("@/catalog/previews/DataView01Preview").then((m) => m.DataView01Preview)),
  "desktop-01": preloadable(() => import("@/catalog/previews/Desktop01Preview").then((m) => m.Desktop01Preview)),
  "feedback-01": preloadable(() => import("@/catalog/previews/Feedback01Preview").then((m) => m.Feedback01Preview)),
  "forms-01": preloadable(() => import("@/catalog/previews/Forms01Preview").then((m) => m.Forms01Preview)),
  "sidebar-07": preloadable(() => import("@/catalog/previews/Sidebar07Preview").then((m) => m.Sidebar07Preview)),
  "workspace-split-01": preloadable(() => import("@/catalog/previews/WorkspaceSplit01Preview").then((m) => m.WorkspaceSplit01Preview)),
}

/** The preview a hash names; the checkpoint page for anything unknown. */
export const previewName = (hash: string) => {
  const name = hash.slice(1)
  return Object.hasOwn(PREVIEWS, name) ? (name as keyof typeof PREVIEWS) : "checkpoint"
}

/** Loads the code the first page needs, all at once. Call it before the first render. */
export async function preloadRoute(hash: string) {
  const route = parseHash(hash)
  if (route) await Promise.all([CatalogApp.preload(), Object.hasOwn(pages, route.name) && pages[route.name as keyof typeof pages].preload()])
  else if (parsePreviewHash(hash)) await PreviewPage.preload()
  else if (parseLabHash(hash)) await LabFrame.preload()
  else await PREVIEWS[previewName(hash)].preload()
}
