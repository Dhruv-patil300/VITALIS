import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { WellnessProvider } from './lib/wellness'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <WellnessProvider>
      <App />
    </WellnessProvider>
  </React.StrictMode>,
)

// The service worker exists for the installed/production app. Registering it in
// development made Vite serve a stale cached shell after a rebuild.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const controlledAtStart = Boolean(navigator.serviceWorker.controller)

  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`).then((registration) => {
      const offer = (worker: ServiceWorker | null) => {
        if (worker) window.dispatchEvent(new CustomEvent('vitalis:update', { detail: { worker } }))
      }

      if (registration.waiting && controlledAtStart) offer(registration.waiting)

      registration.addEventListener('updatefound', () => {
        const installing = registration.installing
        if (!installing) return
        installing.addEventListener('statechange', () => {
          // A worker that installs while the page is already controlled is an update.
          if (installing.state === 'installed' && navigator.serviceWorker.controller) offer(installing)
        })
      })
    }).catch(() => undefined)
  })

  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlledAtStart || reloading) return
    reloading = true
    window.location.reload()
  })
}
