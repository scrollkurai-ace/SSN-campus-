import { describe, expect, test } from 'vitest'
import { area, partition, type Cell, type Layer } from '../src/world/site/partition'
import { siteLayers } from '../src/world/site/layers'
import { BOUNDARY, poly, rect } from '../src/world/site/data'
import type { P2 } from '../src/types'

const L = (r: Parameters<typeof rect>, mat: string, kind: Layer['kind'] = 'soft'): Layer => ({ poly: poly(rect(...r)), mat, kind })
const covers = (c: Cell, x: number, z: number) => {
  if (z < c.z0 || z >= c.z1) return false
  const t = (z - c.z0) / (c.z1 - c.z0)
  return x >= c.a0 + (c.a1 - c.a0) * t && x < c.b0 + (c.b1 - c.b0) * t
}
const inside = (p: readonly P2[], x: number, z: number) => {
  let odd = false
  p.forEach(([ax, az], i) => {
    const [bx, bz] = p[(i + 1) % p.length]
    if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) odd = !odd
  })
  return odd
}

describe('SSN Phase 2 ground partition', () => {
  test('the last shape wins and nothing overlaps', () => {
    const { cells } = partition([L([0, 10, 0, 10], 'a'), L([2, 4, 2, 4], 'b', 'hard'), L([3, 12, 3, 6], 'c', 'hard')])
    const size = (m: string) => area(cells.filter((c) => c.layer.mat === m))
    expect(size('b')).toBeCloseTo(3)
    expect(size('c')).toBeCloseTo(27)
    expect(size('a')).toBeCloseTo(100 - 3 - 21)
  })

  const layers = siteLayers(), { cells } = partition(layers)
  test('covers the whole world exactly once', () => {
    expect(area(cells)).toBeCloseTo(3000 * 3000, -1)
    let x = 13
    const next = () => (x = (x * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 400; i++) {
      const px = -400 + next() * 860, pz = -220 + next() * 400
      const hit = cells.filter((c) => covers(c, px, pz))
      expect(hit.length, `${px}, ${pz}`).toBe(1)
    }
  })
  test('campus ground stays compact and never falls back to far terrain', () => {
    expect(cells.length).toBeLessThan(2000)
    for (const c of cells) {
      const x = (c.a0 + c.b0 + c.a1 + c.b1) / 4, z = (c.z0 + c.z1) / 2
      if (inside(BOUNDARY, x, z)) expect(c.layer.kind).not.toBe('far')
    }
  })
})
