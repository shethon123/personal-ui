import { parseHash, useHash } from "@/catalog/app/router"
import { LazyRoute } from "@/catalog/LazyRoute"
import { parseLabHash } from "@/catalog/lab/params"
import { parsePreviewHash } from "@/catalog/preview/params"
import { CatalogApp, LabFrame, PREVIEWS, PreviewPage, previewName } from "@/catalog/routes"

export default function App() {
  const hash = useHash()
  // The catalog owns the empty hash and anything under #/catalog; every other hash is a preview route.
  if (parseHash(hash)) return <LazyRoute key="catalog"><CatalogApp /></LazyRoute>
  const preview = parsePreviewHash(hash)
  if (preview) return <LazyRoute key="preview"><PreviewPage params={preview} /></LazyRoute>
  const lab = parseLabHash(hash)
  if (lab) return <LazyRoute key="lab"><LabFrame params={lab} /></LazyRoute>
  const name = previewName(hash)
  const Preview = PREVIEWS[name]
  return <LazyRoute key={name}><Preview /></LazyRoute>
}
