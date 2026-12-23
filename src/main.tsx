import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { preloadRoute } from '@/catalog/routes'
import { Root } from './Root.tsx'

const render = () =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Root />
    </StrictMode>,
  )
// Render even if loading failed: the route's error boundary explains it and offers a retry.
preloadRoute(window.location.hash).then(render, render)
