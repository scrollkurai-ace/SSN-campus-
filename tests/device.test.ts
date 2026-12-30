import { expect, test, vi } from 'vitest'

const tab = vi.hoisted(() => {
  const tab_focus = { on: true }
  const kept = new Map<string, string>(), on = new Map<string, (e: unknown) => void>(), full = { now: false, only: '' }
  const storage = {
    getItem: (k: string) => kept.get(k) ?? null, removeItem: (k: string) => void kept.delete(k),
    setItem: (k: string, v: string) => { if (full.now || k === full.only) throw new DOMException('full', 'QuotaExceededError'); kept.set(k, v) },
  }
  const listen = { addEventListener: (type: string, f: (e: unknown) => void) => void on.set(type, f), removeEventListener: (type: string) => void on.delete(type) }
  Object.assign(globalThis, { localStorage: storage, window: Object.assign(globalThis.window ?? {}, { localStorage: storage }), document: { hidden: false, hasFocus: () => tab_focus.on, ...listen }, ...listen })
  return { kept, on, full, focus: tab_focus }
})
import { followOtherTabs, savingFailed, yielding } from '../src/state/device'
import { useGame } from '../src/state/store'
import { useSave } from '../src/game/save'

test('a full disk does not stop the game', () => {
  tab.full.now = true
  expect(() => useGame.getState().addXp(5)).not.toThrow()
  expect(useGame.getState().xp).toBe(5)
  expect(savingFailed()).toBe(true)
  tab.full.now = false
  useGame.getState().addXp(5)
  expect(savingFailed()).toBe(false)
})
test('a tab takes over what another tab saved, instead of writing old progress back', () => {
  const stop = followOtherTabs({ 'ssn-campus-save': useGame })
  const other = JSON.parse(tab.kept.get('ssn-campus-save')!)
  const save = (xp: number) => tab.kept.set('ssn-campus-save', JSON.stringify({ ...other, state: { ...other.state, xp } }))
  save(700)
  tab.on.get('storage')!({ key: 'ssn-campus-save' })
  useGame.getState().award('explorer')
  expect(JSON.parse(tab.kept.get('ssn-campus-save')!).state).toMatchObject({ xp: 700, badges: ['explorer'] })
  save(900)
  tab.on.get('visibilitychange')!({})
  expect(useGame.getState().xp).toBe(900)
  stop()
  expect(tab.on.size).toBe(0)
})
test('one save that fits does not put back an old copy of one that did not', () => {
  const stop = followOtherTabs({ 'ssn-campus-save': useGame, 'ssn-campus-game': useSave })
  tab.full.only = 'ssn-campus-save'
  const xp = useGame.getState().xp
  useGame.getState().addXp(40)
  useSave.getState().put({ hints: false })
  expect(savingFailed()).toBe(true)
  tab.on.get('visibilitychange')!({})
  expect(useGame.getState().xp).toBe(xp + 40)
  tab.full.only = ''
  useGame.getState().addXp(1)
  expect(savingFailed()).toBe(false)
  stop()
})
test('of two windows side by side, only the one in use keeps the clock', () => {
  const stop = followOtherTabs({ 'ssn-campus-save': useGame })
  tab.focus.on = false
  expect(yielding()).toBe(true)
  tab.focus.on = true
  expect(yielding()).toBe(false)
  stop()
})
