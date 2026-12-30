import { describe, expect, test } from 'vitest'
import { isFurniture, type Look, measureRoom, overlap, seeRoom, shared } from '../src/stage/roomPlace'

type Box = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number]
/** Distance to the nearest of some upright boxes. */
const lookAt = (boxes: Box[]): Look => (x, y, z, dx, dy, dz, far) => {
  const o = [x, y, z], d = [dx, dy, dz]
  let best = far
  for (const b of boxes) {
    let near = 0, end = best
    for (let k = 0; k < 3; k++) {
      if (Math.abs(d[k]) < 1e-9) { if (o[k] < b[k * 2] || o[k] > b[k * 2 + 1]) end = -1; continue }
      const p = (b[k * 2] - o[k]) / d[k], q = (b[k * 2 + 1] - o[k]) / d[k]
      near = Math.max(near, Math.min(p, q)); end = Math.min(end, Math.max(p, q))
    }
    if (near <= end) best = Math.min(best, near)
  }
  return best
}
const T = 0.2, H = 3
const slabs: Box[] = [[-50, 50, -1, 0, -50, 50], [-50, 50, H, H + 1, -50, 50]]
/** A 10 x 8 hall (z 0..8), a 1.8 m corridor (z 8..28) and a 10 x 8 hall beyond it. A side room opens off the corridor by a door. */
const plan: Box[] = [
  ...slabs,
  [-5, 5, 0, H, -T, 0], [-5 - T, -5, 0, H, -T, 36], [5, 5 + T, 0, H, -T, 36], [-5, 5, 0, H, 36, 36 + T],
  [-5, -0.9, 0, H, 8, 8 + T], [0.9, 5, 0, H, 8, 8 + T], [-5, -0.9, 0, H, 28 - T, 28], [0.9, 5, 0, H, 28 - T, 28],
  [-0.9 - T, -0.9, 0, H, 8, 28],
  [0.9, 0.9 + T, 0, H, 8, 14], [0.9, 0.9 + T, 0, H, 15.2, 28], [0.9, 0.9 + T, 2.2, H, 14, 15.2],
]
const look = lookAt(plan)
const zone = { min: [-5, 0, 0] as [number, number, number], max: [5, H, 36] as [number, number, number] }
const at = (x: number, z: number) => measureRoom(look, look, zone, { x, y: 0, z })!
const see = (x: number, z: number) => seeRoom(look, x, 1.5, z)

describe('the room around the player', () => {
  test('a hall ends at its doorway, wherever one stands in it', () => {
    for (const [x, z] of [[0, 4], [0, 1], [-4, 2], [4, 7], [0.5, 7.4]]) {
      const { lo, hi } = at(x, z)
      expect(hi.z).toBeGreaterThan(8)
      expect(hi.z).toBeLessThan(9)
      expect(lo.x).toBeLessThan(-5)
      expect(hi.x).toBeGreaterThan(5)
    }
  })
  test('a corridor runs its whole length, past open side doors, but not into the halls', () => {
    for (const z of [9, 12, 13.6, 14.6, 18, 26]) {
      const { lo, hi } = at(0, z)
      expect(lo.z).toBeGreaterThan(6.9)
      expect(lo.z).toBeLessThan(9)
      expect(hi.z).toBeGreaterThan(27)
      expect(hi.z).toBeLessThan(29.1)
      expect(lo.x).toBeGreaterThan(-1.5)
    }
  })
  test('light runs on past an opening but never out of the zone', () => {
    const { lo, overLo, hi, overHi } = at(0, 4)
    expect(overHi.z).toBe(2)
    expect(overLo.z).toBeCloseTo(0.2)
    expect(hi.x + overHi.x).toBeLessThan(5.5)
    expect(lo.x - overLo.x).toBeGreaterThan(-5.5)
  })
  test('nothing is measured before the floor is there', () => {
    expect(measureRoom(lookAt([]), lookAt([]), zone, { x: 0, y: 0, z: 4 })).toBeNull()
  })
})

describe('what a capture knows', () => {
  test('another spot in the same room, but not the next one', () => {
    expect(shared(see(-4, 1), see(0, 4))).toBeGreaterThan(0.9)
    expect(shared(see(0, 26), see(0, 12))).toBeGreaterThan(0.9)
    expect(shared(see(0, 7), see(0, 12))).toBeLessThan(0.15)
    expect(shared(see(0, 9), see(0, 4))).toBeLessThan(0.15)
  })
  test('two boxes are the same room when they share most of the smaller floor on one storey', () => {
    const hall = at(0, 4), same = at(3, 2), corridor = at(0, 18)
    expect(overlap(hall, same)).toBeGreaterThan(0.9)
    expect(overlap(hall, corridor)).toBeLessThan(0.1)
    const above = { lo: hall.lo.clone().setY(3.4), hi: hall.hi.clone().setY(6) }
    expect(overlap(hall, above)).toBe(0)
  })
})

test('cupboards are seen past; doors, floors and columns up to the ceiling are not', () => {
  expect(isFurniture({ x: 0.48, y: 1.05, z: 0.3 })).toBe(true)
  expect(isFurniture({ x: 0.55, y: 1.05, z: 0.03 })).toBe(false)
  expect(isFurniture({ x: 2, y: 0.15, z: 2 })).toBe(false)
  expect(isFurniture({ x: 0.3, y: 1.6, z: 0.3 })).toBe(false)
})
