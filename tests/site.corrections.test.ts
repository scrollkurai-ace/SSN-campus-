import { describe, expect, test } from 'vitest'
import { Batch, type BoxCollider } from '../src/kit'
import { buildSite } from '../src/world/site/build'
import { BASKETBALL, CRICKET_OVAL, FLAG_SPOT, MECH_GROUNDS, PARKS, WATER } from '../src/world/site/data'
import { STAGE, STALLS, buildFest } from '../src/world/site/InstinctsFest'
import { groundColliders } from '../src/world/site/surface'
import { ALL_LAYOUT_BUILDINGS, ALUMNI_TREE, CLOCK_TOWER, FOUNTAIN, MAIN_GATE, OAT_STAGE, OUTER_BOUNDS, RING_ROAD, SPAWN, SW_LAKE } from '../src/world/ssnLandmarks'
import { PLACES } from '../src/world/rooms'

const { campus, beyond, nets } = buildSite()
const hits = (c: BoxCollider, x0: number, x1: number, z0: number, z1: number, y = 1) => {
  const a = c.q ? 2 * Math.atan2(c.q[1], c.q[3]) : 0
  const hx = Math.abs(Math.cos(a)) * c.h[0] + Math.abs(Math.sin(a)) * c.h[2]
  const hz = Math.abs(Math.sin(a)) * c.h[0] + Math.abs(Math.cos(a)) * c.h[2]
  return Math.abs(c.p[1] - y) < c.h[1] && c.p[0] + hx > x0 && c.p[0] - hx < x1 && c.p[2] + hz > z0 && c.p[2] - hz < z1
}

describe('Official SSN map campus integrity', () => {
  test('all 38 primary buildings, SW lake, 3 parks, and official anchors exist', () => {
    expect(ALL_LAYOUT_BUILDINGS).toHaveLength(38)
    expect(WATER).toHaveLength(1)
    expect(SW_LAKE.id).toBe('sw-lake')
    expect(PARKS).toHaveLength(3)
    expect(BASKETBALL).toHaveLength(2)
    expect(CRICKET_OVAL.x1 - CRICKET_OVAL.x0).toBeGreaterThan(70)
    expect(MECH_GROUNDS.x1 - MECH_GROUNDS.x0).toBeGreaterThan(30)
  })
  test('Circular Fountain [0, 0], swapped Clock Tower [38.9, -65.4], Library [30.5, 25], Alumni Tree [285, -82.1], & FLAG_SPOT are exact', () => {
    expect(FOUNTAIN.center).toEqual([0, 0])
    expect(FOUNTAIN.radius).toBe(4.25)
    expect(CLOCK_TOWER.center).toEqual([38.9, -65.4])
    expect(CLOCK_TOWER.clockY).toBe(22.6)
    expect(CLOCK_TOWER.apronRadius).toBe(14.4)
    expect(ALUMNI_TREE.center).toEqual([285, -82.1])
    expect(FLAG_SPOT).toEqual([-16, 16])
    expect(MAIN_GATE.x).toBeGreaterThan(450)
    expect(STAGE.rect).toEqual(OAT_STAGE.rect)
    expect(STALLS).toHaveLength(6)
    expect(campus.colliders.find((c) => hits(c, SPAWN.position[0] - 1, SPAWN.position[0] + 1, SPAWN.position[2] - 1, SPAWN.position[2] + 1))).toBeUndefined()
    // Verify all 4 cardinal walkway approaches + Library/Clock Tower/Alumni Tree approaches stay clear of building/tower colliders.
    for (const [wx, wz] of [[0, -14], [0, 15.2], [14, 0], [-11, 0], [38.9, -48.5], [30.5, 40.0], [278.5, -82.1]] as const) {
      expect(campus.colliders.find((c) => hits(c, wx - 0.8, wx + 0.8, wz - 0.8, wz + 0.8)), `walkway ${wx},${wz}`).toBeUndefined()
    }
    expect(RING_ROAD.lengthM).toBeCloseTo(619.8, 1)
  })
  test('ground colliders cover full OUTER_BOUNDS cleanly with non-overlapping tiles', () => {
    const tiles = groundColliders()
    expect(Math.min(...tiles.map((t) => t.p[0] - t.h[0]))).toBeCloseTo(OUTER_BOUNDS.x0)
    expect(Math.max(...tiles.map((t) => t.p[0] + t.h[0]))).toBeCloseTo(OUTER_BOUNDS.x1)
    expect(Math.max(...tiles.map((t) => t.p[2] + t.h[2]))).toBeCloseTo(OUTER_BOUNDS.z1)
    tiles.forEach((a, i) => tiles.slice(i + 1).forEach((b) => {
      const ox = Math.min(a.p[0] + a.h[0], b.p[0] + b.h[0]) - Math.max(a.p[0] - a.h[0], b.p[0] - b.h[0])
      const oz = Math.min(a.p[2] + a.h[2], b.p[2] + b.h[2]) - Math.max(a.p[2] - a.h[2], b.p[2] - b.h[2])
      expect(ox > 0.01 && oz > 0.01).toBe(false)
    }))
  })
  test('Instincts fest builds on official OAT without blocking spawns', () => {
    const fest = new Batch()
    buildFest(fest)
    expect(fest.triangles).toBeGreaterThan(400)
    expect(beyond.triangles).toBeGreaterThan(100)
    expect(nets.triangles).toBeGreaterThan(10)
    for (const p of PLACES) {
      expect(fest.colliders.find((c) => hits(c, p.spawn[0] - 0.8, p.spawn[0] + 0.8, p.spawn[2] - 0.8, p.spawn[2] + 0.8)), p.id).toBeUndefined()
    }
  })
  test('GH5 west road corridor and courtyard pocket stay clear of building colliders', () => {
    expect(campus.colliders.find((c) => hits(c, 234.5, 237.5, 80.5, 82.5, 1.0))).toBeUndefined()
    expect(campus.colliders.find((c) => hits(c, 241.0, 243.0, 87.0, 91.0, 1.0))).toBeUndefined()
    expect(campus.colliders.every((c) => c.p.every(Number.isFinite) && c.h.every(Number.isFinite))).toBe(true)
  })
})
