const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, '')
const API_BASE = configuredBase ? (configuredBase.endsWith('/api') ? configuredBase : `${configuredBase}/api`) : '/api'

export type ServerProfile = {
  first_name: string
  last_name: string
  goal: string
  age_range: string
  diet_preference: string
}

export type ServerHabit = { habit_name: string; completed: boolean }

export type ServerSummary = {
  date: string
  habits: ServerHabit[]
  water_glasses: number
  meals: { id: string; name: string; meal_type: string; logged_at: string }[]
  workouts: { id: string; activity: string; minutes: number; logged_at: string }[]
  mood: number | null
  sleep: { hours: number | null; quality: number | null } | null
  routine: string[]
  habit_defs: { name: string; icon: string; position: number }[]
  profile: ServerProfile | null
}

export type ServerSettings = {
  water_goal: number
  movement_goal: number
  weekly_movement_goal: number
  reminder_time: string
  notifications: boolean
}

export type ServerJournalEntry = { id: number; logged_on: string; notes: string }

export type CoachMessage = { provider: string; message: string; medical_notice: string }

export type CoachContext = {
  water: number
  water_goal: number
  movement: number
  habits_done: number
  habits_total: number
  streak: number
  sleep_hours: number
  hour: number
}

/** `synced` reached the API, `queued` is waiting in the outbox, `local` was rejected. */
export type SyncResult = 'synced' | 'queued' | 'local'

export type Backup = {
  version: number
  exportedAt?: string
  profile?: unknown
  settings?: unknown
  habits?: unknown
  days?: Record<string, unknown>
}

export type CoachPayload = { goal: string; focus?: string; context?: CoachContext }

function reportNetwork(online: boolean) {
  window.dispatchEvent(new CustomEvent('vitalis:api-status', { detail: { online } }))
}

// --- offline outbox ---------------------------------------------------------

type QueuedOp = { id: string; key: string; method: 'POST' | 'PUT' | 'DELETE'; path: string; body?: unknown }

const OUTBOX_KEY = 'vitalis-outbox'
let flushing = false

function readQueue(): QueuedOp[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? (parsed as QueuedOp[]) : []
  } catch {
    return []
  }
}

function writeQueue(ops: QueuedOp[]): void {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(ops))
  } catch {
    // A full quota should never break logging.
  }
  emitQueue()
}

function emitQueue(): void {
  window.dispatchEvent(new CustomEvent('vitalis:outbox', { detail: { pending: readQueue().length } }))
}

export function pendingOps(): number {
  return readQueue().length
}

export function subscribeOutbox(listener: (pending: number) => void): () => void {
  const handler = (event: Event) => listener((event as CustomEvent<{ pending: number }>).detail.pending)
  window.addEventListener('vitalis:outbox', handler)
  return () => window.removeEventListener('vitalis:outbox', handler)
}

function keyFor(method: QueuedOp['method'], path: string, body?: unknown): string {
  const data = (body ?? {}) as Record<string, unknown>
  if (path === '/habits/rename') return `habit-rename:${data.old_name ?? ''}`
  if (path === '/meals' && typeof data.client_id === 'string') return `meal:${data.client_id}`
  if (path.startsWith('/meals/')) return `meal:${path.slice('/meals/'.length)}`
  if (path === '/workouts' && typeof data.client_id === 'string') return `workout:${data.client_id}`
  if (path.startsWith('/workouts/')) return `workout:${path.slice('/workouts/'.length)}`
  if (path === '/water') return `water:${String(data.logged_on)}`
  if (path === '/mood') return `mood:${String(data.logged_on)}`
  if (path === '/sleep') return `sleep:${String(data.logged_on)}`
  if (path === '/routine') return `routine:${String(data.step)}:${String(data.logged_on)}`
  if (path === '/habits') return method === 'PUT' ? 'habits' : `habit:${String(data.habit_name)}:${String(data.logged_on)}`
  if (path.startsWith('/habits/')) return `habit:${path.slice('/habits/'.length)}`
  return `${method}:${path}`
}

function enqueue(op: { method: QueuedOp['method']; path: string; body?: unknown }): void {
  const key = keyFor(op.method, op.path, op.body)
  const queue = readQueue().filter((item) => item.key !== key)
  queue.push({ ...op, key, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` })
  writeQueue(queue.slice(-400))
}

function dropKey(key: string): void {
  const queue = readQueue()
  const next = queue.filter((item) => item.key !== key)
  if (next.length !== queue.length) writeQueue(next)
}

async function send(op: { method: QueuedOp['method']; path: string; body?: unknown }): Promise<{ ok: boolean; retry: boolean }> {
  try {
    const response = await fetch(`${API_BASE}${op.path}`, {
      method: op.method,
      headers: op.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: op.body === undefined ? undefined : JSON.stringify(op.body),
      signal: AbortSignal.timeout(5000),
    })
    reportNetwork(response.status < 500)
    if (response.ok || (response.status >= 400 && response.status < 500)) return { ok: true, retry: false }
    return { ok: false, retry: true }
  } catch {
    reportNetwork(false)
    return { ok: false, retry: true }
  }
}

/** Send everything queued while the API was unreachable. Safe to call often. */
export async function flushOutbox(): Promise<void> {
  if (flushing) return
  const queue = readQueue()
  if (queue.length === 0) return
  flushing = true
  try {
    for (const op of queue) {
      const result = await send(op)
      if (result.ok) {
        writeQueue(readQueue().filter((item) => item.id !== op.id))
        continue
      }
      if (result.retry) break
    }
  } finally {
    flushing = false
    emitQueue()
  }
}

async function mutate(path: string, body: unknown, method: QueuedOp['method'] = 'POST'): Promise<SyncResult> {
  const key = keyFor(method, path, body)
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    })
    reportNetwork(response.status < 500)
    if (response.ok) {
      dropKey(key)
      return 'synced'
    }
    if (response.status >= 500) {
      enqueue({ method, path, body })
      return 'queued'
    }
    return 'local'
  } catch {
    reportNetwork(false)
    enqueue({ method, path, body })
    return 'queued'
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(`${API_BASE}${path}`, { ...init, signal: AbortSignal.timeout(4000) })
    reportNetwork(response.status < 500)
    return response.ok ? ((await response.json()) as T) : null
  } catch {
    reportNetwork(false)
    return null
  }
}

function post<T>(path: string, body: unknown): Promise<T | null> {
  return request<T>(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
}

export const api = {
  // reads
  summary: (on?: string) => request<ServerSummary>(`/summary${on ? `?on=${on}` : ''}`),
  history: (days = 60) => request<{ days: ServerSummary[]; profile: ServerProfile | null }>(`/history?days=${days}`),
  settings: () => request<ServerSettings>('/settings'),
  habitDefs: () => request<{ habits: { name: string; icon: string; position: number }[] }>('/habits'),
  journal: (limit = 30) => request<{ entries: ServerJournalEntry[] }>(`/skin-journal?limit=${limit}`),
  exportAll: () => request<Backup>('/export'),

  // coaching
  coach: (goal: string, focus = 'general', context?: CoachContext) =>
    post<CoachMessage>('/coach/suggest', { goal, focus, context }),

  // writes (queued when the API is unreachable)
  saveProfile: (profile: { first_name: string; last_name?: string; goal: string; age_range?: string; diet_preference?: string }) =>
    mutate('/profiles', profile),
  syncHabit: (habit_name: string, completed: boolean, logged_on: string) =>
    mutate('/habits', { habit_name, completed, logged_on }),
  syncWater: (glasses: number, logged_on: string) => mutate('/water', { glasses, logged_on }),
  syncMood: (mood: number, logged_on: string) => mutate('/mood', { mood, logged_on }),
  syncSleep: (hours: number | null, quality: number | null, logged_on: string) =>
    mutate('/sleep', { hours: hours ?? 0, quality, logged_on }),
  syncRoutine: (step: string, completed: boolean, logged_on: string) =>
    mutate('/routine', { step, completed, logged_on }),
  syncMeal: (meal: { id: string; name: string; kind: string; time: string }, logged_on: string) =>
    mutate('/meals', { client_id: meal.id, name: meal.name, meal_type: meal.kind, logged_on, time: meal.time }),
  syncWorkout: (workout: { id: string; name: string; minutes: number; time: string }, logged_on: string) =>
    mutate('/workouts', { client_id: workout.id, activity: workout.name, minutes: workout.minutes, logged_on, time: workout.time }),
  removeMeal: (id: string) => mutate(`/meals/${encodeURIComponent(id)}`, undefined, 'DELETE'),
  removeWorkout: (id: string) => mutate(`/workouts/${encodeURIComponent(id)}`, undefined, 'DELETE'),
  saveHabitDefs: (habits: { name: string; icon: string; position: number }[]) => mutate('/habits', { habits }, 'PUT'),
  renameHabit: (oldName: string, newName: string) => mutate('/habits/rename', { old_name: oldName, new_name: newName }),
  removeHabit: (name: string) => mutate(`/habits/${encodeURIComponent(name)}`, undefined, 'DELETE'),
  saveSettings: (settings: ServerSettings) => mutate('/settings', settings, 'PUT'),
  logSkinNote: (notes: string, on: string) => mutate('/skin-journal', { notes, logged_on: on, skin_photo_consent: false }),
  importAll: (backup: Backup) => mutate('/import', backup),
}
