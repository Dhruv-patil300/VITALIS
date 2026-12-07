import { ArrowUpRight, ChevronRight, Leaf, Settings2, ShieldCheck } from 'lucide-react'
import { Mark, Wordmark } from './Brand'
import { NAV } from '../lib/nav'
import { useWellness } from '../lib/wellness'

export function Sidebar() {
  const { page, setPage, profile, openOnboarding, openSettings, mobileOpen, setMobileOpen, apiOnline, pending } = useWellness()
  const initials = `${profile.first_name[0] ?? ''}${profile.last_name[0] ?? ''}`.toUpperCase() || 'V'

  return (
    <aside className={`rail ${mobileOpen ? 'is-open' : ''}`}>
      <div className="rail-top">
        <button className="brand" onClick={() => { setPage('Overview'); setMobileOpen(false) }} aria-label="Vitalis home">
          <span className="brand-mark"><Mark /></span>
          <Wordmark />
        </button>
        <p className="rail-label">Your wellness space</p>
        <nav className="rail-nav" aria-label="Main navigation">
          {NAV.map(({ page: target, label, icon: Icon }) => (
            <button
              key={target}
              className={`nav-item ${page === target ? 'is-active' : ''}`}
              aria-current={page === target ? 'page' : undefined}
              onClick={() => { setPage(target); setMobileOpen(false) }}
            >
              <Icon size={18} strokeWidth={1.7} />
              <span>{label}</span>
              {page === target && <span className="nav-marker" aria-hidden="true" />}
            </button>
          ))}
        </nav>
        <button className="nav-item nav-settings" onClick={openSettings}>
          <Settings2 size={18} strokeWidth={1.7} />
          <span>Settings</span>
        </button>
      </div>

      <div className="rail-bottom">
        <div className="rail-note">
          <span className="rail-note-icon"><Leaf size={16} /></span>
          <p>Small steps, repeated with care, become a rhythm.</p>
        </div>
        <div className={`sync-pill ${pending > 0 ? 'is-offline' : apiOnline ? 'is-online' : 'is-offline'}`}>
          <ShieldCheck size={14} />
          <span>
            {pending > 0
              ? `${pending} ${pending === 1 ? 'change' : 'changes'} waiting to sync`
              : apiOnline ? 'Local API connected' : 'Saved on this device'}
          </span>
        </div>
        <button className="rail-profile" onClick={openOnboarding}>
          <span className="avatar">{initials}</span>
          <span className="rail-profile-copy">
            <strong>{[profile.first_name, profile.last_name].filter(Boolean).join(' ') || 'Your profile'}</strong>
            <small>{profile.goal}</small>
          </span>
          <ChevronRight size={16} />
        </button>
        <a className="rail-link" href="#privacy-note">
          Privacy &amp; safety <ArrowUpRight size={13} />
        </a>
      </div>
    </aside>
  )
}
