import { useEffect, useMemo, useRef, useState } from 'react'
import { Droplet, Flame, Play } from 'lucide-react'
import { dayKey } from '../lib/date'
import { readJson, writeJson } from '../lib/storage'

/**
 * One daily game, shared by Overview and Habits: thirty seconds of rain,
 * the same drops for the whole day. It is a small extra, not the point of the app.
 */
const GOAL = 12
const ROUND_MS = 30_000
const STORAGE_KEY = 'vitalis-rain'

type RainRecord = { days: Record<string, number>; best: number }
type Phase = 'idle' | 'playing' | 'done'
type Drop = { id: number; x: number; delay: number; fall: number }

function loadRecord(): RainRecord {
  const stored = readJson<Partial<RainRecord>>(STORAGE_KEY, {})
  const days: Record<string, number> = {}
  if (stored && typeof stored.days === 'object' && stored.days) {
    for (const [key, value] of Object.entries(stored.days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && typeof value === 'number') days[key] = value
    }
  }
  return { days, best: typeof stored?.best === 'number' ? stored.best : 0 }
}

function seedFrom(key: string): number {
  let hash = 2166136261
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0
  return () => {
    value = (value + 0x6d2b79f5) >>> 0
    let next = Math.imul(value ^ (value >>> 15), 1 | value)
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296
  }
}

function scheduleFor(key: string): Drop[] {
  const random = mulberry32(seedFrom(key))
  return Array.from({ length: 22 }, (_, index) => ({
    id: index,
    x: 7 + random() * 86,
    delay: 500 + index * 1180 + random() * 420,
    fall: 2700 - Math.min(1100, index * 50),
  }))
}

/** Consecutive days kept; an unplayed today does not break yesterday's streak yet. */
function streakIn(record: RainRecord): number {
  let count = 0
  const cursor = new Date()
  for (let index = 0; index < 400; index += 1) {
    const score = record.days[dayKey(cursor)]
    if (score !== undefined && score >= GOAL) count += 1
    else if (index > 0) break
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}

export function DailyRain() {
  const [today, setToday] = useState(dayKey)
  const initial = useMemo(loadRecord, [])
  const schedule = useMemo(() => scheduleFor(today), [today])
  const [record, setRecord] = useState<RainRecord>(initial)
  const [phase, setPhase] = useState<Phase>(initial.days[dayKey()] !== undefined ? 'done' : 'idle')
  const [drops, setDrops] = useState<Drop[]>([])
  const [caught, setCaught] = useState(0)
  const [left, setLeft] = useState(Math.round(ROUND_MS / 1000))
  const caughtRef = useRef(0)
  const timers = useRef<number[]>([])
  const finishing = useRef(false)

  const clearTimers = () => {
    for (const timer of timers.current) window.clearTimeout(timer)
    timers.current = []
  }

  useEffect(() => () => clearTimers(), [])

  // The day turns over in an open app too, so tomorrow's rain is fresh.
  useEffect(() => {
    const timer = window.setInterval(() => setToday(dayKey()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (phase === 'playing') return
    setPhase(record.days[today] !== undefined ? 'done' : 'idle')
  }, [today, record, phase])

  const finish = () => {
    if (finishing.current) return
    finishing.current = true
    clearTimers()
    setDrops([])
    setPhase('done')
    const stored = loadRecord()
    const score = Math.max(stored.days[today] ?? 0, caughtRef.current)
    const next: RainRecord = {
      days: { ...stored.days, [today]: score },
      best: Math.max(stored.best, score),
    }
    writeJson(STORAGE_KEY, next)
    setRecord(next)
  }

  const start = () => {
    clearTimers()
    finishing.current = false
    caughtRef.current = 0
    setCaught(0)
    setDrops([])
    setLeft(Math.round(ROUND_MS / 1000))
    setPhase('playing')

    for (const drop of schedule) {
      timers.current.push(window.setTimeout(() => {
        setDrops((prev) => [...prev, drop])
      }, drop.delay))
    }
    const ends = performance.now() + ROUND_MS
    timers.current.push(window.setInterval(() => {
      setLeft(Math.max(0, Math.ceil((ends - performance.now()) / 1000)))
    }, 250))
    timers.current.push(window.setTimeout(finish, ROUND_MS + 400))
  }

  const catchDrop = (id: number) => {
    setDrops((prev) => prev.filter((drop) => drop.id !== id))
    caughtRef.current += 1
    setCaught(caughtRef.current)
  }

  const passDrop = (id: number) => {
    setDrops((prev) => prev.filter((drop) => drop.id !== id))
  }

  const played = record.days[today] !== undefined
  const score = record.days[today] ?? 0
  const kept = score >= GOAL
  const streak = streakIn(record)

  return (
    <section className="rain panel" aria-labelledby="rain-title">
      <div className="rain-copy">
        <p className="eyebrow">A small game · daily drops</p>
        <h2 className="rain-title" id="rain-title">Catch the rain</h2>
        <p className="rain-lede">
          Thirty seconds of drops, the same rain for everyone today. Tap each drop
          before it reaches the water — {GOAL} is enough to keep the day.
        </p>
        <div className="rain-foot">
          <span><Flame size={11} /> {streak > 0 ? `${streak}-day streak` : 'a new streak'}</span>
          <span>best {record.best}</span>
        </div>
      </div>

      <div className={`rain-sky is-${phase}`}>
        <div className="rain-water" aria-hidden="true" />

        {phase === 'playing' && drops.map((drop) => (
          <button
            key={drop.id}
            className="rain-drop"
            style={{ left: `${drop.x}%`, animationDuration: `${drop.fall}ms` }}
            onClick={() => catchDrop(drop.id)}
            onAnimationEnd={(event) => {
              if (event.animationName === 'rain-fall') passDrop(drop.id)
            }}
            aria-label="Catch a drop"
          >
            <Droplet size={15} strokeWidth={1.9} />
          </button>
        ))}

        {phase === 'playing' && (
          <>
            <span className="rain-hud rain-hud-left">{left}s</span>
            <span className="rain-hud rain-hud-right">{caught} / {GOAL}</span>
          </>
        )}

        {phase === 'idle' && (
          <div className="rain-hint" aria-hidden="true">
            {[18, 43, 71].map((x, index) => (
              <span key={x} style={{ left: `${x}%`, top: `${14 + index * 16}%` }}>
                <Droplet size={index === 1 ? 12 : 10} strokeWidth={1.7} />
              </span>
            ))}
          </div>
        )}

        {phase === 'idle' && (
          <div className="rain-cover">
            <button className="btn btn-dark btn-sm" onClick={start}>
              <Play size={13} /> Play today’s rain
            </button>
            <span>30 seconds · {GOAL} drops to keep the day</span>
          </div>
        )}

        {phase === 'done' && (
          <div className={`rain-cover rain-cover-done ${kept ? 'is-kept' : ''}`}>
            <b>{score}<small> drops</small></b>
            <span>
              {kept
                ? `${streak}-day streak kept`
                : `${Math.max(0, GOAL - score)} more would have kept it`}
            </span>
            <em>{played ? 'Tomorrow’s rain is new.' : 'Today’s rain is still waiting.'}</em>
            {!kept && (
              <button className="btn btn-ghost btn-sm" onClick={start}>One more try</button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
