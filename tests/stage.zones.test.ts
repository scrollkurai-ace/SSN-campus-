import { Vector3 } from 'three'
import { afterEach, describe, expect, test } from 'vitest'
import { Batch, putProp } from '../src/kit'
import { nearestRooms, registerZone, zoneAt } from '../src/stage/zones'

const off: (() => void)[] = []
afterEach(() => { off.splice(0).forEach((f) => f()) })

describe('zones', () => {
  test('the smallest zone holding the point wins, and leaving restores the outer one', () => {
    const hall = { min: [0, 0, 0], max: [10, 4, 10] } as const
    const mess = { min: [2, 0, 2], max: [4, 4, 4] } as const
    off.push(registerZone({ min: [...hall.min], max: [...hall.max] }))
    const leave = registerZone({ min: [...mess.min], max: [...mess.max], surface: 'carpet' })
    expect(zoneAt(3, 1, 3)?.surface).toBe('carpet')
    expect(zoneAt(8, 1, 8)?.max[0]).toBe(10)
    leave()
    expect(zoneAt(3, 1, 3)?.max[0]).toBe(10)
  })
  test('outside every zone there is none', () => {
    off.push(registerZone({ min: [0, 0, 0], max: [1, 1, 1] }))
    expect(zoneAt(5, 0, 5)).toBeFalsy()
  })
  test('the nearest rooms come first, outdoor zones are left out and spare places hold nothing', () => {
    off.push(
      registerZone({ min: [20, 0, 0], max: [24, 3, 4] }), registerZone({ min: [0, 0, 0], max: [4, 3, 4] }),
      registerZone({ min: [5, 0, 0], max: [6, 3, 4], indoor: false }),
    )
    const lo = [0, 1, 2].map(() => new Vector3()), hi = [0, 1, 2].map(() => new Vector3())
    nearestRooms(2, 0, 2, lo, hi, 3)
    expect([lo[0].x, hi[0].x, lo[1].x]).toEqual([0, 4, 20])
    expect(lo[2].x).toBeGreaterThan(hi[2].x)
  })
})

test('a ceiling fan baked into a batch spins about its own rod', () => {
  const b = new Batch()
  putProp(b, 'ceilingFan', [12, 3, -7])
  const g = b.toGeometry('fanBlade')!
  const hub = g.getAttribute('uv'), p = g.getAttribute('position')
  expect(hub.count).toBeGreaterThan(0)
  for (let i = 0; i < hub.count; i++) {
    expect([hub.getX(i), hub.getY(i)]).toEqual([12, -7])
    expect(Math.hypot(p.getX(i) - hub.getX(i), p.getZ(i) - hub.getY(i))).toBeLessThan(1)
  }
})
