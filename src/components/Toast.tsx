import { Check } from 'lucide-react'
import { useWellness } from '../lib/wellness'

export function Toast() {
  const { notice } = useWellness()
  return (
    <div className={`toast ${notice ? 'is-visible' : ''}`} role="status" aria-live="polite">
      <span className="toast-mark"><Check size={13} /></span>
      <span>{notice}</span>
    </div>
  )
}
