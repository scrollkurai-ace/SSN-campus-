import { ShaderChunk, ShaderLib } from 'three'
import { describe, expect, test } from 'vitest'
import { carve, FIELD, FIELD_BYTES, isWall, type WallBox } from '../src/env/roomField'
import { FIELD_REACH, installRoomLight, room } from '../src/env/roomShader'

const box = (p: [number, number, number], h: [number, number, number], turn = 0): WallBox => ({
  p: { x: p[0], y: p[1], z: p[2] }, h: { x: h[0], y: h[1], z: h[2] }, q: { x: 0, y: Math.sin(turn / 2), z: 0, w: Math.cos(turn / 2) },
})
const lo = { x: 0, y: 0, z: 0 }, hi = { x: 8, y: 3, z: 8 }
const metres = (field: Uint8Array, x: number, y: number, z: number) => {
  const at = (v: number, size: number, n: number) => Math.min(n - 1, Math.floor((v / size) * n))
  return field[(at(z, hi.z, FIELD.z) * FIELD.y + at(y, hi.y, FIELD.y)) * FIELD.x + at(x, hi.x, FIELD.x)] / 255 * FIELD_REACH
}

describe('distance to the walls', () => {
  test('grows evenly away from a wall and stops at the reach', () => {
    const field = new Uint8Array(FIELD_BYTES).fill(255)
    carve(field, lo, hi, FIELD_REACH, box([-0.1, 1.5, 4], [0.1, 1.5, 4]))
    expect(metres(field, 0.55, 1.5, 4)).toBeCloseTo(0.55, 1)
    expect(metres(field, 1.05, 1.5, 4)).toBeCloseTo(1.05, 1)
    expect(metres(field, 4, 1.5, 4)).toBeCloseTo(FIELD_REACH, 5)
  })
  test('the nearest of two walls counts, in either order', () => {
    const walls = [box([-0.1, 1.5, 4], [0.1, 1.5, 4]), box([4, 1.5, -0.1], [4, 1.5, 0.1])]
    const [a, b] = [walls, [...walls].reverse()].map((list) => {
      const field = new Uint8Array(FIELD_BYTES).fill(255)
      list.forEach((w) => carve(field, lo, hi, FIELD_REACH, w))
      return field
    })
    expect(a).toEqual(b)
    expect(metres(a, 0.9, 1.5, 0.35)).toBeCloseTo(0.35, 1)
  })
  test('a turned wall is measured along its own axes', () => {
    const field = new Uint8Array(FIELD_BYTES).fill(255)
    carve(field, lo, hi, FIELD_REACH, box([4, 1.5, 4], [2, 1.5, 0.1], Math.PI / 2))
    expect(metres(field, 4.65, 1.5, 5.5)).toBeCloseTo(0.55, 1)
    expect(metres(field, 5.5, 1.5, 4)).toBeCloseTo(FIELD_REACH, 5)
  })
  test('a wall far outside the room leaves the field alone', () => {
    const field = new Uint8Array(FIELD_BYTES).fill(255)
    carve(field, lo, hi, FIELD_REACH, box([40, 1.5, 4], [0.1, 1.5, 4]))
    expect(field.every((v) => v === 255)).toBe(true)
  })
})

test('walls, slabs and columns darken their corners; furniture and tilted boxes do not', () => {
  expect(isWall(box([0, 1.5, 0], [3, 1.5, 0.1]))).toBe(true)
  expect(isWall(box([0, 0, 0], [5, 0.15, 5]))).toBe(true)
  expect(isWall(box([0, 1.6, 0], [0.3, 1.6, 0.3]))).toBe(true)
  expect(isWall(box([0, 0.4, 0], [0.6, 0.4, 0.4]))).toBe(false)
  expect(isWall({ ...box([0, 1, 0], [3, 0.1, 1]), q: { x: 0.3, y: 0, z: 0, w: 0.954 } })).toBe(false)
})

test('every lit material shares one set of room uniforms, and installing twice changes nothing', () => {
  installRoomLight()
  const once = ShaderChunk.lights_fragment_maps
  installRoomLight()
  expect(ShaderChunk.lights_fragment_maps).toBe(once)
  for (const kind of ['standard', 'physical', 'lambert'] as const) {
    expect((ShaderLib[kind].uniforms as Record<string, { value: unknown }>).campusRoom.value).toBe(room)
  }
})
