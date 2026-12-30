import { describe, expect, test } from 'vitest'
import {
  crowdDensity, hoursLeft, mealAt, nextPeriod, periodAt, type PlaceKind, SCHEDULE, SCHEDULE_CONFIDENCE, SCHEDULE_NOTE,
} from '../src/env/schedule'

const kinds: PlaceKind[] = ['gate', 'academic', 'hostel', 'food', 'library', 'sport', 'open', 'other']

describe('schedule', () => {
  test('is marked illustrative', () => {
    expect(SCHEDULE_CONFIDENCE).toBe('inferred')
    expect(SCHEDULE_NOTE).toMatch(/illustrative/i)
  })
  test('covers 24 hours with no gap or overlap', () => {
    SCHEDULE.forEach((p, i) => expect(p.end).toBe(SCHEDULE[(i + 1) % SCHEDULE.length].start))
    expect(SCHEDULE.reduce((sum, p) => sum + ((p.end - p.start + 24) % 24), 0)).toBe(24)
  })
  test('runs breakfast, classes, lunch, classes, sports, dinner, night', () => {
    expect(SCHEDULE.map((p) => p.id)).toEqual(['breakfast', 'classes-am', 'lunch', 'classes-pm', 'sports', 'dinner', 'night'])
  })
  test('start is inclusive and end is exclusive at every boundary', () => {
    SCHEDULE.forEach((p, i) => {
      expect(periodAt(p.start).id).toBe(p.id)
      expect(periodAt(p.start - 1e-6).id).toBe(SCHEDULE[(i + SCHEDULE.length - 1) % SCHEDULE.length].id)
    })
  })
  test('night runs through midnight', () => {
    for (const h of [22.5, 23.999, 24, 0, 3, 6.99, -1, 48]) expect(periodAt(h).id).toBe('night')
    expect(nextPeriod(23).id).toBe('breakfast')
    expect(hoursLeft(23)).toBeCloseTo(8)
    expect(hoursLeft(1)).toBeCloseTo(6)
  })
  test('names the meal being served', () => {
    expect([8, 13, 20, 10, 2].map(mealAt)).toEqual(['breakfast', 'lunch', 'dinner', null, null])
  })
})

describe('crowds', () => {
  test('go where the period says', () => {
    expect(crowdDensity('food', 13.25)).toBe(1)
    expect(crowdDensity('sport', 18)).toBe(1)
    expect(crowdDensity('academic', 10.5)).toBeGreaterThan(crowdDensity('academic', 2))
  })
  test('stay in 0..1 and change without jumps, midnight included', () => {
    for (const kind of kinds) {
      let last = crowdDensity(kind, 23.99)
      for (let h = 0; h <= 24; h += 0.01) {
        const d = crowdDensity(kind, h)
        expect(d).toBeGreaterThanOrEqual(0)
        expect(d).toBeLessThanOrEqual(1)
        expect(Math.abs(d - last)).toBeLessThan(0.04)
        last = d
      }
    }
  })
})
