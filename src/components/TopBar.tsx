import { Bell, CircleHelp, Menu, Search, Settings2 } from 'lucide-react'
import { dateLabel, todayLabel } from '../lib/date'
import { useWellness } from '../lib/wellness'
import { NAV } from '../lib/nav'

export function TopBar() {
  const { page, setMobileOpen, toast, openSettings, selectedDate, isToday, pending } = useWellness()
  const current = NAV.find((item) => item.page === page)

  return (
    <header className="topbar">
      <button className="icon-button mobile-only" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
        <Menu size={18} strokeWidth={1.75} />
      </button>
      <p className="crumbs"><span>My space</span> <b>{current?.label ?? page}</b></p>
      <div className="topbar-actions">
        <button
          className="search-button"
          onClick={() => window.dispatchEvent(new Event('vitalis:palette'))}
          aria-label="Quick actions and search"
        >
          <Search size={16} strokeWidth={1.75} />
          <span className="search-button-label">Quick actions</span>
          <kbd className="search-kbd">⌘K</kbd>
        </button>
        <span className="date-chip">{isToday ? todayLabel() : dateLabel(selectedDate)}</span>
        {pending > 0 && (
          <button className="pending-chip" onClick={openSettings} title="Changes saved on this device, waiting for the API">
            {pending} to sync
          </button>
        )}
        <button className="icon-button" aria-label="Notifications" onClick={() => toast('You are all caught up')}>
          <Bell size={17} strokeWidth={1.75} />
          <span className="dot" aria-hidden="true" />
        </button>
        <button className="icon-button" aria-label="Settings" onClick={openSettings}>
          <Settings2 size={17} strokeWidth={1.75} />
        </button>
        <button className="help-button" aria-label="Help" onClick={() => toast('Your entries stay on this device and the local API.')}>
          <CircleHelp size={17} strokeWidth={1.75} />
          <span>Help</span>
        </button>
      </div>
    </header>
  )
}
