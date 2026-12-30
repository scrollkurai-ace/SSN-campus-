import { describe, expect, test } from 'vitest'
import geo from '../docs/research/campus.geo.json'
import { Batch } from '../src/kit'
import { BUILDINGS } from '../src/world/buildings'
import { buildShell } from '../src/world/ssnShell'
import { ALUMNI_AVENUE, CLOCK_TOWER, SSN_GEO } from '../src/world/ssnLandmarks'
import { TOTEMS } from '../src/world/site/Signs'

describe('Official SSN map shells and geo consistency', () => {
  test('every enterable building shell builds finite geometry and colliders', () => {
    for (const b of BUILDINGS) {
      const batch = new Batch()
      const built = buildShell(b, batch, {})
      expect(built.doors.length, b.id).toBe(b.doors.length)
      expect(batch.triangles, b.id).toBeGreaterThan(100)
      for (const c of batch.colliders) {
        expect([...c.p, ...c.h].every((v) => Number.isFinite(v)), b.id).toBe(true)
        expect(c.h.every((v) => v > 0), b.id).toBe(true)
      }
    }
  })
  test('geo JSON matches official SSN Kalavakkam origin & landmark invariants', () => {
    expect(geo.origin.lat).toBeCloseTo(SSN_GEO.lat, 4)
    expect(geo.origin.lon).toBeCloseTo(SSN_GEO.lon, 4)
    expect(geo.buildings.length).toBeGreaterThanOrEqual(38)
    expect(ALUMNI_AVENUE.plaques).toHaveLength(32)
    expect(CLOCK_TOWER.clockY).toBe(22.6)
    expect(TOTEMS.length).toBeGreaterThanOrEqual(4)
  })
})
