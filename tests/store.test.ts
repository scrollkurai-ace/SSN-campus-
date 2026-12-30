import { beforeEach, expect, test, vi } from 'vitest'

const disk = vi.hoisted(() => {
  const kept = new Map<string, string>()
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) }
  Object.assign(globalThis, { localStorage: storage, window: Object.assign(globalThis.window ?? {}, { localStorage: storage }) })
  return kept
})
import { moved, restore, useGame } from '../src/state/store'

beforeEach(() => useGame.getState().reset())

test('clock wraps past midnight', () => {
  useGame.getState().setHour(23.5)
  useGame.getState().tick(60)
  expect(useGame.getState().hour).toBeCloseTo(0.5)
})
test('a collectible only pays out once', () => {
  expect(useGame.getState().collect('a', 10)).toBe(true)
  expect(useGame.getState().collect('a', 10)).toBe(false)
  expect(useGame.getState().xp).toBe(10)
})
test('reset clears progress', () => {
  useGame.getState().award('x'); useGame.getState().advanceQuest('q'); useGame.getState().reset()
  expect(useGame.getState()).toMatchObject({ badges: [], questStep: {}, xp: 0 })
})
test('default avatar top is SSN Royal Blue', () => {
  expect(useGame.getState().avatar.top).toBe('#0b3d91')
})
test('a damaged save keeps what still fits and replaces the rest', () => {
  const got = restore({ quality: 'ultra', weather: null, hour: NaN, view: 'first', xp: 40, badges: ['a', 3], visited: ['main-gate'], avatar: null, lastPosition: [1, null, 2], questStep: { q: 2 }, tick: 'no' })
  expect(got).toMatchObject({ quality: 'medium', weather: 'clear', hour: 8, view: 'first', xp: 40, badges: [], visited: ['main-gate'], lastPosition: null, questStep: { q: 2 } })
  expect(got.avatar.skin).toMatch(/^#/)
  expect(got).not.toHaveProperty('tick')
  for (const raw of [null, undefined, 'text', []]) expect(restore(raw)).toEqual(restore({}))
  expect(restore({ hour: 25, lastPosition: [1, 0, -4] })).toMatchObject({ hour: 1, lastPosition: [1, 0, -4] })
  expect(restore({ lastHeading: 1.2, lastBicycle: 'site:gate' })).toMatchObject({ lastHeading: 1.2, lastBicycle: 'site:gate' })
  expect(restore({ lastHeading: 'north', lastBicycle: 4 })).toMatchObject({ lastHeading: null, lastBicycle: null })
})
test('a save from before the walls moved keeps progress but starts at the gate', async () => {
  const old = { xp: 90, badges: ['a'], collected: ['puff-gate'], questStep: { q: 3 }, lastPosition: [0, 0.15, 162], lastHeading: 0, lastBicycle: 'site:gate' }
  const load = async (version: number) => {
    disk.set('ssn-campus-save', JSON.stringify({ state: old, version }))
    await useGame.persist.rehydrate()
    return useGame.getState()
  }
  expect(await load(2)).toMatchObject(old)
  expect(await load(1)).toMatchObject({ ...old, lastPosition: null, lastHeading: null, lastBicycle: null })
  for (const raw of [null, undefined, 'text']) expect(restore(moved(raw))).toEqual(restore({}))
})
