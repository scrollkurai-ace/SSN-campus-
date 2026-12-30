import { describe, expect, test } from 'vitest'
import { Batch, propColliders, propDef, type BoxCollider, type PropItem, type PropKind } from '../src/kit'
import type { P3 } from '../src/types'
import { BUILDINGS } from '../src/world/buildings'
import { ROOMS } from '../src/world/rooms'
import { buildFest } from '../src/world/site/InstinctsFest'
import { buildSite } from '../src/world/site/build'
import { lamps, plants } from '../src/world/site/planting'
import { sample, tracksOf } from '../src/game/crowd/route'
import { COLLECTIBLES } from '../src/game/data/collectibles'
import { FEST_POSTS, POSTS, ROUTES } from '../src/game/data/crowd'
import { NPCS } from '../src/game/data/npcs'
import { CUSTOM_IDS, HOSTELS, LIFTS, TRAVEL, leadTo, spotOf, type HostelId } from '../src/game/data/places'
import { TOKENS } from '../src/game/data/tokens'
import { QUESTS } from '../src/game/data/quests'
import { placeLaundry, targetOf } from '../src/game/director'
import { useSave } from '../src/game/save'

const solid: BoxCollider[] = [
  ...buildSite().campus.colliders,
  ...(Object.entries(plants()) as [PropKind, PropItem[]][]).flatMap(([k, items]) => (propDef(k).solid ? propColliders(k, items) : [])),
  ...propColliders('lampPost', lamps()),
]

const hits = ([x, y, z]: Readonly<P3>, r: number, among: readonly BoxCollider[] = solid) => among.filter(({ p, h, q }) => {
  if (q && (Math.abs(q[0]) > 0.01 || Math.abs(q[2]) > 0.01)) return false
  const a = q ? 2 * Math.atan2(q[1], q[3]) : 0, dx = x - p[0], dz = z - p[2]
  const lx = dx * Math.cos(a) - dz * Math.sin(a), lz = dx * Math.sin(a) + dz * Math.cos(a)
  return Math.abs(lx) < h[0] + r && Math.abs(lz) < h[2] + r && p[1] - h[1] < y + 1.6 && p[1] + h[1] > y + 0.35
})
const say = (c: BoxCollider[]) => c.slice(0, 2).map((b) => `box ${b.p.map((v) => v.toFixed(2))} half ${b.h.map((v) => v.toFixed(2))}`).join('; ')
const inAnyBuilding = ([x, , z]: Readonly<P3>) => BUILDINGS.some((b) => x > b.rect.x0 && x < b.rect.x1 && z > b.rect.z0 && z < b.rect.z1)
const clearOutdoor = (name: string, p: Readonly<P3>, r: number, out: string[]) => {
  if (inAnyBuilding(p)) return
  const h = hits(p, r)
  if (h.length) out.push(`${name} at ${p.map((v) => v.toFixed(2))}: ${say(h)}`)
}

describe('the cast', () => {
  test('outdoor NPCs and posts stand clear of solid site props', () => {
    const bad: string[] = []
    for (const n of NPCS) clearOutdoor(n.id, n.p, 0.2, bad)
    POSTS.forEach((p, i) => clearOutdoor(`post ${i} ${p.talk}`, p.p, 0.2, bad))
    expect(bad.slice(0, 12)).toEqual([])
  })
  test('nobody stands inside the East Lawn Instincts stage or Invente booths', () => {
    const fest = new Batch(), bad: string[] = []
    buildFest(fest)
    const met = (name: string, p: P3) => { const h = hits(p, 0.2, fest.colliders); if (h.length) bad.push(`${name} at ${p.map((v) => v.toFixed(1))}: ${say(h)}`) }
    for (const n of NPCS) met(n.id, n.p)
    POSTS.forEach((p, i) => met(`post ${i}`, p.p))
    FEST_POSTS.forEach((p, i) => { met(`fest ${i}`, p.p); clearOutdoor(`fest ${i}`, p.p, 0.2, bad) })
    for (const c of COLLECTIBLES) met(c.id, c.p)
    for (const t of TRAVEL) met(t.id, t.p)
    for (const [id, t] of tracksOf(ROUTES)) for (let s = 0; s < t.length; s += 1.0) {
      const q = sample(t, s, { x: 0, y: 0, z: 0, dx: 0, dz: 0, i: 0 })
      met(id, [q.x, q.y, q.z])
    }
    expect(bad.slice(0, 12)).toEqual([])
  })
  test('the laundry desk follows the chosen hostel', () => {
    const bonda = NPCS.find((n) => n.id === 'bonda')!
    for (const hostel of Object.keys(HOSTELS) as HostelId[]) {
      useSave.getState().put({ hostel })
      placeLaundry()
      const b = HOSTELS[hostel].building
      expect(bonda.p[0]).toBeGreaterThan(b.rect.x0)
      expect(bonda.p[0]).toBeLessThan(b.rect.x1)
      expect(bonda.p[2]).toBeGreaterThan(b.rect.z0)
      expect(bonda.p[2]).toBeLessThan(b.rect.z1)
    }
    useSave.getState().put({ hostel: 'boys' })
    placeLaundry()
  })
  test('crowd routes stay clear of buildings and solid site fixtures', () => {
    const bad: string[] = []
    for (const [id, t] of tracksOf(ROUTES)) for (let s = 0; s < t.length; s += 1.5) {
      const q = sample(t, s, { x: 0, y: 0, z: 0, dx: 0, dz: 0, i: 0 })
      const pt: P3 = [q.x, q.y, q.z]
      if (inAnyBuilding(pt)) bad.push(`${id} inside building at ${pt.map((v) => v.toFixed(1))}`)
      else clearOutdoor(id, pt, 0.2, bad)
    }
    expect(bad.slice(0, 12)).toEqual([])
  })
})

describe('things to find', () => {
  test('there are forty collectibles (12 puff + 12 chai + 16 tiles), all clear', () => {
    expect(COLLECTIBLES).toHaveLength(40)
    expect(new Set(COLLECTIBLES.map((c) => c.id)).size).toBe(40)
    expect(COLLECTIBLES.filter((c) => c.kind === 'puff')).toHaveLength(12)
    expect(COLLECTIBLES.filter((c) => c.kind === 'chai')).toHaveLength(12)
    expect(COLLECTIBLES.filter((c) => c.kind === 'tile')).toHaveLength(16)
    const bad: string[] = []
    for (const c of COLLECTIBLES) clearOutdoor(c.id, c.p, 0.25, bad)
    for (const t of TOKENS) clearOutdoor(t.id, t.p, 0.25, bad)
    expect(bad).toEqual([])
  })
})

describe('guidance', () => {
  test('outdoor quest spots and travel stops stand on free ground', () => {
    const bad: string[] = []
    for (const q of QUESTS) for (const s of q.steps) {
      const t = s.spot && !s.spot.startsWith('hostel') ? targetOf(s) : null
      if (t) clearOutdoor(`${q.id}/${s.id}`, t.p, 0.15, bad)
    }
    for (const id of CUSTOM_IDS) clearOutdoor(id, spotOf(`at:${id}`, 'boys').p, 0.15, bad)
    for (const t of TRAVEL) clearOutdoor(t.id, t.p, 0.2, bad)
    expect([...new Set(bad)]).toEqual([])
  })
  test('leads to the door from outside, the lift inside, then the room', () => {
    for (const r of ROOMS) {
      const spot = { p: r.spawn, name: r.name, room: r.id }, b = BUILDINGS.find((x) => x.id === r.building)!
      expect(leadTo(spot, 446, 0, -4.4).note).toMatch(/^Go in/)
      expect({ ...leadTo(spot, ...r.spawn) }.p).toEqual(r.spawn)
      if (r.level > 0 && b.core.x1 - b.core.x0 > 0.5) {
        const lead = { ...leadTo(spot, (b.core.x0 + b.core.x1) / 2, 0.15, (b.core.z0 + b.core.z1) / 2) }
        expect(lead.note).toMatch(/lift/)
      }
    }
  })
  test('has a lift entry inside every building footprint', () => {
    for (const b of BUILDINGS) {
      const l = LIFTS[b.id]
      expect(l, b.id).toBeTruthy()
      expect(l[0], `${b.id} x`).toBeGreaterThan(b.rect.x0)
      expect(l[0], `${b.id} x`).toBeLessThan(b.rect.x1)
      expect(l[1], `${b.id} z`).toBeGreaterThan(b.rect.z0)
      expect(l[1], `${b.id} z`).toBeLessThan(b.rect.z1)
    }
  })
})
