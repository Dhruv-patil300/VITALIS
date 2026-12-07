import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useWellness } from '../lib/wellness'

export function PageHeader({ eyebrow, title, description, children }: {
  eyebrow: string
  title: string
  description: string
  children?: ReactNode
}) {
  const { setPage, goToToday, isToday } = useWellness()
  return (
    <header className="page-head">
      <div className="page-head-copy">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display display-sm">{title}</h1>
        <p className="lede">{description}</p>
      </div>
      <div className="page-head-actions">{children}</div>
      <button className="back-link" onClick={() => { setPage('Overview'); if (!isToday) goToToday() }}>
        <ChevronLeft size={15} /> {isToday ? 'Back to today' : 'Back to today’s overview'}
      </button>
    </header>
  )
}
