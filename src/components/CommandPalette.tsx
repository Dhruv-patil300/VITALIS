import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, CornerDownLeft, Droplets, LayoutDashboard, Moon, Search, Settings2,
  Sparkles, Sun, X, type LucideIcon,
} from 'lucide-react'
import { useWellness } from '../lib/wellness'
import { useFocusTrap } from '../lib/useFocusTrap'
import { NAV } from '../lib/nav'
import type { Page } from '../types'

type Command = {
  id: string
  label: string
  hint: string
  group: 'Go to' | 'Log something' | 'Your space'
  keywords: string
  icon: LucideIcon
  run: () => void
}

/** ⌘K / Ctrl+K launcher: jump between pages and log the usual things without hunting. */
export function CommandPalette() {
  const {
    setPage, addWater, addWorkout, addMeal, setSleep, toast,
    openSettings, goToToday, isToday, exportData,
  } = useWellness()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const dialog = useRef<HTMLElement | null>(null)
  const input = useRef<HTMLInputElement | null>(null)

  const close = useCallback(() => setOpen(false), [])
  useFocusTrap(open, dialog, close)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((value) => !value)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('vitalis:palette', onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('vitalis:palette', onOpen)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    const timer = window.setTimeout(() => input.current?.focus(), 20)
    return () => window.clearTimeout(timer)
  }, [open])

  const commands = useMemo<Command[]>(() => {
    const go = (page: Page): (() => void) => () => setPage(page)
    return [
      ...NAV.map(({ page, label, icon }) => ({
        id: `go-${page}`,
        label: `Open ${label}`,
        hint: 'Page',
        group: 'Go to' as const,
        keywords: `go open page ${label} ${page}`,
        icon,
        run: go(page),
      })),
      {
        id: 'log-water',
        label: 'Add a glass of water',
        hint: 'Log',
        group: 'Log something',
        keywords: 'water drink glass hydrate',
        icon: Droplets,
        run: () => addWater(1),
      },
      {
        id: 'log-walk',
        label: 'Log a 20 minute walk',
        hint: 'Log',
        group: 'Log something',
        keywords: 'walk movement exercise steps cardio',
        icon: Activity,
        run: () => addWorkout('Easy walk', 20),
      },
      {
        id: 'log-stretch',
        label: 'Log 10 minutes of stretching',
        hint: 'Log',
        group: 'Log something',
        keywords: 'stretch mobility yoga movement',
        icon: Activity,
        run: () => addWorkout('Stretch & breathe', 10),
      },
      {
        id: 'log-meal',
        label: 'Log “Greek yogurt & berries”',
        hint: 'Log',
        group: 'Log something',
        keywords: 'meal food breakfast snack eat yogurt',
        icon: Sun,
        run: () => addMeal('Greek yogurt & berries', 'Breakfast'),
      },
      {
        id: 'log-sleep',
        label: 'Note 7 hours of sleep',
        hint: 'Log',
        group: 'Log something',
        keywords: 'sleep night rest hours',
        icon: Moon,
        run: () => setSleep(7),
      },
      {
        id: 'settings',
        label: 'Open settings',
        hint: 'Preferences',
        group: 'Your space',
        keywords: 'settings goals reminder backup restore',
        icon: Settings2,
        run: openSettings,
      },
      {
        id: 'today',
        label: isToday ? 'You are already on today' : 'Jump back to today',
        hint: 'Date',
        group: 'Your space',
        keywords: 'today now current date back',
        icon: Sparkles,
        run: goToToday,
      },
      {
        id: 'backup',
        label: 'Download a backup',
        hint: 'Data',
        group: 'Your space',
        keywords: 'export backup download save data json',
        icon: LayoutDashboard,
        run: exportData,
      },
    ]
  }, [addMeal, addWater, addWorkout, exportData, goToToday, isToday, openSettings, setPage, setSleep])

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return commands
    return commands.filter((command) => command.keywords.includes(needle) || command.label.toLowerCase().includes(needle))
  }, [commands, query])

  useEffect(() => {
    if (active >= results.length) setActive(0)
  }, [active, results.length])

  const choose = (command: Command | undefined) => {
    if (!command) return
    command.run()
    setOpen(false)
    toast(command.label)
  }

  if (!open) return null

  return (
    <div
      className="palette-backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}
    >
      <section
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Quick actions"
        ref={dialog}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            setActive((index) => (results.length === 0 ? 0 : (index + 1) % results.length))
          } else if (event.key === 'ArrowUp') {
            event.preventDefault()
            setActive((index) => (results.length === 0 ? 0 : (index - 1 + results.length) % results.length))
          } else if (event.key === 'Enter') {
            event.preventDefault()
            choose(results[active])
          }
        }}
      >
        <div className="palette-field">
          <Search size={17} />
          <input
            ref={input}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0) }}
            placeholder="Jump to a page, log water, note sleep…"
            aria-label="Search commands"
          />
          <button className="icon-button palette-close" aria-label="Close quick actions" onClick={() => setOpen(false)}>
            <X size={15} />
          </button>
        </div>

        {results.length === 0 ? (
          <p className="palette-empty">Nothing matches “{query}”. Try “water” or “sleep”.</p>
        ) : (
          <ul className="palette-list" role="listbox" aria-label="Commands">
            {results.map((command, index) => {
              const Icon = command.icon
              const previous = results[index - 1]
              const showGroup = !previous || previous.group !== command.group
              return (
                <li key={command.id}>
                  {showGroup && <p className="palette-group">{command.group}</p>}
                  <button
                    className={`palette-item ${index === active ? 'is-active' : ''}`}
                    role="option"
                    aria-selected={index === active}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => choose(command)}
                  >
                    <span className="palette-icon"><Icon size={16} /></span>
                    <span className="palette-label">{command.label}</span>
                    <span className="palette-hint">{command.hint}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}

        <footer className="palette-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><CornerDownLeft size={12} /> choose</span>
          <span><kbd>esc</kbd> close</span>
        </footer>
      </section>
    </div>
  )
}
