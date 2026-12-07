import { Activity, Apple, Home, LayoutDashboard, Sparkles, Target, TrendingUp, type LucideIcon } from 'lucide-react'
import type { Page } from '../types'

export type NavItem = { page: Page; label: string; short: string; icon: LucideIcon }

export const NAV: NavItem[] = [
  { page: 'Overview', label: 'Overview', short: 'Today', icon: Home },
  { page: 'Skincare', label: 'Skincare', short: 'Care', icon: Sparkles },
  { page: 'Nutrition', label: 'Nutrition', short: 'Food', icon: Apple },
  { page: 'Dashboard', label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard },
  { page: 'Movement', label: 'Movement', short: 'Move', icon: Activity },
  { page: 'Habits', label: 'Habits', short: 'Habits', icon: Target },
  { page: 'Insights', label: 'Insights', short: 'Insights', icon: TrendingUp },
]
