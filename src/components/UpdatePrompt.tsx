import { useEffect, useState } from 'react'
import { RefreshCw, X } from 'lucide-react'

/** Shown when a new service worker has finished installing behind the running app. */
export function UpdatePrompt() {
  const [worker, setWorker] = useState<ServiceWorker | null>(null)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const handler = (event: Event) => {
      setWorker((event as CustomEvent<{ worker: ServiceWorker }>).detail.worker)
      setDismissed(false)
    }
    window.addEventListener('vitalis:update', handler)
    return () => window.removeEventListener('vitalis:update', handler)
  }, [])

  if (!worker || dismissed) return null

  return (
    <div className="update-banner" role="status">
      <RefreshCw size={15} />
      <span>A new version of Vitalis is ready.</span>
      <button className="btn btn-sm btn-lime" onClick={() => worker.postMessage({ type: 'SKIP_WAITING' })}>Reload</button>
      <button className="icon-ghost" aria-label="Dismiss update" onClick={() => setDismissed(true)}>
        <X size={14} />
      </button>
    </div>
  )
}
