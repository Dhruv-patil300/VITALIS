import type { CSSProperties } from 'react'
import { Activity, ArrowRight, Droplets, Moon } from 'lucide-react'
import { shortDateLabel } from '../lib/date'
import { litres } from '../lib/format'
import { useWellness } from '../lib/wellness'

/** The week as a shape: each day's habits, water and sleep together. Overview owns the day, Insights the month. */
export function Dashboard() {
  const {
    habits, log, settings, weekMinutes, history, waterTrend, sleepTrend, heat,
    setPage, isToday, selectedDate, goToToday,
  } = useWellness()

  const weekChecks = history.reduce((sum, day) => sum + day.count, 0)
  const weekTarget = Math.max(1, habits.length * 7)
  const waterWeek = waterTrend.slice(-7).reduce((sum, day) => sum + day.water, 0)
  const waterDays = waterTrend.slice(-7).filter((day) => day.water >= settings.waterGoal).length
  const nights = sleepTrend.slice(-7).filter((day) => day.hours > 0 || day.quality !== null).length
  const sleepNights = sleepTrend.filter((day) => day.hours > 0)
  const sleepAverage = sleepNights.length
    ? Math.round((sleepNights.reduce((sum, day) => sum + day.hours, 0) / sleepNights.length) * 10) / 10
    : null

  const previousChecks = heat.slice(-14, -7).reduce((sum, day) => sum + day.count, 0)
  const previousWater = waterTrend.slice(0, 7).reduce((sum, day) => sum + day.water, 0)
  const checkDelta = weekChecks - previousChecks
  const waterDelta = Math.round((waterWeek - previousWater) * 100) / 100

  const week = history.map((day) => {
    const night = sleepTrend.find((entry) => entry.key === day.key)
    return {
      ...day,
      water: waterTrend.find((entry) => entry.key === day.key)?.water ?? 0,
      sleep: night?.hours ?? 0,
      quality: night?.quality ?? null,
      ratio: habits.length === 0 ? 0 : day.count / habits.length,
    }
  })

  const balance = [
    {
      label: 'Habits kept',
      hint: `${weekChecks} of ${weekTarget}`,
      percent: (weekChecks / weekTarget) * 100,
    },
    {
      label: 'Water',
      hint: `${litres(waterWeek)} of ${litres(settings.waterGoal * 7)} L`,
      percent: (waterWeek / Math.max(1, settings.waterGoal * 7)) * 100,
    },
    {
      label: 'Movement',
      hint: `${weekMinutes} of ${settings.movementGoal * 7} min`,
      percent: (weekMinutes / Math.max(1, settings.movementGoal * 7)) * 100,
    },
    {
      label: 'Nights noted',
      hint: nights === 7 ? 'all seven' : `${nights} of 7`,
      percent: (nights / 7) * 100,
    },
  ]

  return (
    <div className="stack dash">
      <header className="dash-head">
        <div>
          <p className="eyebrow dash-eyebrow">Dashboard · the week</p>
          <h1 className="display display-sm">Seven days, one shape.</h1>
          <p className="lede">
            A slower read than today: how the week actually filled in — habits, water, movement and nights together.
          </p>
        </div>
        {!isToday && (
          <button className="btn btn-ghost btn-sm" onClick={goToToday}>
            Back to today <ArrowRight size={14} />
          </button>
        )}
      </header>

      <article className="dash-week panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Habits, water, sleep</p>
            <h2 className="section-title">The week, day by day</h2>
          </div>
          <span className="pill">{weekChecks} check-ins</span>
        </div>

        <div className="week-track" role="img" aria-label="Habit completion for each day of this week, with water and sleep marks">
          {week.map((day, index) => (
            <div
              key={day.key}
              className={`week-col ${day.key === selectedDate ? 'is-selected' : ''} ${day.key === history[history.length - 1]?.key && isToday ? 'is-today' : ''}`}
              style={{ '--i': index } as CSSProperties}
              title={`${shortDateLabel(day.key)}: ${day.count} of ${habits.length} habits · ${day.water} glasses${day.sleep || day.quality ? ` · ${day.sleep ? `${day.sleep} h sleep` : 'sleep quality noted'}` : ''}`}
            >
              <span className="week-col-value">{day.count || ''}</span>
              <div className="week-col-track">
                <i style={{ height: `${day.count > 0 ? Math.max(8, day.ratio * 100) : 0}%` }} />
              </div>
              <span className="week-col-day">{day.label}</span>
              <div className="week-col-marks">
                <i className={day.water >= settings.waterGoal ? 'is-on water' : day.water > 0 ? 'is-partial water' : 'water'} />
                <i className={day.sleep > 0 || day.quality ? 'is-on sleep' : 'sleep'} />
              </div>
            </div>
          ))}
        </div>

        <div className="week-legend">
          <span><i className="dot-moss" /> habits kept</span>
          <span><i className="dot-sky" /> water at goal</span>
          <span><i className="dot-clay" /> night noted</span>
        </div>

        {weekChecks === 0 && (
          <p className="week-empty-note">Nothing checked in yet — the week is one tap wide.</p>
        )}

        <div className="week-summary">
          <div>
            <b>{Math.round((weekChecks / weekTarget) * 100)}<small>%</small></b>
            <span>of the week’s check-ins</span>
          </div>
          <div>
            <b>{waterDays}<small>/7</small></b>
            <span>days at your water goal</span>
          </div>
          <div>
            <b>{sleepAverage ? `${sleepAverage} h` : '—'}</b>
            <span>{sleepNights.length ? 'average night' : 'no nights noted yet'}</span>
          </div>
        </div>
      </article>

      <section className="dash-split">
        <article className="panel dash-balance">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Across seven days</p>
              <h2 className="section-title">What the week is made of</h2>
            </div>
          </div>
          <ul className="balance-list">
            {balance.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                <div className="balance-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.max(0, row.percent))}%` }} /></div>
                <small>{row.hint}</small>
              </li>
            ))}
          </ul>
        </article>

        <article className="panel dash-compare">
          <div className="panel-head">
            <div>
              <p className="eyebrow">Then and now</p>
              <h2 className="section-title">This week, next to last</h2>
            </div>
          </div>
          <div className="compare-list">
            <div>
              <span>Check-ins</span>
              <b>{weekChecks}</b>
              <small className={checkDelta >= 0 ? 'is-up' : 'is-down'}>
                {checkDelta === 0 ? 'same as last week' : `${checkDelta > 0 ? '+' : ''}${checkDelta} vs last week`}
              </small>
            </div>
            <div>
              <span>Water</span>
              <b>{litres(waterWeek)} L</b>
              <small className={waterDelta >= 0 ? 'is-up' : 'is-down'}>
                {waterDelta === 0 ? 'same as last week' : `${waterDelta > 0 ? '+' : ''}${litres(waterDelta)} L vs last week`}
              </small>
            </div>
            <div>
              <span>Nights noted</span>
              <b>{nights}<small>/7</small></b>
              <small>{nights ? 'quality counts too' : 'note a night on Overview'}</small>
            </div>
          </div>
          <div className="compare-foot">
            <span><Activity size={13} /> {weekMinutes} min moved · <Droplets size={13} /> {litres(log.water)} L today</span>
            <button className="text-link" onClick={() => setPage('Insights')}>
              See the month <ArrowRight size={13} />
            </button>
          </div>
        </article>
      </section>

      <p className="panel-note dash-note">
        <Moon size={13} /> A day with only a sleep quality noted still counts as logged — hours can follow later.
      </p>
    </div>
  )
}
