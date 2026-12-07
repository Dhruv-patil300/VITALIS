import { describe, expect, it } from 'vitest'
import { clampWater, completionPercent, heatLevel, streakFrom, waterPercent } from './metrics'
import { dayKey } from './date'

const today = new Date(2026, 11, 7)

function keyBack(days: number): string {
  const date = new Date(today)
  date.setDate(date.getDate() - days)
  return dayKey(date)
}

describe('water helpers', () => {
  it('clamps to the goal and never goes below zero', () => {
    expect(clampWater(12, 8)).toBe(8)
    expect(clampWater(-4, 8)).toBe(0)
    expect(clampWater(3, 8)).toBe(3)
    expect(clampWater(Number.NaN, 8)).toBe(0)
  })

  it('reports a rounded percentage', () => {
    expect(waterPercent(4, 8)).toBe(50)
    expect(waterPercent(10, 8)).toBe(125)
    expect(waterPercent(1, 0)).toBe(100)
  })
})

describe('completionPercent', () => {
  it('handles empty and out-of-range counts', () => {
    expect(completionPercent(0, 0)).toBe(0)
    expect(completionPercent(9, 4)).toBe(100)
    expect(completionPercent(1, 3)).toBe(33)
  })
})

describe('streakFrom', () => {
  it('counts back through consecutive days', () => {
    const days = {
      [keyBack(0)]: { checks: ['a'] },
      [keyBack(1)]: { checks: ['a', 'b'] },
      [keyBack(2)]: { checks: ['b'] },
    }
    expect(streakFrom(days, today)).toBe(3)
  })

  it('keeps yesterday alive when today is still empty', () => {
    expect(streakFrom({ [keyBack(1)]: { checks: ['a'] } }, today)).toBe(1)
  })

  it('breaks on a missed yesterday', () => {
    expect(streakFrom({ [keyBack(2)]: { checks: ['a'] } }, today)).toBe(0)
  })

  it('does not count a day with an empty check list', () => {
    expect(streakFrom({ [keyBack(0)]: { checks: [] }, [keyBack(1)]: { checks: ['a'] } }, today)).toBe(1)
  })
})

describe('heatLevel', () => {
  it('maps counts to five levels', () => {
    expect(heatLevel(0, 4)).toBe(0)
    expect(heatLevel(1, 4)).toBe(1)
    expect(heatLevel(2, 4)).toBe(2)
    expect(heatLevel(3, 4)).toBe(3)
    expect(heatLevel(4, 4)).toBe(4)
  })
})
