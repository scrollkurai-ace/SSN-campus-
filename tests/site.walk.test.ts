import { describe, expect, test } from 'vitest'
import { ALL_LAYOUT_BUILDINGS, ALUMNI_AVENUE, CLOCK_TOWER, SSN_GEO } from '../src/world/ssnLandmarks'
import { BUILDINGS } from '../src/world/buildings'
import { PLACES } from '../src/world/rooms'
import { TREES } from '../src/world/site/data'
import { BICYCLES, farTrees, plants, roadEdgeClearance } from '../src/world/site/planting'
import { STREET_LAMPS } from '../src/world/site/streetLampData'
import { SEATS } from '../src/world/site/structures'
import { buildSite } from '../src/world/site/build'
import type { BoxCollider } from '../src/kit'
import { MAIN_CANTEEN } from '../src/world/buildings'
import { OUTDOOR_FINDS_LAYOUT } from '../src/data/ssnMapLayout'

const { campus } = buildSite()
const hits = (c: BoxCollider, x: number, z: number, pad = 0.25, y = 1) => {
  const a = c.q ? 2 * Math.atan2(c.q[1], c.q[3]) : 0
  const hx = Math.abs(Math.cos(a)) * c.h[0] + Math.abs(Math.sin(a)) * c.h[2]
  const hz = Math.abs(Math.sin(a)) * c.h[0] + Math.abs(Math.cos(a)) * c.h[2]
  return Math.abs(c.p[1] - y) < c.h[1] && Math.abs(c.p[0] - x) < hx + pad && Math.abs(c.p[2] - z) < hz + pad
}

describe('Official SSN map walking & placement checks', () => {
  test('all 34 places and bicycles sit clear of building colliders', () => {
    for (const p of PLACES) {
      for (const b of BUILDINGS) {
        const inside = p.spawn[0] > b.rect.x0 && p.spawn[0] < b.rect.x1 && p.spawn[2] > b.rect.z0 && p.spawn[2] < b.rect.z1
        expect(inside, `${p.id} inside ${b.id}`).toBe(false)
      }
      expect(campus.colliders.find((c) => hits(c, p.spawn[0], p.spawn[2], 0.1)), `${p.id} hit collider`).toBeUndefined()
    }
    for (const bc of BICYCLES) {
      expect(campus.colliders.find((c) => hits(c, bc.p[0], bc.p[2], 0.1)), bc.id).toBeUndefined()
    }
  })
  test('trees, benches, lamps, and official stats are populated', () => {
    expect(TREES.length).toBeGreaterThan(80)
    expect(SEATS.length).toBeGreaterThanOrEqual(8)
    expect(STREET_LAMPS.length).toBeGreaterThan(100)
    expect(ALUMNI_AVENUE.plaques).toHaveLength(32)
    expect(CLOCK_TOWER.height).toBe(26)
    expect(SSN_GEO.lat).toBeCloseTo(12.751669, 4)
    expect(ALL_LAYOUT_BUILDINGS.length).toBe(38)
  })
  test('zero trees stand on or within 2.0 m of any campus road, and Main Canteen sits beside Sports Complex', () => {
    const TREE_KINDS = new Set(['neem', 'gulmohar', 'gulmoharBloom', 'cassiaBloom', 'palm', 'ashoka'])
    const items = plants()
    let treeCount = 0
    for (const [kind, list] of Object.entries(items)) {
      if (!TREE_KINDS.has(kind) || !list) continue
      for (const t of list) {
        treeCount++
        expect(roadEdgeClearance(t.p[0], t.p[2]), `${kind} at ${t.p[0].toFixed(1)},${t.p[2].toFixed(1)}`).toBeGreaterThanOrEqual(2.0)
      }
    }
    expect(treeCount).toBeGreaterThan(80)
    for (const [kind, list] of Object.entries(farTrees())) {
      if (!list) continue
      for (const t of list) {
        expect(roadEdgeClearance(t.p[0], t.p[2]), `far ${kind} at ${t.p[0].toFixed(1)},${t.p[2].toFixed(1)}`).toBeGreaterThanOrEqual(2.5)
      }
    }
    // Relocated Main Canteen sits beside Sports Complex, and zero canteen artifacts remain at old Main Aud spot.
    expect(MAIN_CANTEEN.rect.x1).toBeLessThanOrEqual(-195)
    expect(MAIN_CANTEEN.rect.z0).toBeLessThan(-45)
    expect(MAIN_CANTEEN.rect.z1).toBeGreaterThan(-45)
    expect(ALL_LAYOUT_BUILDINGS.some((b) => b.id === 'main-canteen' && b.bbox.x0 > 290)).toBe(false)
    const canteenFind = OUTDOOR_FINDS_LAYOUT.find((f) => f.id === 'main-canteen')!
    expect(canteenFind.x).toBeLessThan(-185)
  })
})
