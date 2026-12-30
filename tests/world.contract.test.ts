import { describe, expect, test } from 'vitest'
import {
  BASE, BRIDGES, BUILDINGS, floorY, inner, type Box2, type Building, type DoorSpec, type Side,
} from '../src/world/buildings'
import { FLIGHTS, INNER_DOORS, PASSAGES, PLACES, ROOMS, type Flight, type Room } from '../src/world/rooms'

const overlap = (a: Box2, b: Box2, e = 0.05) => a.x0 < b.x1 - e && b.x0 < a.x1 - e && a.z0 < b.z1 - e && b.z0 < a.z1 - e
const within = (x: number, z: number, b: Box2, e = 0) => x >= b.x0 - e && x <= b.x1 + e && z >= b.z0 - e && z <= b.z1 + e
const contains = (o: Box2, i: Box2) => i.x0 >= o.x0 - 0.01 && i.x1 <= o.x1 + 0.01 && i.z0 >= o.z0 - 0.01 && i.z1 <= o.z1 + 0.01
const building = (id: string): Building => BUILDINGS.find((b) => b.id === id)!
const cores = (b: Building) => [b.core, ...(b.core2 ? [b.core2] : [])].filter((c) => c.x1 > c.x0)
const OUT = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] } as const satisfies Record<Side, readonly [number, number]>
const clearing = (d: Pick<DoorSpec, 'p' | 'side' | 'width'>, deep: number, dir = -1): Box2 => {
  const [ox, oz] = OUT[d.side], [x, , z] = d.p, h = d.width / 2 - 0.05, X = x + ox * deep * dir, Z = z + oz * deep * dir
  return ox ? { x0: Math.min(x, X), x1: Math.max(x, X), z0: z - h, z1: z + h } : { x0: x - h, x1: x + h, z0: Math.min(z, Z), z1: Math.max(z, Z) }
}

describe('Official SSN map building contract', () => {
  test('has all 22 enterable official buildings (Civil & EEE share one) and no bridges', () => {
    expect(BUILDINGS).toHaveLength(22)
    expect(BRIDGES).toHaveLength(0)
  })
  test('footprints do not overlap', () => {
    BUILDINGS.forEach((a, i) => BUILDINGS.slice(i + 1).forEach((b) => expect(overlap(a.rect, b.rect), `${a.id} ${b.id}`).toBe(false)))
  })
  test('ids are unique', () => {
    for (const list of [ROOMS, PLACES, PASSAGES, INNER_DOORS, FLIGHTS, BUILDINGS.flatMap((b) => b.doors)]) {
      expect(new Set(list.map((o) => o.id)).size).toBe(list.length)
    }
  })
  test.each(BUILDINGS)('$name doors sit on an outer wall at an open floor, clear of cores', (b) => {
    for (const d of b.doors) {
      const [x, y, z] = d.p, [ox, oz] = OUT[d.side], h = d.width / 2
      const level = b.open.find((l) => Math.abs(floorY(b, l) - y) < 0.01)
      expect(level, d.id).toBeDefined()
      const on = ox
        ? Math.abs((ox > 0 ? b.rect.x1 : b.rect.x0) - x) < 0.01 && z - h > b.rect.z0 && z + h < b.rect.z1
        : Math.abs((oz > 0 ? b.rect.z1 : b.rect.z0) - z) < 0.01 && x - h > b.rect.x0 && x + h < b.rect.x1
      expect(on, d.id).toBe(true)
      expect(d.width, d.id).toBeGreaterThanOrEqual(1.1)
      expect(d.height, d.id).toBeGreaterThanOrEqual(2.1)
      for (const c of cores(b)) expect(overlap(clearing(d, 1.2), c), `${d.id} clear of core`).toBe(false)
    }
  })
})

describe('Official SSN map rooms, stairs, and places', () => {
  test('all 34 rooms fit cleanly inside their buildings and clear cores', () => {
    expect(ROOMS).toHaveLength(34)
    for (const r of ROOMS) {
      const b = building(r.building)
      expect(contains(inner(b), r), r.id).toBe(true)
      expect(r.x1 - r.x0 > 1.8 && r.z1 - r.z0 > 1.8, r.id).toBe(true)
      expect(b.open, r.id).toContain(r.level)
      for (const c of cores(b)) expect(overlap(r, c), `${r.id} core`).toBe(false)
      expect(within(r.spawn[0], r.spawn[2], r, -0.4), `${r.id} spawn off walls`).toBe(true)
    }
  })
  test('every indoor room is reachable from outside via main doors and cores', () => {
    const reached = new Set<string>()
    for (const b of BUILDINGS) {
      const g = ROOMS.find((r) => r.building === b.id && r.level === 0)
      if (g) reached.add(g.id)
    }
    for (let i = 0; i < 4; i++) for (const d of INNER_DOORS) {
      for (const [a, b] of [d.joins, [...d.joins].reverse()]) {
        if (!reached.has(a)) continue
        reached.add(b)
        if (b.startsWith('core')) {
          INNER_DOORS.filter((o) => o.building === d.building && o.joins.some((j) => j.startsWith('core'))).forEach((o) => o.joins.forEach((j) => reached.add(j)))
        }
      }
    }
    for (const r of ROOMS) expect(reached.has(r.id), r.id).toBe(true)
  })
  test('flights are gentle, wide, and fit their cores', () => {
    const along = (f: Flight) => (f.climbs === 'e' || f.climbs === 'w' ? f.x1 - f.x0 : f.z1 - f.z0)
    const wide = (f: Flight) => (f.climbs === 'e' || f.climbs === 'w' ? f.z1 - f.z0 : f.x1 - f.x0)
    for (const f of FLIGHTS) {
      const b = building(f.building)
      expect((f.y1 - f.y0) / f.steps, f.id).toBeLessThanOrEqual(0.18)
      expect(f.tread, f.id).toBeGreaterThanOrEqual(0.27)
      expect(along(f), f.id).toBeCloseTo(f.steps * f.tread, 2)
      expect(wide(f), f.id).toBeGreaterThanOrEqual(1.2)
      expect(contains(b.core, f), f.id).toBe(true)
    }
    void ({} as Room)
  })
  test('all 39 outdoor places sit outdoors at BASE and main-gate spawns east facing west', () => {
    expect(PLACES).toHaveLength(39)
    const gate = PLACES.find((p) => p.id === 'main-gate')!
    expect(gate.spawn).toEqual([444, BASE, -4.4])
    expect(gate.heading).toBeCloseTo(Math.PI / 2)
    for (const p of PLACES) {
      expect(p.spawn[1], p.id).toBe(p.id === 'campus-gym' ? 4.66 : BASE)
      for (const b of BUILDINGS) expect(within(p.spawn[0], p.spawn[2], b.rect), `${p.id} inside ${b.id}`).toBe(false)
    }
  })
})
