import { useState, type FormEvent } from 'react'
import { Activity, ArrowRight, Bike, Footprints, Plus, ShieldCheck, StretchHorizontal, Trash2, Weight } from 'lucide-react'
import { useWellness } from '../lib/wellness'
import { PageHeader } from './PageHeader'

const IDEAS = [
  { name: 'Easy walk', minutes: 20, note: 'gentle cardio', icon: Footprints },
  { name: 'Strength basics', minutes: 15, note: 'bodyweight', icon: Weight },
  { name: 'Stretch & breathe', minutes: 10, note: 'mobility', icon: StretchHorizontal },
  { name: 'Easy cycle', minutes: 25, note: 'low impact', icon: Bike },
]

export function Movement() {
  const { log, addWorkout, removeWorkout, weekMinutes, settings, isToday } = useWellness()
  const [name, setName] = useState('')
  const [minutes, setMinutes] = useState(15)
  const todayMinutes = log.workouts.reduce((sum, workout) => sum + workout.minutes, 0)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || minutes <= 0) return
    addWorkout(name, minutes)
    setName('')
  }

  return (
    <div className="stack">
      <PageHeader
        eyebrow="Movement"
        title="Move in a way that feels good."
        description="Your plan is a starting point, not a test. Rest, adapt, and count the small sessions too."
      >
        <span className="pill pill-lg">{todayMinutes} min {isToday ? 'today' : 'that day'}</span>
      </PageHeader>

      <div className="detail-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Your plan · flexible by design</p>
              <h2 className="section-title">Pick something gentle</h2>
            </div>
            <Activity size={17} className="muted" />
          </div>

          <div className="idea-grid">
            {IDEAS.map(({ name: idea, minutes: length, note, icon: Icon }) => (
              <div key={idea} className="idea">
                <span className="idea-icon"><Icon size={19} /></span>
                <div className="idea-copy">
                  <b>{idea}</b>
                  <small>{length} min · {note}</small>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => addWorkout(idea, length)}>Log it</button>
              </div>
            ))}
          </div>

          <form className="inline-form" onSubmit={submit}>
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Something else you did…" aria-label="Activity name" />
            <div className="number-field">
              <input
                type="number"
                min={1}
                max={240}
                value={minutes}
                onChange={(event) => setMinutes(Number(event.target.value))}
                aria-label="Minutes"
              />
              <span>min</span>
            </div>
            <button className="btn btn-dark" type="submit" disabled={!name.trim()}><Plus size={15} /> Log</button>
          </form>
          <p className="panel-note"><ShieldCheck size={14} /> Stop if you feel pain, dizziness, or unusual shortness of breath.</p>
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">This week</p>
              <h2 className="section-title">Movement so far</h2>
            </div>
          </div>
          <div className="big-stat">
            <strong>{weekMinutes}<small> min</small></strong>
            <p>Every minute you log counts toward the week.</p>
          </div>
          <div className="meter meter-lg" aria-hidden="true">
            <i style={{ width: `${Math.min(100, (weekMinutes / settings.weeklyMovementGoal) * 100)}%` }} />
          </div>
          <p className="panel-note">
            Your target is {settings.weeklyMovementGoal} minutes a week, with {settings.movementGoal} minutes a day as a guide. Adapt it to you.
          </p>

          <p className="eyebrow list-eyebrow">{isToday ? 'Today’s sessions' : 'Sessions that day'}</p>
          {log.workouts.length === 0 ? (
            <div className="empty empty-tight">
              <b>Nothing logged yet</b>
              <p>A ten-minute walk is a real session.</p>
            </div>
          ) : (
            <ul className="meal-list">
              {log.workouts.map((workout) => (
                <li key={workout.id} className="meal-row">
                  <span className="meal-copy">
                    <b>{workout.name}</b>
                    <small>{workout.minutes} min · {workout.time}</small>
                  </span>
                  <button className="icon-ghost" aria-label={`Remove ${workout.name}`} onClick={() => removeWorkout(workout.id)}>
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button className="text-link" onClick={() => addWorkout('Rest & recovery', 1)}>
            Count a rest day <ArrowRight size={13} />
          </button>
        </article>
      </div>
    </div>
  )
}
