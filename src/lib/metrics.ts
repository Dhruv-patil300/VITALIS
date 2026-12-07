import { dayKey, lastDays } from './date'

export type DayLike = {
  checks: string[]
  water: number
  meals: unknown[]
  workouts: { minutes: number }[]
  mood: number | null
  routine: string[]
  sleep?: { hours: number | null; quality: number | null } | null
}

/** Whether a day has anything worth showing in a chart or streak. */
export function dayHasData(day: DayLike | null | undefined): boolean {
  if (!day) return false
  return day.checks.length > 0 || day.water > 0 || day.meals.length > 0 || day.workouts.length > 0
    || day.mood !== null || day.routine.length > 0
    || Boolean(day.sleep && ((day.sleep.hours ?? 0) > 0 || day.sleep.quality !== null))
}

export function clampWater(value: number, goal: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(Math.max(1, goal), Math.round(value)))
}

export function waterPercent(water: number, goal: number): number {
  return Math.round((Math.max(0, water) / Math.max(1, goal)) * 100)
}

export function completionPercent(done: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((Math.max(0, Math.min(done, total)) / total) * 100)
}

/**
 * Consecutive days with at least one check-in, counting back from today.
 * An empty today does not break the streak yet; an empty yesterday does.
 */
export function streakFrom(days: Record<string, { checks: string[] }>, today = new Date()): number {
  let count = 0
  const cursor = new Date(today)
  for (let index = 0; index < 365; index += 1) {
    const checked = (days[dayKey(cursor)]?.checks.length ?? 0) > 0
    if (checked) count += 1
    else if (index > 0) break
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}

export type HabitRate = { name: string; done: number; total: number; percent: number }

/** How often each habit was checked in across the last `days` days. */
export function habitRates(
  days: Record<string, { checks: string[] }>,
  habits: { name: string }[],
  span = 30,
  end = new Date(),
): HabitRate[] {
  const window = lastDays(span, end)
  return habits.map((habit) => {
    const done = window.filter(({ key }) => (days[key]?.checks ?? []).includes(habit.name)).length
    return { name: habit.name, done, total: span, percent: completionPercent(done, span) }
  })
}

export type HeatDay = { key: string; label: string; date: Date; count: number; level: 0 | 1 | 2 | 3 | 4 }

/** Five levels from a day's check-in count, tuned for a compact grid. */
export function heatLevel(count: number, total: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0
  if (total <= 1) return 4
  const ratio = count / total
  if (ratio <= 0.25) return 1
  if (ratio <= 0.5) return 2
  if (ratio <= 0.75) return 3
  return 4
}

export function heatmap(
  days: Record<string, { checks: string[] }>,
  span: number,
  habitCount: number,
  end = new Date(),
): HeatDay[] {
  return lastDays(span, end).map(({ key, label, date }) => {
    const count = (days[key]?.checks ?? []).length
    return { key, label, date, count, level: heatLevel(count, habitCount) }
  })
}
