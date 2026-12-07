export type Page = 'Overview' | 'Skincare' | 'Nutrition' | 'Dashboard' | 'Movement' | 'Habits' | 'Insights'

export type HabitIcon = 'sun' | 'water' | 'walk' | 'moon' | 'leaf' | 'sparkles'

export type Habit = { name: string; icon: HabitIcon }

export type Meal = { id: string; name: string; kind: string; time: string }

export type Workout = { id: string; name: string; minutes: number; time: string }

export type UserProfile = {
  first_name: string
  last_name: string
  goal: string
  age_range: string
  diet_preference: string
}

export type Mood = 1 | 2 | 3 | 4 | 5

export type Sleep = { hours: number | null; quality: number | null }

export type DayLog = {
  checks: string[]
  water: number
  meals: Meal[]
  workouts: Workout[]
  mood: Mood | null
  sleep: Sleep | null
  routine: string[]
}

export type Settings = {
  /** Glasses of water that make a full day. */
  waterGoal: number
  /** Minutes of movement that make a full day. */
  movementGoal: number
  /** Minutes of movement that make a full week. */
  weeklyMovementGoal: number
  /** 24-hour clock, e.g. "20:30". */
  reminderTime: string
  notifications: boolean
}

export type JournalEntry = {
  id: number
  date: string
  notes: string
}
