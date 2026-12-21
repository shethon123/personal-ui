import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ThemeProvider } from '@/components/theme-provider'
import { DensityProvider } from '@/components/density-provider'
import App from './App.tsx'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <DensityProvider>
        <TooltipProvider>
          <App />
          <Toaster />
        </TooltipProvider>
      </DensityProvider>
    </ThemeProvider>
  </StrictMode>,
)
