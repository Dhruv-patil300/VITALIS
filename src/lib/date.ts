/** Local calendar key, e.g. 2026-12-07 (never UTC, so late evenings stay on the right day). */
export function dayKey(date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Parse a local day key back into a local midnight date. */
export function fromDayKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

export function startOfWeek(date = new Date()): Date {
  const copy = new Date(date)
  const offset = (copy.getDay() + 6) % 7 // Monday-first
  copy.setDate(copy.getDate() - offset)
  copy.setHours(0, 0, 0, 0)
  return copy
}

export function lastDays(count: number, end = new Date()): { key: string; label: string; date: Date }[] {
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(end)
    date.setHours(12, 0, 0, 0)
    date.setDate(date.getDate() - (count - 1 - index))
    return { key: dayKey(date), label: labels[date.getDay()], date }
  })
}

export function weekDays(anchor = new Date()): { key: string; label: string; num: number; date: Date }[] {
  const start = startOfWeek(anchor)
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return { key: dayKey(date), label: labels[index], num: date.getDate(), date }
  })
}

export function todayLabel(): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
}

/** "Monday, December 7" for any day key. */
export function dateLabel(key: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(fromDayKey(key))
}

/** "Mon 7 Dec" for a compact chip. */
export function shortDateLabel(key: string): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(fromDayKey(key))
}

/** "1–7 December" for a week strip heading. */
export function rangeLabel(from: Date, to: Date): string {
  const start = new Intl.DateTimeFormat('en-US', { day: 'numeric' }).format(from)
  const end = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'long' }).format(to)
  return `${start}–${end}`
}

export function greeting(date = new Date()): string {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function clockLabel(): string {
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date())
}
