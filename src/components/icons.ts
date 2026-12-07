import { Droplets, Footprints, Leaf, Moon, Sparkles, Sun, type LucideIcon } from 'lucide-react'
import type { HabitIcon } from '../types'

const ICONS: Record<HabitIcon, LucideIcon> = {
  sun: Sun,
  water: Droplets,
  walk: Footprints,
  moon: Moon,
  leaf: Leaf,
  sparkles: Sparkles,
}

export function habitIcon(icon: HabitIcon): LucideIcon {
  return ICONS[icon] ?? Leaf
}
