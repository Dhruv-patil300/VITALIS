import { useState, type FormEvent } from 'react'
import {
  Activity, Annoyed, ArrowRight, ArrowUpRight, Check, Droplets, Flame, Frown, Heart, Laugh,
  Meh, Minus, Moon, Plus, Settings2, ShieldCheck, Smile, Sparkles, Sun, X,
} from 'lucide-react'
import { dateLabel, dayKey, greeting, shortDateLabel, todayLabel, weekDays } from '../lib/date'
import { litres } from '../lib/format'
import { useWellness } from '../lib/wellness'
import { habitIcon } from '../components/icons'
import { ProgressRing } from '../components/ProgressRing'
import { TrailGame } from '../components/TrailGame'
import { DailyRain } from '../components/DailyRain'
import type { Mood } from '../types'

const MOODS = [
  { value: 1 as Mood, label: 'Low', Icon: Frown },
  { value: 2 as Mood, label: 'Tender', Icon: Annoyed },
  { value: 3 as Mood, label: 'Okay', Icon: Meh },
  { value: 4 as Mood, label: 'Good', Icon: Smile },
  { value: 5 as Mood, label: 'Bright', Icon: Laugh },
]

const MEAL_PRESETS = ['Greek yogurt & berries', 'Avocado toast', 'Lentil soup', 'Apple & almond butter']

const SLEEP_QUALITY = ['Restless', 'Light', 'Okay', 'Deep', 'Rested']

export function Overview() {
  const {
    profile, openOnboarding, habits, log, completed, toggleHabit, addWater, addMeal,
    removeMeal, addWorkout, setMood, setSleep, history, streak, setPage, coach,
    settings, pending, isToday, selectedDate, goToToday,
  } = useWellness()
  const [mealDraft, setMealDraft] = useState('')
  const week = weekDays()
  const today = dayKey()
  const totalMinutes = log.workouts.reduce((sum, workout) => sum + workout.minutes, 0)
  const pct = habits.length === 0 ? 0 : completed / habits.length

  const submitMeal = (event: FormEvent) => {
    event.preventDefault()
    if (!mealDraft.trim()) return
    addMeal(mealDraft)
    setMealDraft('')
  }

  return (
    <div className="stack">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow"><span className="pulse" /> {isToday ? todayLabel() : dateLabel(selectedDate)}</p>
          <h1 className="display">{greeting()},<br />{profile.first_name || 'friend'}.</h1>
          <p className="lede">
            This is your space for the small things — care for your skin, food that fuels you,
            movement that feels good. Nothing here is a score.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => setPage('Habits')}>
              Check in for today <ArrowRight size={16} />
            </button>
            <button className="btn btn-ghost" onClick={openOnboarding}>
              <Settings2 size={16} /> Edit my plan
            </button>
            {!isToday && (
              <button className="btn btn-ghost" onClick={goToToday}>
                Back to today <ArrowRight size={16} />
              </button>
            )}
          </div>

          <div className="week">
            <div className="week-head">
              <div>
                <b>This week</b>
                <span>Your check-ins, one glance</span>
              </div>
              <span className="week-count">{history.filter((day) => day.count > 0).length} active days</span>
            </div>
            <div className="week-grid">
              {week.map((day) => {
                const done = history.find((entry) => entry.key === day.key)?.count ?? 0
                const isCurrentDay = day.key === today
                return (
                  <div key={day.key} className={`week-cell ${day.key === selectedDate ? 'is-selected' : ''} ${isCurrentDay ? 'is-today' : ''} ${done > 0 ? 'is-done' : ''}`}>
                    <span>{day.label}</span>
                    <b>{day.num}</b>
                    <i aria-hidden="true">{done > 0 ? <Check size={10} /> : null}</i>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <aside className="today-panel">
          <div className="today-head">
            <div>
              <span className="today-label">{isToday ? 'Today’s rhythm' : shortDateLabel(selectedDate)}</span>
              <strong>{completed === 0 ? 'A fresh start' : completed === habits.length ? 'All done, gently' : 'In progress'}</strong>
            </div>
            <Sparkles size={18} />
          </div>
          <ProgressRing value={pct} label={`${completed} of ${habits.length} habits complete`}>
            <b>{completed}</b>
            <span>of {habits.length}</span>
            <small>habits</small>
          </ProgressRing>
          <div className="today-stats">
            <div>
              <Droplets size={15} />
              <b>{litres(log.water)} L</b>
              <span>water</span>
            </div>
            <div>
              <Activity size={15} />
              <b>{totalMinutes} min</b>
              <span>movement</span>
            </div>
            <div>
              <Flame size={15} />
              <b>{streak}</b>
              <span>day streak</span>
            </div>
          </div>
          <p className="today-foot">
            <ShieldCheck size={13} />
            {pending > 0 ? `Saved here · ${pending} waiting to sync` : 'Private by default. Saved on this device.'}
          </p>
        </aside>
      </section>

      <TrailGame />

      <DailyRain />

      <section className="section-block">
        <div className="section-head">
          <div>
            <p className="eyebrow">Today, in balance</p>
            <h2 className="section-title">Four small signals</h2>
          </div>
          <button className="text-link" onClick={() => setPage('Insights')}>See insights <ArrowUpRight size={14} /></button>
        </div>

        <div className="metric-grid">
          <article className="metric">
            <div className="metric-head">
              <span className="icon-chip chip-rose"><Heart size={17} /></span>
              <span className="metric-label">Mood</span>
            </div>
            <strong className="metric-value">{MOODS.find((mood) => mood.value === log.mood)?.label ?? 'Not logged'}</strong>
            <p className="metric-sub">{log.mood ? 'Noted for today' : 'How are you, honestly?'}</p>
            <div className="mood-picker" role="group" aria-label="Mood check-in">
              {MOODS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  className={log.mood === value ? 'is-active' : ''}
                  aria-pressed={log.mood === value}
                  aria-label={label}
                  title={label}
                  onClick={() => setMood(value)}
                >
                  <Icon size={17} strokeWidth={1.7} />
                </button>
              ))}
            </div>
          </article>

          <article className="metric">
            <div className="metric-head">
              <span className="icon-chip chip-sky"><Droplets size={17} /></span>
              <span className="metric-label">Water</span>
            </div>
            <strong className="metric-value">{litres(log.water)}<small> L</small></strong>
            <p className="metric-sub">of a {litres(settings.waterGoal)} L daily goal</p>
            <div
              className="glass-row"
              role="group"
              aria-label="Water glasses"
              style={{ gridTemplateColumns: `repeat(${settings.waterGoal}, 1fr)` }}
            >
              {Array.from({ length: settings.waterGoal }, (_, index) => (
                <button
                  key={index}
                  className={index < log.water ? 'is-filled' : ''}
                  aria-label={`Set water to ${index + 1} glasses`}
                  onClick={() => addWater(index + 1 - log.water)}
                >
                  <Droplets size={12} />
                </button>
              ))}
            </div>
            <div className="stepper">
              <button aria-label="Remove a glass" onClick={() => addWater(-1)}><Minus size={14} /></button>
              <span>{log.water} / {settings.waterGoal} glasses</span>
              <button aria-label="Add a glass" onClick={() => addWater(1)}><Plus size={14} /></button>
            </div>
          </article>

          <article className="metric">
            <div className="metric-head">
              <span className="icon-chip chip-moss"><Activity size={17} /></span>
              <span className="metric-label">Movement</span>
            </div>
            <strong className="metric-value">{totalMinutes}<small> min</small></strong>
            <p className="metric-sub">of a {settings.movementGoal} min goal today</p>
            <div className="meter" aria-hidden="true"><i style={{ width: `${Math.min(100, (totalMinutes / settings.movementGoal) * 100)}%` }} /></div>
            <div className="chip-row">
              <button className="chip" onClick={() => addWorkout('Easy walk', 20)}>Walk · 20</button>
              <button className="chip" onClick={() => addWorkout('Stretch', 10)}>Stretch · 10</button>
            </div>
          </article>

          <article className="metric metric-sleep">
            <div className="metric-head">
              <span className="icon-chip chip-clay"><Moon size={17} /></span>
              <span className="metric-label">Sleep</span>
            </div>
            <strong className="metric-value">
              {log.sleep?.hours ?? '—'}<small>{log.sleep?.hours ? ' h' : ''}</small>
            </strong>
            <p className="metric-sub">
              {log.sleep?.quality
                ? `Felt ${SLEEP_QUALITY[log.sleep.quality - 1].toLowerCase()}`
                : log.sleep?.hours
                  ? 'Hours noted'
                  : 'How did the night go?'}
            </p>
            <div className="sleep-scale" role="group" aria-label="Sleep quality">
              {SLEEP_QUALITY.map((label, index) => (
                <button
                  key={label}
                  className={log.sleep?.quality === index + 1 ? 'is-active' : ''}
                  aria-label={`Sleep quality: ${label}`}
                  aria-pressed={log.sleep?.quality === index + 1}
                  onClick={() => setSleep(log.sleep?.hours ?? null, index + 1)}
                >
                  <i style={{ height: `${5 + index * 4}px` }} />
                </button>
              ))}
            </div>
            <div className="stepper">
              <button
                aria-label="Half an hour less sleep"
                disabled={!log.sleep?.hours}
                onClick={() => setSleep((log.sleep?.hours ?? 0) - 0.5, log.sleep?.quality ?? null)}
              >
                <Minus size={14} />
              </button>
              <span>
                {log.sleep?.hours
                  ? `${log.sleep.hours} h noted`
                  : log.sleep?.quality
                    ? 'Quality noted'
                    : 'Hours not logged'}
              </span>
              <button
                aria-label={log.sleep?.hours ? 'Half an hour more sleep' : 'Log seven hours of sleep'}
                onClick={() => setSleep(log.sleep?.hours === null || log.sleep?.hours === undefined ? 7 : log.sleep.hours + 0.5, log.sleep?.quality ?? null)}
              >
                <Plus size={14} />
              </button>
            </div>
          </article>
        </div>
      </section>

      <section className="split-grid">
        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">A few good things</p>
              <h2 className="section-title">Your daily rhythm</h2>
            </div>
            <span className="pill">{completed} of {habits.length} done</span>
          </div>
          <div className="habit-list">
            {habits.map((habit) => {
              const Icon = habitIcon(habit.icon)
              const done = log.checks.includes(habit.name)
              return (
                <button key={habit.name} className={`habit ${done ? 'is-done' : ''}`} onClick={() => toggleHabit(habit.name)} aria-pressed={done}>
                  <span className="habit-icon"><Icon size={16} /></span>
                  <span className="habit-name">{habit.name}</span>
                  <span className="habit-check">{done && <Check size={12} />}</span>
                </button>
              )
            })}
          </div>
          <div className="panel-foot">
            <span><Sparkles size={14} /> Consistency counts more than perfection.</span>
            <button className="text-link" onClick={() => setPage('Habits')}>Manage <ArrowRight size={13} /></button>
          </div>
        </article>

        <article className="panel">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Fuel that feels good</p>
              <h2 className="section-title">Nourishment</h2>
            </div>
            <span className="pill">{log.meals.length} logged</span>
          </div>

          {log.meals.length === 0 ? (
            <div className="empty">
              <span className="empty-icon"><Sun size={18} /></span>
              <b>Nothing logged yet</b>
              <p>Add the first thing you ate. No calorie maths, just a note.</p>
            </div>
          ) : (
            <ul className="meal-list">
              {log.meals.map((meal) => (
                <li key={meal.id} className="meal-row">
                  <span className="meal-thumb"><Sun size={17} /></span>
                  <span className="meal-copy">
                    <b>{meal.name}</b>
                    <small>{meal.kind} · {meal.time}</small>
                  </span>
                  <button className="icon-ghost" aria-label={`Remove ${meal.name}`} onClick={() => removeMeal(meal.id)}>
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form className="quick-add" onSubmit={submitMeal}>
            <input value={mealDraft} onChange={(event) => setMealDraft(event.target.value)} placeholder="Add a meal or snack…" aria-label="Meal name" />
            <button className="btn btn-dark" type="submit" disabled={!mealDraft.trim()}><Plus size={15} /> Log</button>
          </form>

          <div className="chip-row chip-row-wrap">
            {MEAL_PRESETS.map((preset) => (
              <button key={preset} className="chip" onClick={() => addMeal(preset)}>{preset}</button>
            ))}
          </div>
          <p className="panel-note"><ShieldCheck size={14} /> Food is fuel, not a score.</p>
        </article>
      </section>

      <section className="nudge">
        <span className="nudge-mark"><Sparkles size={18} /></span>
        <div>
          <b>Today’s nudge</b>
          <p>{coach?.message ?? 'Choose one small, comfortable step today. A short walk, a glass of water, an early night — any of them counts.'}</p>
        </div>
        <button className="btn btn-lime" onClick={() => setPage('Insights')}>
          More guidance <ArrowRight size={15} />
        </button>
      </section>
    </div>
  )
}
