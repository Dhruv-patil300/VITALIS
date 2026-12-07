import { NAV } from '../lib/nav'
import { useWellness } from '../lib/wellness'

export function MobileNav() {
  const { page, setPage } = useWellness()
  return (
    <nav className="tabbar" aria-label="Quick navigation">
      {NAV.map(({ page: target, short, icon: Icon }) => {
        const active = page === target
        return (
          <button
            key={target}
            className={active ? 'is-active' : ''}
            aria-current={active ? 'page' : undefined}
            aria-label={short}
            onClick={() => setPage(target)}
          >
            <Icon size={18} strokeWidth={1.8} />
            <span className="tab-label">{short}</span>
          </button>
        )
      })}
    </nav>
  )
}
