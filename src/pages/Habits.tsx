import { useState, type FormEvent } from 'react'
import { ArrowDown, ArrowUp, Bell, Check, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useWellness } from '../lib/wellness'
import { habitIcon } from '../components/icons'
import { PageHeader } from './PageHeader'
import { DailyRain } from '../components/DailyRain'

export function Habits() {
  const {
    habits, log, completed, toggleHabit, addHabit, renameHabit, removeHabit, moveHabit,
    streak, habitRates, toast, settings, saveSettings, enableNotifications, isToday,
  } = useWellness()
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!draft.trim()) return
    addHabit(draft)
    setDraft('')
  }

  const submitRename = (event: FormEvent, from: string) => {
    event.preventDefault()
    if (!renameDraft.trim()) return
    renameHabit(from, renameDraft)
    setRenaming(null)
  }

  const enableReminders = async () => {
    const result = await enableNotifications()
    if (result === 'granted') {
      saveSettings({ ...settings, notifications: true })
      toast('Reminders are enabled')
    } else if (result === 'denied') {
      toast('Notification permission was not granted')
    } else {
      toast('Reminders are unavailable in this browser')
    }
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Habits"
        title="Little things add up."
        description="Show up gently, each day. Progress is not perfect, and it is still yours."
      >
        <span className="pill pill-lg">{completed} of {habits.length} done</span>
      </PageHeader>

      <div className="detail-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Your daily rhythm</p>
              <h2 className="section-title">A kind of consistency that fits</h2>
            </div>
            <button className={`btn btn-sm ${editing ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setEditing((value) => !value); setRenaming(null) }}>
              {editing ? 'Done' : 'Edit'}
            </button>
          </div>

          <div className="habit-list">
            {habits.map((habit, index) => {
              const Icon = habitIcon(habit.icon)
              const done = log.checks.includes(habit.name)

              if (!editing) {
                return (
                  <button key={habit.name} className={`habit ${done ? 'is-done' : ''}`} onClick={() => toggleHabit(habit.name)} aria-pressed={done}>
                    <span className="habit-icon"><Icon size={16} /></span>
                    <span className="habit-name">{habit.name}</span>
                    <span className="habit-check">{done && <Check size={12} />}</span>
                  </button>
                )
              }

              return (
                <div key={habit.name} className="habit-row">
                  {renaming === habit.name ? (
                    <form className="habit-rename" onSubmit={(event) => submitRename(event, habit.name)}>
                      <input
                        autoFocus
                        value={renameDraft}
                        onChange={(event) => setRenameDraft(event.target.value)}
                        aria-label={`Rename ${habit.name}`}
                      />
                      <button className="btn btn-sm btn-primary" type="submit" disabled={!renameDraft.trim()}>Save</button>
                      <button className="btn btn-sm btn-ghost" type="button" onClick={() => setRenaming(null)}>Cancel</button>
                    </form>
                  ) : (
                    <>
                      <span className="habit-icon"><Icon size={16} /></span>
                      <span className="habit-name">{habit.name}</span>
                      <div className="habit-controls">
                        <button aria-label={`Move ${habit.name} up`} disabled={index === 0} onClick={() => moveHabit(habit.name, -1)}>
                          <ArrowUp size={14} />
                        </button>
                        <button aria-label={`Move ${habit.name} down`} disabled={index === habits.length - 1} onClick={() => moveHabit(habit.name, 1)}>
                          <ArrowDown size={14} />
                        </button>
                        <button
                          aria-label={`Rename ${habit.name}`}
                          onClick={() => { setRenaming(habit.name); setRenameDraft(habit.name) }}
                        >
                          <Pencil size={14} />
                        </button>
                        <button className="is-danger" aria-label={`Delete ${habit.name}`} onClick={() => removeHabit(habit.name)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )
            })}
          </div>

          <form className="quick-add" onSubmit={submit}>
            <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Add a gentle habit…" aria-label="Habit name" />
            <button className="btn btn-dark" type="submit" disabled={!draft.trim()}><Plus size={15} /> Add</button>
          </form>
          <p className="panel-note">Keep it to a handful. Fewer habits, done often, beat a long list.</p>
        </article>

        <div className="side-stack">
          <article className="panel panel-compact">
            <p className="eyebrow">Your streak</p>
            <div className="big-stat">
              <strong>{streak}<small> days</small></strong>
              <p>One check-in a day keeps the streak alive.</p>
            </div>
            <div className="dot-week" aria-hidden="true">
              {Array.from({ length: 7 }, (_, index) => (
                <span key={index} className={index < Math.min(7, streak) ? 'is-on' : ''} />
              ))}
            </div>
          </article>

          <DailyRain />

          <article className="panel panel-compact">
            <p className="eyebrow">Last 30 days</p>
            <h2 className="section-title">What keeps showing up</h2>
            <ul className="rate-list">
              {habitRates.map((rate) => (
                <li key={rate.name}>
                  <span>{rate.name}</span>
                  <div className="meter" aria-hidden="true"><i style={{ width: `${rate.percent}%` }} /></div>
                  <b>{rate.percent}%</b>
                </li>
              ))}
            </ul>
          </article>

          <article className="panel panel-compact">
            <p className="eyebrow">Reminders</p>
            <h2 className="section-title">A softer nudge</h2>
            <p className="body-copy">
              {settings.notifications
                ? `A daily reminder is set for ${settings.reminderTime} while the app is open or installed.`
                : 'Enable a daily reminder in Settings. On Android it also works through the installed app.'}
            </p>
            <button className="btn btn-ghost" onClick={() => void enableReminders()}>
              <Bell size={15} /> {settings.notifications ? 'Reminders are on' : 'Enable reminders'}
            </button>
          </article>
        </div>
      </div>

      <section className="coach-card coach-card-flat">
        <span className="coach-mark"><Sparkles size={18} /></span>
        <div>
          <b>{isToday ? 'Today counts' : 'That day counts'}</b>
          <p>Backfilling a missed check-in is still caring for yourself. The chart does not need to be perfect.</p>
        </div>
      </section>
    </div>
  )
}
