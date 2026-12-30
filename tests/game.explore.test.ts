import { beforeEach, describe, expect, test, vi } from 'vitest'
import { commands } from '../src/player/state'
import { useGame } from '../src/state/store'
import { badgeById } from '../src/game/data/badges'
import { TRAVEL } from '../src/game/data/places'
import { OUTINGS, askedFor, explore, linkTo, surprise } from '../src/game/explore'
import { endRun, useRun } from '../src/game/gigs/run'
import { useSave } from '../src/game/save'
import { useSession } from '../src/game/session'
import { STAGE } from '../src/world/site/InstinctsFest'

vi.useFakeTimers()

const EXPECTED_IDS = [
  'fountain',
  'clock-tower',
  'ashwins',
  'canteen',
  'library',
  'alumni',
  'alumni-tree',
  'instincts',
  'invente',
  'mech-cricket',
  'cricket',
  'hostel',
  'ifound',
  'basketball',
  'corridor',
  'chemical',
  'biomedical',
  'snu',
  'auditorium',
] as const

const OLD_PICTURES = import.meta.glob('../src/game/ui/explore/*.jpg')
const SCREENS = import.meta.glob<string>('../src/game/ui/*.tsx', { query: '?raw', eager: true, import: 'default' })
const put = () => commands.teleport!

beforeEach(() => {
  endRun()
  useGame.getState().reset()
  useSave.getState().wipe()
  useSession.setState({ panel: 'explore', talk: null, mini: null, card: null, toasts: [], tour: null })
  commands.teleport = commands.mount = null
})

describe('Instincts Main Stage (OAT)', () => {
  test('setting up Instincts takes the visitor to the official OAT stage after dark', () => {
    useGame.getState().setHour(8)
    explore('instincts')
    expect(useSave.getState().fest).toBe(true)
    expect(useSession.getState().panel).toBeNull()
    expect(useSession.getState().card?.title).toMatch(/Instincts/i)
    expect(useGame.getState().hour).toBeGreaterThanOrEqual(19)
    const { position: [x, , z], heading } = put()
    expect(Math.hypot(x - STAGE.p[0], z - STAGE.p[2])).toBeLessThan(38)
    expect(z).toBeGreaterThan(STAGE.p[2] + 6)
    expect(Math.abs(heading! - Math.atan2(x - STAGE.p[0], z - STAGE.p[2]))).toBeLessThan(0.35)
  })
  test('a late night hour is preserved when visiting Instincts', () => {
    useGame.getState().setHour(21.5)
    explore('instincts')
    expect(useGame.getState().hour).toBe(21.5)
  })
})

describe('Explore SSN + SNU Chennai (official map)', () => {
  test('all 19 outings exist, teleport cleanly, and have procedural SVG poster artwork', () => {
    expect(Object.keys(OLD_PICTURES)).toHaveLength(0)
    expect(OUTINGS).toHaveLength(19)
    expect(new Set(OUTINGS.map((o) => o.id)).size).toBe(19)
    expect(OUTINGS.map((o) => o.id).sort()).toEqual([...EXPECTED_IDS].sort())

    const exploreCode = SCREENS['../src/game/ui/Explore.tsx']
    for (const o of OUTINGS) {
      commands.teleport = null
      useSession.setState({ panel: 'explore', talk: null, card: null })
      explore(o.id)
      expect(commands.teleport, o.id).not.toBeNull()
      expect(useSession.getState().panel, o.id).toBeNull()
      if (o.lap) expect(useRun.getState().phase, o.id).toBe('on')
      else expect(useSession.getState().card?.text, o.id).toBeTruthy()
      const key = o.id.includes('-') ? `'${o.id}': () => (` : `${o.id}: () => (`
      expect(exploreCode, `poster artwork for ${o.id}`).toContain(key)
    }
    expect(useSave.getState().outings).toHaveLength(OUTINGS.length)
    expect(useGame.getState().badges).toContain('outings')
    expect(badgeById('outings')).toBeTruthy()
  })

  test('chemical and biomedical outings carry the exact alumni journal lines', () => {
    const chem = OUTINGS.find((o) => o.id === 'chemical')!
    const bme = OUTINGS.find((o) => o.id === 'biomedical')!
    expect(`${chem.line} ${chem.say}`).toMatch(/ChemE Block: survived mass transfer, heat transfer, and 8 AM labs together\./)
    expect(`${bme.line} ${bme.say}`).toMatch(/BME Block: circuits, sensors, and friendships built across every lab bench\./)
  })

  test('mech-cricket jumps straight into golden hour at Mech Grounds', () => {
    explore('mech-cricket')
    expect(useGame.getState().hour).toBeGreaterThanOrEqual(16.5)
    expect(useGame.getState().hour).toBeLessThanOrEqual(19.2)
  })

  test('a surprise picks an unvisited place until everywhere has been seen', () => {
    const left = TRAVEL[7]
    useGame.getState().set({ visited: TRAVEL.filter((t) => t !== left).map((t) => t.id) })
    surprise()
    expect(put().position).toEqual(left.p)
    useGame.getState().set({ visited: TRAVEL.map((t) => t.id) })
    expect(() => surprise()).not.toThrow()
  })

  test('a shared link opens the same SSN outing, and invalid values open nothing', () => {
    const url = linkTo('instincts', 'https://example.test/ssn/?old=1#x')
    expect(url).toBe('https://example.test/ssn/?see=instincts')
    expect(askedFor(new URL(url).search)?.id).toBe('instincts')
    expect(askedFor('?see=constructor')).toBeUndefined()
    expect(askedFor('')).toBeUndefined()
  })
})

test('UI screens have no timetable leftovers, no ru- CSS classes, and no Rishihood strings', () => {
  expect(Object.keys(SCREENS).length).toBeGreaterThan(8)
  for (const [f, code] of Object.entries(SCREENS)) {
    expect(code, f).not.toMatch(/SCHEDULE|periodAt|clockText|deadline|Meal, class/)
    expect(code, `${f} ru- class`).not.toMatch(/\bru-[a-z]/)
    expect(code, `${f} Rishihood string`).not.toMatch(/rishihood|sonipat|damru fest|kulhad|chai adda|ashok goel|samosa lap|best guess/i)
  }
})
