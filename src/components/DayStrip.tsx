import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { lastDays, rangeLabel } from '../lib/date'
import { useWellness } from '../lib/wellness'

/**
 * A week strip that lets every page look at, and backfill, any recent day.
 * Without it the app could only ever edit today.
 */
export function DayStrip() {
  const { selectedDate, selectDate, goToToday, isToday, countOn, todayKey, pending } = useWellness()
  const [weeksBack, setWeeksBack] = useState(0)

  const end = new Date()
  end.setDate(end.getDate() - weeksBack * 7)
  const days = lastDays(7, end)
  const month = new Intl.DateTimeFormat('en-US', { month: 'long' }).format(days[6].date)

  return (
    <div className="daybar" role="group" aria-label="Choose a day">
      <div className="daybar-inner">
        <button
          className="daybar-step"
          aria-label="Show the previous week"
          onClick={() => setWeeksBack((value) => Math.min(8, value + 1))}
        >
          <ChevronLeft size={15} />
        </button>

        <div className="daybar-week">
          <div className="daybar-head">
            <p className="daybar-label">{weeksBack === 0 ? 'This week' : rangeLabel(days[0].date, days[6].date)}</p>
            <span className="daybar-hint">{isToday ? month : `Earlier · ${month}`}</span>
          </div>
          <div className="daybar-days">
            {days.map((day) => {
              const count = countOn(day.key)
              const selected = day.key === selectedDate
              return (
                <button
                  key={day.key}
                  className={`daybar-day ${selected ? 'is-selected' : ''} ${day.key === todayKey ? 'is-today' : ''}`}
                  aria-pressed={selected}
                  aria-label={`${day.date.toDateString()}, ${count} habit${count === 1 ? '' : 's'} checked in`}
                  onClick={() => selectDate(day.key)}
                >
                  <span>{day.label}</span>
                  <b>{day.date.getDate()}</b>
                  <i className={count > 0 ? 'is-on' : ''} aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </div>

        <button
          className="daybar-step"
          aria-label="Show the next week"
          disabled={weeksBack === 0}
          onClick={() => setWeeksBack((value) => Math.max(0, value - 1))}
        >
          <ChevronRight size={15} />
        </button>

        <div className="daybar-actions">
          {!isToday && <button className="daybar-today" onClick={goToToday}>Back to today</button>}
          {pending > 0 && (
            <span className="daybar-pending" title="Saved on this device; the API will receive them when it returns">
              {pending} waiting to sync
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
