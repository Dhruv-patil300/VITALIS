import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  api, flushOutbox, pendingOps, subscribeOutbox,
  type Backup, type CoachContext, type CoachMessage, type ServerSummary,
} from './api'
import { clockLabel, dayKey, lastDays } from './date'
import { readJson, writeJson } from './storage'
import {
  clampWater, dayHasData, habitRates as computeHabitRates, heatmap,
  streakFrom, waterPercent, type HabitRate, type HeatDay,
} from './metrics'
import { newId } from './id'
import { requestNotificationPermission, showReminder } from './reminders'
import type { DayLog, Habit, HabitIcon, JournalEntry, Meal, Mood, Page, Settings, UserProfile, Workout } from '../types'

const DEFAULT_HABITS: Habit[] = [
  { name: 'Morning skincare', icon: 'sun' },
  { name: 'Drink 2L water', icon: 'water' },
  { name: 'Move your body', icon: 'walk' },
  { name: 'Wind down by 10', icon: 'moon' },
]

const ICON_BY_NAME: Record<string, HabitIcon> = {
  'Morning skincare': 'sun',
  'Drink 2L water': 'water',
  'Move your body': 'walk',
  'Wind down by 10': 'moon',
}

const ICONS: HabitIcon[] = ['sun', 'water', 'walk', 'moon', 'leaf', 'sparkles']

const SLEEP_QUALITY_WORDS = ['Restless', 'Light', 'Okay', 'Deep', 'Rested']

const EMPTY_LOG: DayLog = { checks: [], water: 0, meals: [], workouts: [], mood: null, sleep: null, routine: [] }

const DEFAULT_SETTINGS: Settings = {
  waterGoal: 8,
  movementGoal: 30,
  weeklyMovementGoal: 150,
  reminderTime: '20:00',
  notifications: false,
}

const HISTORY_DAYS = 60
const HEATMAP_DAYS = 35

function asIcon(value: unknown): HabitIcon {
  return ICONS.includes(value as HabitIcon) ? (value as HabitIcon) : 'leaf'
}

function normalizeHabits(input: unknown): Habit[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const habits: Habit[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object') continue
    const record = item as { name?: unknown; icon?: unknown }
    if (typeof record.name !== 'string') continue
    const name = record.name.trim().slice(0, 100)
    if (!name || seen.has(name.toLowerCase())) continue
    seen.add(name.toLowerCase())
    habits.push({ name, icon: record.icon ? asIcon(record.icon) : (ICON_BY_NAME[name] ?? 'leaf') })
  }
  return habits
}

function loadHabits(): Habit[] {
  const stored = readJson<unknown>('vitalis-habits', null)
  const habits = normalizeHabits(stored)
  return habits.length > 0 ? habits : DEFAULT_HABITS
}

function numberInRange(value: unknown, fallback: number, min: number, max: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(min, Math.min(max, Math.round(parsed))) : fallback
}

function normalizeSettings(input: unknown): Settings {
  if (!input || typeof input !== 'object') return DEFAULT_SETTINGS
  const raw = input as Partial<Settings>
  const reminder = typeof raw.reminderTime === 'string' && /^\d{2}:\d{2}$/.test(raw.reminderTime)
    ? raw.reminderTime
    : DEFAULT_SETTINGS.reminderTime
  return {
    waterGoal: numberInRange(raw.waterGoal, DEFAULT_SETTINGS.waterGoal, 1, 24),
    movementGoal: numberInRange(raw.movementGoal, DEFAULT_SETTINGS.movementGoal, 1, 600),
    weeklyMovementGoal: numberInRange(raw.weeklyMovementGoal, DEFAULT_SETTINGS.weeklyMovementGoal, 1, 3000),
    reminderTime: reminder,
    notifications: Boolean(raw.notifications),
  }
}

function loadSettings(): Settings {
  return normalizeSettings(readJson<unknown>('vitalis-settings', null))
}

function toSettings(remote: {
  water_goal: number
  movement_goal: number
  weekly_movement_goal: number
  reminder_time: string
  notifications: boolean
}): Settings {
  return normalizeSettings({
    waterGoal: remote.water_goal,
    movementGoal: remote.movement_goal,
    weeklyMovementGoal: remote.weekly_movement_goal,
    reminderTime: remote.reminder_time,
    notifications: remote.notifications,
  })
}

function toServerSettings(settings: Settings) {
  return {
    water_goal: settings.waterGoal,
    movement_goal: settings.movementGoal,
    weekly_movement_goal: settings.weeklyMovementGoal,
    reminder_time: settings.reminderTime,
    notifications: settings.notifications,
  }
}

function loadDays(): Record<string, DayLog> {
  const stored = readJson<Record<string, DayLog>>('vitalis-days', {})
  const days: Record<string, DayLog> = {}
  for (const [key, value] of Object.entries(stored)) {
    if (!value || typeof value !== 'object') continue
    days[key] = { ...EMPTY_LOG, ...value }
  }
  // Carry over data from the previous single-day storage keys, once.
  const legacyWater = localStorage.getItem('vitalis-water')
  const legacySnack = localStorage.getItem('vitalis-snack')
  if (legacyWater !== null || legacySnack === 'true') {
    const today = dayKey()
    if (!days[today]) {
      days[today] = {
        ...EMPTY_LOG,
        water: Math.max(0, Math.min(24, Number(legacyWater ?? 0) || 0)),
        meals: legacySnack === 'true' ? [{ id: 'legacy-snack', name: 'Apple & almond butter', kind: 'Snack', time: clockLabel() }] : [],
      }
    }
    localStorage.removeItem('vitalis-water')
    localStorage.removeItem('vitalis-snack')
  }
  return days
}

function toLog(summary: ServerSummary): DayLog {
  const time = (iso: string) => {
    try {
      return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
    } catch {
      return ''
    }
  }
  return {
    ...EMPTY_LOG,
    checks: summary.habits.filter((habit) => habit.completed).map((habit) => habit.habit_name),
    water: Math.max(0, summary.water_glasses),
    meals: summary.meals.map((meal) => ({ id: meal.id, name: meal.name, kind: meal.meal_type, time: time(meal.logged_at) })),
    workouts: summary.workouts.map((workout) => ({
      id: workout.id, name: workout.activity, minutes: workout.minutes, time: time(workout.logged_at),
    })),
    mood: (summary.mood && summary.mood >= 1 && summary.mood <= 5 ? summary.mood : null) as Mood | null,
    sleep: summary.sleep && (summary.sleep.hours || summary.sleep.quality)
      ? {
          hours: summary.sleep.hours && summary.sleep.hours > 0
            ? Math.round(Math.min(24, summary.sleep.hours) * 4) / 4
            : null,
          quality: summary.sleep.quality && summary.sleep.quality >= 1 && summary.sleep.quality <= 5
            ? summary.sleep.quality
            : null,
        }
      : null,
    routine: Array.isArray(summary.routine) ? summary.routine : [],
  }
}

/** Merge a server day into a local one without losing unsynced local entries. */
function mergeLog(local: DayLog | undefined, remote: DayLog): DayLog {
  if (!local) return remote
  const byId = <T extends { id: string }>(left: T[], right: T[]) => {
    const map = new Map(left.map((item) => [item.id, item]))
    for (const item of right) if (!map.has(item.id)) map.set(item.id, item)
    return Array.from(map.values())
  }
  return {
    checks: Array.from(new Set([...local.checks, ...remote.checks])),
    water: Math.max(local.water, remote.water),
    meals: byId(local.meals, remote.meals),
    workouts: byId(local.workouts, remote.workouts),
    mood: local.mood ?? remote.mood,
    sleep: local.sleep ?? remote.sleep,
    routine: Array.from(new Set([...local.routine, ...remote.routine])),
  }
}

type WellnessValue = {
  page: Page
  setPage: (page: Page) => void
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
  settingsOpen: boolean
  openSettings: () => void
  closeSettings: () => void
  selectedDate: string
  selectDate: (key: string) => void
  goToToday: () => void
  isToday: boolean
  todayKey: string
  profile: UserProfile
  saveProfile: (profile: UserProfile) => void
  onboardingOpen: boolean
  openOnboarding: () => void
  closeOnboarding: () => void
  habits: Habit[]
  log: DayLog
  completed: number
  toggleHabit: (name: string) => void
  addHabit: (name: string) => void
  renameHabit: (from: string, to: string) => void
  removeHabit: (name: string) => void
  moveHabit: (name: string, direction: -1 | 1) => void
  settings: Settings
  saveSettings: (settings: Settings) => void
  waterPct: number
  addWater: (delta: number) => void
  addMeal: (name: string, kind?: string) => void
  removeMeal: (id: string) => void
  addWorkout: (name: string, minutes: number) => void
  removeWorkout: (id: string) => void
  setMood: (mood: Mood) => void
  setSleep: (hours: number | null, quality?: number | null) => void
  sleepTrend: { key: string; label: string; date: Date; hours: number; quality: number | null }[]
  toggleRoutine: (step: string) => void
  journal: JournalEntry[]
  saveSkinNote: (notes: string) => Promise<boolean>
  history: { key: string; label: string; count: number; date: Date }[]
  countOn: (key: string) => number
  heat: HeatDay[]
  moodTrend: { key: string; label: string; mood: number | null; date: Date }[]
  waterTrend: { key: string; label: string; water: number; date: Date }[]
  habitRates: HabitRate[]
  streak: number
  weekMinutes: number
  apiOnline: boolean
  pending: number
  notice: string
  toast: (message: string) => void
  coach: CoachMessage | null
  refreshCoach: (focus?: string) => void
  exportData: () => void
  importData: (file: File) => Promise<void>
  enableNotifications: () => Promise<'granted' | 'denied' | 'unavailable'>
}

const WellnessContext = createContext<WellnessValue | null>(null)

export function WellnessProvider({ children }: { children: ReactNode }) {
  const today = dayKey()
  const [page, setPage] = useState<Page>('Overview')
  const [mobileOpen, setMobileOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState(today)
  const [days, setDays] = useState<Record<string, DayLog>>(loadDays)
  const [habits, setHabits] = useState<Habit[]>(loadHabits)
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [journal, setJournal] = useState<JournalEntry[]>([])
  const [pending, setPending] = useState(pendingOps)
  const [profile, setProfile] = useState<UserProfile>(() => readJson<UserProfile>('vitalis-profile', {
    first_name: '', last_name: '', goal: 'Feel more energized', age_range: '', diet_preference: 'Flexible / no preference',
  }))
  const [onboardingOpen, setOnboardingOpen] = useState(() => !readJson<UserProfile | null>('vitalis-profile', null))
  const [apiOnline, setApiOnline] = useState(true)
  const [notice, setNotice] = useState('')
  const [coach, setCoach] = useState<CoachMessage | null>(null)
  const noticeTimer = useRef<number | undefined>(undefined)
  const fetched = useRef<Set<string>>(new Set([today]))
  const contextRef = useRef<CoachContext | undefined>(undefined)

  const log = days[selectedDate] ?? EMPTY_LOG
  const isToday = selectedDate === today

  const updateDay = useCallback((update: (current: DayLog) => DayLog) => {
    setDays((prev) => ({ ...prev, [selectedDate]: update(prev[selectedDate] ?? EMPTY_LOG) }))
  }, [selectedDate])

  const toast = useCallback((message: string) => {
    setNotice(message)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2800)
  }, [])

  useEffect(() => { writeJson('vitalis-days', days) }, [days])
  useEffect(() => { writeJson('vitalis-habits', habits) }, [habits])
  useEffect(() => { writeJson('vitalis-settings', settings) }, [settings])
  // Only persist a profile the person actually completed, otherwise a first visit
  // would store the defaults and never show onboarding again.
  useEffect(() => { if (profile.first_name) writeJson('vitalis-profile', profile) }, [profile])
  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  useEffect(() => {
    const update = (event: Event) => setApiOnline((event as CustomEvent<{ online: boolean }>).detail.online)
    window.addEventListener('vitalis:api-status', update)
    return () => window.removeEventListener('vitalis:api-status', update)
  }, [])

  // Outbox: retry whatever was written while the API was unreachable.
  useEffect(() => subscribeOutbox(setPending), [])
  useEffect(() => {
    void flushOutbox()
    const onOnline = () => { void flushOutbox() }
    window.addEventListener('online', onOnline)
    const timer = window.setInterval(() => { if (navigator.onLine) void flushOutbox() }, 20000)
    return () => { window.removeEventListener('online', onOnline); window.clearInterval(timer) }
  }, [])

  // Pull the last two months once, then fill gaps as days are opened.
  useEffect(() => {
    void api.history(HISTORY_DAYS).then((payload) => {
      if (!payload) return
      setDays((prev) => {
        const next = { ...prev }
        for (const summary of payload.days) next[summary.date] = mergeLog(next[summary.date], toLog(summary))
        return next
      })
      if (payload.profile) setProfile((prev) => (prev.first_name ? prev : { ...prev, ...payload.profile }))
    })
    void api.habitDefs().then((payload) => {
      const remote = normalizeHabits(payload?.habits)
      if (remote.length > 0) setHabits(remote)
    })
    void api.settings().then((remote) => { if (remote) setSettings(toSettings(remote)) })
    void api.journal().then((payload) => {
      if (!payload) return
      setJournal(payload.entries.map((entry) => ({ id: entry.id, date: entry.logged_on, notes: entry.notes })))
    })
  }, [])

  useEffect(() => {
    if (fetched.current.has(selectedDate)) return
    fetched.current.add(selectedDate)
    void api.summary(selectedDate).then((summary) => {
      if (!summary) return
      setDays((prev) => ({ ...prev, [selectedDate]: mergeLog(prev[selectedDate], toLog(summary)) }))
    })
  }, [selectedDate])

  useEffect(() => {
    let cancelled = false
    void api.coach(profile.goal).then((message) => { if (!cancelled && message) setCoach(message) })
    return () => { cancelled = true }
  }, [profile.goal])

  // A single reminder a day, while the app is open. Android needs the service worker path.
  useEffect(() => {
    if (!settings.notifications) return
    const check = () => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
      const [hours, minutes] = settings.reminderTime.split(':').map(Number)
      if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return
      const now = new Date()
      if (now.getHours() < hours || (now.getHours() === hours && now.getMinutes() < minutes)) return
      const storedKey = `vitalis-reminded-${today}`
      if (localStorage.getItem(storedKey)) return
      const checkedIn = dayHasData(days[today])
      localStorage.setItem(storedKey, '1')
      void showReminder(
        'Vitalis',
        checkedIn ? 'Everything is saved. A gentle wind-down is enough.' : 'One small check-in keeps your rhythm going.',
      )
    }
    check()
    const timer = window.setInterval(check, 60000)
    return () => window.clearInterval(timer)
  }, [settings.notifications, settings.reminderTime, days, today])

  const selectDate = useCallback((key: string) => setSelectedDate(key), [])
  const goToToday = useCallback(() => setSelectedDate(dayKey()), [])
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])
  const openOnboarding = useCallback(() => setOnboardingOpen(true), [])
  const closeOnboarding = useCallback(() => setOnboardingOpen(false), [])

  const pushHabits = useCallback((next: Habit[]) => {
    setHabits(next)
    void api.saveHabitDefs(next.map((habit, position) => ({ name: habit.name, icon: habit.icon, position })))
  }, [])

  const toggleHabit = useCallback((name: string) => {
    const done = !log.checks.includes(name)
    updateDay((current) => ({
      ...current,
      checks: done ? [...current.checks, name] : current.checks.filter((item) => item !== name),
    }))
    void api.syncHabit(name, done, selectedDate)
  }, [log.checks, selectedDate, updateDay])

  const addHabit = useCallback((name: string) => {
    const clean = name.trim()
    if (!clean) return
    if (habits.some((habit) => habit.name.toLowerCase() === clean.toLowerCase())) {
      toast('That habit is already in your rhythm')
      return
    }
    pushHabits([...habits, { name: clean.slice(0, 100), icon: 'leaf' }])
    toast(`“${clean}” added to your rhythm`)
  }, [habits, pushHabits, toast])

  const renameHabit = useCallback((from: string, to: string) => {
    const clean = to.trim().slice(0, 100)
    if (!clean || clean === from) return
    if (habits.some((habit) => habit.name.toLowerCase() === clean.toLowerCase())) {
      toast('A habit with that name already exists')
      return
    }
    pushHabits(habits.map((habit) => (habit.name === from ? { ...habit, name: clean } : habit)))
    setDays((prev) => {
      const next: Record<string, DayLog> = {}
      for (const [key, day] of Object.entries(prev)) {
        next[key] = { ...day, checks: day.checks.map((name) => (name === from ? clean : name)) }
      }
      return next
    })
    void api.renameHabit(from, clean)
    toast('Habit renamed')
  }, [habits, pushHabits, toast])

  const removeHabit = useCallback((name: string) => {
    pushHabits(habits.filter((habit) => habit.name !== name))
    setDays((prev) => {
      const next: Record<string, DayLog> = {}
      for (const [key, day] of Object.entries(prev)) {
        next[key] = { ...day, checks: day.checks.filter((item) => item !== name) }
      }
      return next
    })
    void api.removeHabit(name)
    toast('Habit removed')
  }, [habits, pushHabits, toast])

  const moveHabit = useCallback((name: string, direction: -1 | 1) => {
    const index = habits.findIndex((habit) => habit.name === name)
    const target = index + direction
    if (index < 0 || target < 0 || target >= habits.length) return
    const next = [...habits]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    pushHabits(next)
  }, [habits, pushHabits])

  const addWater = useCallback((delta: number) => {
    const next = clampWater(log.water + delta, settings.waterGoal)
    updateDay((current) => ({ ...current, water: next }))
    void api.syncWater(next, selectedDate)
  }, [log.water, selectedDate, settings.waterGoal, updateDay])

  const addMeal = useCallback((name: string, kind = 'Meal') => {
    const clean = name.trim()
    if (!clean) return
    const meal: Meal = { id: newId(), name: clean, kind, time: clockLabel() }
    updateDay((current) => ({ ...current, meals: [...current.meals, meal] }))
    void api.syncMeal(meal, selectedDate)
    toast(`${clean} logged`)
  }, [selectedDate, toast, updateDay])

  const removeMeal = useCallback((id: string) => {
    updateDay((current) => ({ ...current, meals: current.meals.filter((meal) => meal.id !== id) }))
    void api.removeMeal(id)
    toast('Meal removed')
  }, [toast, updateDay])

  const addWorkout = useCallback((name: string, minutes: number) => {
    const clean = name.trim()
    if (!clean || minutes <= 0) return
    const workout: Workout = { id: newId(), name: clean, minutes, time: clockLabel() }
    updateDay((current) => ({ ...current, workouts: [...current.workouts, workout] }))
    void api.syncWorkout(workout, selectedDate)
    toast(`${clean} logged — ${minutes} minutes`)
  }, [selectedDate, toast, updateDay])

  const removeWorkout = useCallback((id: string) => {
    updateDay((current) => ({ ...current, workouts: current.workouts.filter((workout) => workout.id !== id) }))
    void api.removeWorkout(id)
    toast('Session removed')
  }, [toast, updateDay])

  const setMood = useCallback((mood: Mood) => {
    updateDay((current) => ({ ...current, mood }))
    void api.syncMood(mood, selectedDate)
    toast('Mood check-in saved')
  }, [selectedDate, toast, updateDay])

  const setSleep = useCallback((hours: number | null, quality: number | null = null) => {
    const rounded = hours === null || !Number.isFinite(hours) ? 0 : Math.round(hours * 4) / 4
    const clean = rounded > 0 ? Math.min(24, rounded) : null
    const nextQuality = quality && quality >= 1 && quality <= 5 ? Math.round(quality) : null
    updateDay((current) => ({
      ...current,
      sleep: clean || nextQuality ? { hours: clean, quality: nextQuality } : null,
    }))
    void api.syncSleep(clean, nextQuality, selectedDate)
    toast(
      clean && nextQuality
        ? `Sleep noted — ${clean} hours, felt ${SLEEP_QUALITY_WORDS[nextQuality - 1].toLowerCase()}`
        : clean
          ? `Sleep noted — ${clean} hours`
          : nextQuality
            ? `Sleep quality noted — ${SLEEP_QUALITY_WORDS[nextQuality - 1].toLowerCase()}`
            : 'Sleep cleared for this day',
    )
  }, [selectedDate, toast, updateDay])

  const toggleRoutine = useCallback((step: string) => {
    const done = !log.routine.includes(step)
    updateDay((current) => ({
      ...current,
      routine: done ? [...current.routine, step] : current.routine.filter((item) => item !== step),
    }))
    void api.syncRoutine(step, done, selectedDate)
  }, [log.routine, selectedDate, updateDay])

  const saveProfile = useCallback((next: UserProfile) => {
    setProfile(next)
    setOnboardingOpen(false)
    void api.saveProfile({
      first_name: next.first_name,
      last_name: next.last_name,
      goal: next.goal,
      age_range: next.age_range || undefined,
      diet_preference: next.diet_preference,
    })
    toast('Your personal plan is saved')
  }, [toast])

  const saveSettings = useCallback((next: Settings) => {
    const clean = normalizeSettings(next)
    setSettings(clean)
    void api.saveSettings(toServerSettings(clean))
    toast('Settings saved')
  }, [toast])

  const saveSkinNote = useCallback(async (notes: string) => {
    const clean = notes.trim()
    if (!clean) return false
    const result = await api.logSkinNote(clean, selectedDate)
    const entry: JournalEntry = { id: Date.now(), date: selectedDate, notes: clean }
    setJournal((prev) => [entry, ...prev].slice(0, 30))
    toast(result === 'queued' ? 'Saved here — will sync when the API is back' : 'Skin journal entry saved')
    return true
  }, [selectedDate, toast])

  const enableNotifications = useCallback(async () => {
    const result = await requestNotificationPermission()
    if (result === 'granted') {
      const next = { ...settings, notifications: true }
      setSettings(next)
      void api.saveSettings(toServerSettings(next))
    }
    return result
  }, [settings])

  const streak = useMemo(() => streakFrom(days), [days])
  const weekMinutes = useMemo(() => lastDays(7)
    .reduce((sum, { key }) => sum + (days[key]?.workouts.reduce((minutes, workout) => minutes + workout.minutes, 0) ?? 0), 0), [days])

  const history = useMemo(() => lastDays(7).map(({ key, label, date }) => ({
    key, label, date, count: (days[key]?.checks ?? []).length,
  })), [days])

  const countOn = useCallback((key: string) => (days[key]?.checks ?? []).length, [days])

  const heat = useMemo(() => heatmap(days, HEATMAP_DAYS, Math.max(1, habits.length)), [days, habits.length])
  const moodTrend = useMemo(() => lastDays(14).map(({ key, label, date }) => ({
    key, label, date, mood: days[key]?.mood ?? null,
  })), [days])
  const waterTrend = useMemo(() => lastDays(14).map(({ key, label, date }) => ({
    key, label, date, water: days[key]?.water ?? 0,
  })), [days])
  const habitRates = useMemo(() => computeHabitRates(days, habits, 30), [days, habits])
  const sleepTrend = useMemo(() => lastDays(14).map(({ key, label, date }) => ({
    key, label, date, hours: days[key]?.sleep?.hours ?? 0, quality: days[key]?.sleep?.quality ?? null,
  })), [days])

  const coachContext = useMemo<CoachContext>(() => ({
    water: log.water,
    water_goal: settings.waterGoal,
    movement: log.workouts.reduce((sum, workout) => sum + workout.minutes, 0),
    habits_done: log.checks.length,
    habits_total: habits.length,
    streak,
    sleep_hours: log.sleep?.hours ?? 0,
    hour: new Date().getHours(),
  }), [log, settings.waterGoal, habits.length, streak])
  contextRef.current = coachContext

  const refreshCoach = useCallback((focus = 'general') => {
    void api.coach(profile.goal, focus, contextRef.current).then((message) => { if (message) setCoach(message) })
  }, [profile.goal])

  const exportData = useCallback(() => {
    const payload: Backup = {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile,
      settings,
      habits,
      days,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `vitalis-backup-${dayKey()}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Backup downloaded')
  }, [days, habits, profile, settings, toast])

  const importData = useCallback(async (file: File) => {
    let parsed: unknown
    try {
      parsed = JSON.parse(await file.text())
    } catch {
      throw new Error('That file is not valid JSON.')
    }
    if (!parsed || typeof parsed !== 'object') throw new Error('That is not a Vitalis backup.')
    const data = parsed as Record<string, unknown>
    const rawDays = data.days
    if (!rawDays || typeof rawDays !== 'object') throw new Error('That backup has no days in it.')

    const restored: Record<string, DayLog> = {}
    for (const [key, value] of Object.entries(rawDays as Record<string, unknown>)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !value || typeof value !== 'object') continue
      const raw = value as Partial<DayLog>
      restored[key] = {
        checks: Array.isArray(raw.checks) ? raw.checks.filter((item): item is string => typeof item === 'string') : [],
        water: numberInRange(raw.water, 0, 0, 24),
        meals: Array.isArray(raw.meals) ? (raw.meals as Meal[]) : [],
        workouts: Array.isArray(raw.workouts) ? (raw.workouts as Workout[]) : [],
        mood: typeof raw.mood === 'number' && raw.mood >= 1 && raw.mood <= 5 ? (raw.mood as Mood) : null,
        sleep: raw.sleep && typeof raw.sleep === 'object' && (Number(raw.sleep.hours) > 0 || Number(raw.sleep.quality) > 0)
          ? {
              hours: Number(raw.sleep.hours) > 0 ? Math.min(24, Number(raw.sleep.hours)) : null,
              quality: Number(raw.sleep.quality) >= 1 && Number(raw.sleep.quality) <= 5 ? Number(raw.sleep.quality) : null,
            }
          : null,
        routine: Array.isArray(raw.routine) ? raw.routine.filter((item): item is string => typeof item === 'string') : [],
      }
    }
    if (Object.keys(restored).length === 0) throw new Error('That backup has no days in it.')

    setDays(restored)
    fetched.current = new Set(Object.keys(restored))
    const restoredHabits = normalizeHabits(data.habits)
    if (restoredHabits.length > 0) setHabits(restoredHabits)
    if (data.settings) setSettings(normalizeSettings(data.settings))
    if (data.profile && typeof data.profile === 'object') {
      setProfile((prev) => ({ ...prev, ...(data.profile as Partial<UserProfile>) }))
    }
    const result = await api.importAll({ ...(data as Backup), days: restored })
    toast(result === 'queued' ? 'Restored here — will sync when the API is back' : 'Backup restored')
  }, [toast])

  const value: WellnessValue = {
    page, setPage,
    mobileOpen, setMobileOpen,
    settingsOpen, openSettings, closeSettings,
    selectedDate, selectDate, goToToday, isToday, todayKey: today,
    profile, saveProfile,
    onboardingOpen, openOnboarding, closeOnboarding,
    habits,
    log,
    completed: log.checks.length,
    toggleHabit, addHabit, renameHabit, removeHabit, moveHabit,
    settings, saveSettings,
    waterPct: waterPercent(log.water, settings.waterGoal),
    addWater,
    addMeal, removeMeal,
    addWorkout, removeWorkout,
    setMood, setSleep, sleepTrend, toggleRoutine,
    journal, saveSkinNote,
    history, countOn, heat, moodTrend, waterTrend, habitRates,
    streak,
    weekMinutes,
    apiOnline,
    pending,
    notice, toast,
    coach, refreshCoach,
    exportData, importData, enableNotifications,
  }

  return <WellnessContext.Provider value={value}>{children}</WellnessContext.Provider>
}

export function useWellness(): WellnessValue {
  const value = useContext(WellnessContext)
  if (!value) throw new Error('useWellness must be used inside WellnessProvider')
  return value
}
