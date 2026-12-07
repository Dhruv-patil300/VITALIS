import { ShieldCheck } from 'lucide-react'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { MobileNav } from './components/MobileNav'
import { Toast } from './components/Toast'
import { Onboarding } from './components/Onboarding'
import { DayStrip } from './components/DayStrip'
import { SettingsSheet } from './components/SettingsSheet'
import { CommandPalette } from './components/CommandPalette'
import { UpdatePrompt } from './components/UpdatePrompt'
import { useWellness } from './lib/wellness'
import { Overview } from './pages/Overview'
import { Skincare } from './pages/Skincare'
import { Nutrition } from './pages/Nutrition'
import { Dashboard } from './pages/Dashboard'
import { Movement } from './pages/Movement'
import { Habits } from './pages/Habits'
import { Insights } from './pages/Insights'

const PAGES = {
  Overview,
  Skincare,
  Nutrition,
  Dashboard,
  Movement,
  Habits,
  Insights,
}

export default function App() {
  const { page, mobileOpen, setMobileOpen, apiOnline, pending } = useWellness()
  const Current = PAGES[page]

  return (
    <div className="app">
      <Sidebar />
      {mobileOpen && <button className="scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}

      <div className="app-main">
        <TopBar />
        <DayStrip />
        {!apiOnline && (
          <p className="offline" role="status">
            The local wellness API is not reachable. Your entries are still saved on this device
            {pending > 0 ? `, and ${pending} ${pending === 1 ? 'change is' : 'changes are'} waiting to sync.` : '.'}
          </p>
        )}
        <main className="page" key={page}>
          <Current />
        </main>

        <footer className="footer" id="privacy-note">
          <span>Vitalis — made for your real life.</span>
          <span><ShieldCheck size={13} /> Private by default · not medical advice</span>
        </footer>
      </div>

      <MobileNav />
      <Toast />
      <Onboarding />
      <SettingsSheet />
      <CommandPalette />
      <UpdatePrompt />
    </div>
  )
}
