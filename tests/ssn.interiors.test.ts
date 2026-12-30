import { describe, expect, test } from 'vitest'
import { Batch } from '../src/kit'
import { BUILDINGS } from '../src/world/buildings'
import { buildCore } from '../src/interiors/ssn/helpers'

const SOURCES = import.meta.glob('../src/{world,interiors,env}/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

describe('Official SSN map interiors and clean rebrand', () => {
  test('buildCore produces solid geometry, colliders, and lift stops for all 22 enterable buildings', () => {
    for (const b of BUILDINGS) {
      const batch = new Batch()
      const stops = buildCore(batch, b)
      expect(batch.triangles, b.id).toBeGreaterThan(20)
      if (b.open.length > 1) expect(stops.length, b.id).toBe(b.open.length)
      for (const c of batch.colliders) expect([...c.p, ...c.h].every((v) => Number.isFinite(v)), b.id).toBe(true)
    }
  })
  test('all 22 parameterized SSN interior modules load cleanly', async () => {
    const mods = await Promise.all([
      import('../src/interiors/ssn/Sace'),
      import('../src/interiors/ssn/IFound'),
      import('../src/interiors/ssn/MainAuditorium'),
      import('../src/interiors/ssn/Canteen'),
      import('../src/interiors/ssn/Som'),
      import('../src/interiors/ssn/Ashwins'),
      import('../src/interiors/ssn/Library'),
      import('../src/interiors/ssn/Cse'),
      import('../src/interiors/ssn/It'),
      import('../src/interiors/ssn/Mechanical'),
      import('../src/interiors/ssn/MeDept'),
      import('../src/interiors/ssn/Ece'),
      import('../src/interiors/ssn/Civil'),
      import('../src/interiors/ssn/Chemical'),
      import('../src/interiors/ssn/Biomedical'),
      import('../src/interiors/ssn/BoysHostel'),
      import('../src/interiors/ssn/GirlsHostel'),
      import('../src/interiors/ssn/IndoorStadium'),
      import('../src/interiors/ssn/Freshers'),
      import('../src/interiors/ssn/MiniAuditorium'),
      import('../src/interiors/ssn/PhysicsChem'),
      import('../src/interiors/ssn/Snu'),
    ])
    for (const m of mods) expect(typeof m.default).toBe('function')
  })
  test('zero Rishihood leftovers remain in src/world, src/interiors, and src/env', () => {
    const banned = /rishihood|sonipat|bahalgarh|damru|pushpa devi|ashok goel|miyawaki|learners arena|chai adda|residency-1|28\.98|77\.09/i
    const hits = Object.entries(SOURCES).filter(([, txt]) => banned.test(txt)).map(([path]) => path)
    expect(hits).toEqual([])
  })
})
