import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { bootstrapConfig } from './store/bootstrap'
import './styles/index.css'

// Resolve URL / localStorage / theme *before* React mounts, so the first frame
// is already the right configuration. React runs child effects before parent
// effects, so an effect inside <App> would fire too late — after the materials
// had already been built from defaults.
bootstrapConfig()

const container = document.getElementById('root')
if (!container) throw new Error('#root not found')

createRoot(container).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
