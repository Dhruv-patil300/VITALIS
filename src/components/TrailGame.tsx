import { useEffect, useRef, useState } from 'react'
import {
  Activity, Check, Droplets, Flame, Footprints, GlassWater, Moon, Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { lastDays, shortDateLabel } from '../lib/date'
import { readJson, writeJson } from '../lib/storage'
import { useWellness } from '../lib/wellness'

/**
 * The daily trail: a small game whose six stops are already part of the day.
 * Logging a stop moves the route; the trail only fills when the day really did.
 */
const VIEW = { width: 720, height: 240 }
const PATH =
  'M 54 200 C 100 184 130 128 176 120 C 222 112 258 178 300 190 ' +
  'C 342 202 382 118 430 112 C 478 106 524 174 566 176 C 608 178 640 122 668 74'
const STOP_POINTS = [
  { x: 54, y: 200 },
  { x: 176, y: 120 },
  { x: 300, y: 190 },
  { x: 430, y: 112 },
  { x: 566, y: 176 },
  { x: 668, y: 74 },
]
const EVEN_FILL = [0, 20, 40, 60, 80, 100]

type TrailStop = {
  key: string
  label: string
  hint: string
  Icon: LucideIcon
  done: boolean
  actionLabel: string
  run: () => void
}

export function TrailGame() {
  const {
    log, completed, settings, addWater, addWorkout, setSleep, setPage,
    isToday, selectedDate, goToToday, streak,
  } = useWellness()
  const [fill, setFill] = useState<number[]>(EVEN_FILL)
  const [walked, setWalked] = useState<string[]>(() => {
    const stored = readJson<unknown>('vitalis-trails', [])
    return Array.isArray(stored) ? stored.filter((key): key is string => typeof key === 'string') : []
  })
  const pathRef = useRef<SVGPathElement>(null)

  // Where each stop really sits along the curve, so the walked route ends on the stop.
  useEffect(() => {
    const path = pathRef.current
    if (!path || typeof path.getTotalLength !== 'function') return
    const total = path.getTotalLength()
    if (!total) return
    const steps = 300
    const measured = STOP_POINTS.map((stop) => {
      let best = 0
      let distance = Number.POSITIVE_INFINITY
      for (let step = 0; step <= steps; step += 1) {
        const point = path.getPointAtLength((total * step) / steps)
        const dx = point.x - stop.x
        const dy = point.y - stop.y
        const next = dx * dx + dy * dy
        if (next < distance) {
          distance = next
          best = step
        }
      }
      return (best / steps) * 100
    })
    setFill(measured)
  }, [])

  const minutes = log.workouts.reduce((sum, workout) => sum + workout.minutes, 0)
  const slept = Boolean(log.sleep && ((log.sleep.hours ?? 0) > 0 || log.sleep.quality !== null))

  const stops: TrailStop[] = [
    {
      key: 'sip',
      label: 'Sip',
      hint: 'One glass of water, nothing more.',
      Icon: GlassWater,
      done: log.water >= 1,
      actionLabel: 'Pour a glass',
      run: () => addWater(1),
    },
    {
      key: 'stretch',
      label: 'Stretch',
      hint: 'Ten minutes of movement.',
      Icon: Activity,
      done: minutes >= 10,
      actionLabel: 'Stretch · 10 min',
      run: () => addWorkout('Stretch', 10),
    },
    {
      key: 'ritual',
      label: 'Ritual',
      hint: 'One part of your daily rhythm.',
      Icon: Sparkles,
      done: completed >= 1,
      actionLabel: 'Open my rhythm',
      run: () => setPage('Habits'),
    },
    {
      key: 'walk',
      label: 'Walk',
      hint: 'Twenty minutes, inside or out.',
      Icon: Footprints,
      done: minutes >= 20,
      actionLabel: 'Walk · 20 min',
      run: () => addWorkout('Easy walk', 20),
    },
    {
      key: 'full-day',
      label: 'Full day',
      hint: `All ${settings.waterGoal} glasses of water.`,
      Icon: Droplets,
      done: log.water >= settings.waterGoal,
      actionLabel: 'One more glass',
      run: () => addWater(1),
    },
    {
      key: 'rest',
      label: 'Rest',
      hint: 'Note the night you had.',
      Icon: Moon,
      done: slept,
      actionLabel: 'Log a 7 h night',
      run: () => setSleep(log.sleep?.hours ?? 7, log.sleep?.quality ?? null),
    },
  ]

  const leading = stops.findIndex((stop) => !stop.done)
  const allDone = leading === -1
  const next = allDone ? null : stops[leading]
  const NextIcon = next?.Icon ?? Sparkles
  const progress = allDone ? 100 : (fill[leading] ?? EVEN_FILL[leading])

  useEffect(() => {
    if (!allDone || !isToday) return
    setWalked((prev) => (prev.includes(selectedDate) ? prev : [...prev, selectedDate].slice(-90)))
  }, [allDone, isToday, selectedDate])
  useEffect(() => {
    writeJson('vitalis-trails', walked)
  }, [walked])

  const week = lastDays(7)
  const walkedThisWeek = week.filter((day) => walked.includes(day.key)).length

  return (
    <section className="trail" aria-labelledby="trail-title">
      <div className="trail-copy">
        <p className="eyebrow trail-eyebrow"><span className="pulse" /> A small game</p>
        <h2 className="trail-title" id="trail-title">Today’s trail</h2>
        <p className="trail-lede">
          Six stops from the foot of the day to its rest — a sip, a stretch, your rhythm,
          a walk, the last glass, a night. Each one is already yours. Tap a stop and the
          trail moves with you.
        </p>

        {allDone ? (
          <div className="trail-done">
            <Sparkles size={18} />
            <div>
              <b>Trail walked.</b>
              <p>
                {isToday
                  ? 'The whole day, gently. Tomorrow’s trail opens at midnight — one sip is enough to start again.'
                  : 'Every stop on this day was walked.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="trail-next">
            <p className="trail-step">
              {isToday
                ? `Stop ${leading + 1} of ${stops.length} · next`
                : `${shortDateLabel(selectedDate)} · ${stops.filter((stop) => stop.done).length} of ${stops.length} stops`}
            </p>
            <div className="trail-next-row">
              <span className="trail-next-icon"><NextIcon size={17} strokeWidth={1.9} /></span>
              <span className="trail-next-copy">
                <b>{next?.label}</b>
                <span>{next?.hint}</span>
              </span>
              {isToday ? (
                <button className="btn btn-lime btn-sm" onClick={() => next?.run()}>
                  {next?.actionLabel}
                </button>
              ) : (
                <button className="btn btn-lime btn-sm" onClick={goToToday}>
                  Back to today
                </button>
              )}
            </div>
          </div>
        )}

        <div className="trail-foot">
          <span className="trail-days">
            <span><b>{walkedThisWeek}</b> of the last 7 trails walked</span>
            <span className="trail-flags" aria-hidden="true">
              {week.map((day) => (
                <i key={day.key} className={walked.includes(day.key) ? 'is-walked' : ''} />
              ))}
            </span>
          </span>
          <span className="trail-streak"><Flame size={11} /> {streak}-day streak</span>
        </div>
      </div>

      <div className="trail-map">
        <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" preserveAspectRatio="none">
          <defs>
            <linearGradient id="trail-hill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1c4130" />
              <stop offset="1" stopColor="#0d2118" />
            </linearGradient>
          </defs>
          <path
            d="M0 240 L0 198 C 84 180 150 208 236 218 C 322 228 372 174 470 184 C 552 192 616 212 720 202 L720 240 Z"
            fill="url(#trail-hill)"
          />
          <path
            d="M0 216 C 120 204 210 228 330 220 C 450 212 540 198 720 214"
            fill="none"
            stroke="rgba(167,221,179,0.16)"
            strokeWidth="1"
            strokeDasharray="1 6"
          />
          <path ref={pathRef} d={PATH} className="trail-route-base" pathLength={100} />
          <path
            d={PATH}
            className="trail-route-walked"
            pathLength={100}
            style={{ strokeDasharray: `${progress} 100` }}
          />
        </svg>

        {stops.map((stop, index) => {
          const point = STOP_POINTS[index]
          const style = {
            left: `${(point.x / VIEW.width) * 100}%`,
            top: `${(point.y / VIEW.height) * 100}%`,
          }
          const ahead = stop.done && !allDone && index > leading
          const className = `trail-stop ${stop.done ? 'is-done' : ''} ${ahead ? 'is-ahead' : ''} ${index === leading ? 'is-next' : ''}`
          const label = `Stop ${index + 1}, ${stop.label}. ${stop.done ? 'Walked.' : stop.hint}`
          const content = (
            <>
              {stop.done
                ? <Check size={15} strokeWidth={2.4} />
                : <stop.Icon size={15} strokeWidth={1.9} />}
              <span className="trail-stop-label">{stop.label}</span>
            </>
          )

          if (!stop.done && isToday) {
            return (
              <button
                key={stop.key}
                className={className}
                style={style}
                onClick={stop.run}
                aria-label={`${label} ${stop.actionLabel}.`}
                title={stop.hint}
              >
                {content}
              </button>
            )
          }
          return (
            <span key={stop.key} className={className} style={style} role="img" aria-label={label}>
              {content}
            </span>
          )
        })}
      </div>
    </section>
  )
}
