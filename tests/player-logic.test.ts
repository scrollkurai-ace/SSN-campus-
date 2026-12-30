import { describe, expect, test } from 'vitest'
import {
  actionForKey, approachAngle, cameraRelative, clampPitch, dampAngle, headingOf, joystickVector, moveAxes,
  nearestInteractable, twoBoneReach, wrapAngle, type Held,
} from '../src/player/logic'

const none: Held = {
  forward: 0, back: 0, left: 0, right: 0, run: 0, turnLeft: 0, turnRight: 0, jump: 0, interact: 0, view: 0, sit: 0, bike: 0, horn: 0,
}
const still = { x: 0, y: 0 }

describe('input mapping', () => {
  test('WASD and arrows share actions; other keys are ignored', () => {
    expect(actionForKey('KeyW')).toBe('forward')
    expect(actionForKey('ArrowUp')).toBe('forward')
    expect(actionForKey('ShiftRight')).toBe('run')
    expect(actionForKey('KeyV')).toBe('view')
    expect(actionForKey('KeyP')).toBeNull()
  })
  test('diagonals and key plus stick never exceed full speed', () => {
    const out = { x: 0, y: 0 }
    moveAxes(out, { ...none, forward: 1, right: 1 }, still)
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1)
    moveAxes(out, { ...none, forward: 2 }, { x: 0, y: 1 })
    expect(out).toEqual({ x: 0, y: 1 })
  })
  test('opposite keys cancel', () => {
    expect(moveAxes({ x: 9, y: 9 }, { ...none, left: 1, right: 1 }, still)).toEqual({ x: 0, y: 0 })
  })
  test('joystick has a dead zone, is analogue, and clamps at its rim with up as forward', () => {
    const out = { x: 0, y: 0 }
    expect(joystickVector(out, 0, 0, 50)).toEqual({ x: 0, y: 0 })
    expect(joystickVector(out, 4, 3, 50)).toEqual({ x: 0, y: 0 })
    joystickVector(out, 0, -30, 50)
    expect(out.y).toBeGreaterThan(0.4)
    expect(out.y).toBeLessThan(0.7)
    joystickVector(out, 0, -500, 50)
    expect(out.y).toBeCloseTo(1)
  })
})

describe('camera-relative movement', () => {
  const go = (x: number, y: number, yaw: number) => cameraRelative({ x: 0, z: 0 }, { x, y }, yaw)
  test('yaw 0 walks north and strafes east', () => {
    expect(go(0, 1, 0).z).toBeCloseTo(-1)
    expect(go(1, 0, 0).x).toBeCloseTo(1)
  })
  test('a quarter turn left walks west', () => {
    const d = go(0, 1, Math.PI / 2)
    expect(d.x).toBeCloseTo(-1)
    expect(d.z).toBeCloseTo(0)
  })
  test('forward always matches the heading it came from', () => {
    for (const yaw of [-3, -1.2, 0.4, 2.9]) {
      const d = go(0, 1, yaw)
      expect(headingOf(d.x, d.z)).toBeCloseTo(yaw)
    }
  })
})

describe('angles', () => {
  test('turning crosses the half-turn seam the short way', () => {
    expect(wrapAngle(Math.PI * 3)).toBeCloseTo(Math.PI)
    expect(approachAngle(3.1, -3.1, 0.05)).toBeCloseTo(wrapAngle(3.15))
    expect(Math.abs(dampAngle(3.1, -3.1, 1000, 1))).toBeCloseTo(3.1)
  })
  test('pitch stops before the camera flips over', () => {
    expect(clampPitch(9, 'first')).toBeLessThan(Math.PI / 2)
    expect(clampPitch(-9, 'third')).toBeGreaterThan(-Math.PI / 2)
  })
})

describe('nearest interactable', () => {
  const item = (id: string, x: number, y: number, z: number, radius = 2) => ({ id, position: [x, y, z] as const, radius })
  test('picks the closest one in range', () => {
    expect(nearestInteractable([item('far', 1.5, 1, 0), item('near', 0.5, 1, 0)], 0, 0, 0)?.id).toBe('near')
  })
  test('respects each radius', () => {
    expect(nearestInteractable([item('small', 1, 1, 0, 0.5), item('large', 1.8, 1, 0)], 0, 0, 0)?.id).toBe('large')
    expect(nearestInteractable([item('a', 5, 1, 0)], 0, 0, 0)).toBeNull()
  })
  test('ignores the storeys above and below but allows floor and wall heights', () => {
    expect(nearestInteractable([item('up', 0, 4.4, 0)], 0, 0, 0)).toBeNull()
    expect(nearestInteractable([item('down', 0, -2.6, 0)], 0, 0, 0)).toBeNull()
    expect(nearestInteractable([item('floor', 0, 0, 0)], 0, 0, 0)?.id).toBe('floor')
    expect(nearestInteractable([item('sign', 0, 2.2, 0)], 0, 0, 0)?.id).toBe('sign')
  })
  test('a person wins over the bench they stand beside, but not from across the room', () => {
    const bench = item('bench', 0.4, 0.5, 0), at = (x: number) => ({ ...item('person', x, 1, 0), pull: 1.8 })
    expect(nearestInteractable([bench, at(1.6)], 0, 0, 0)?.id).toBe('person')
    expect(nearestInteractable([bench, at(4)], 0, 0, 0)?.id).toBe('bench')
  })
})

test('two-bone reach lands the end on its target, or points at it when out of range', () => {
  const end = (r: { upper: number; bend: number }, sign: number) => [
    Math.sin(r.upper) * 0.42 + Math.sin(r.upper + sign * r.bend) * 0.38,
    Math.cos(r.upper) * 0.42 + Math.cos(r.upper + sign * r.bend) * 0.38,
  ]
  const knee = end(twoBoneReach({ upper: 0, bend: 0 }, 0.2, 0.6, 0.42, 0.38, true), -1)
  expect(knee[0]).toBeCloseTo(0.2)
  expect(knee[1]).toBeCloseTo(0.6)
  const elbow = end(twoBoneReach({ upper: 0, bend: 0 }, 0.3, 0.4, 0.42, 0.38, false), 1)
  expect(elbow[0]).toBeCloseTo(0.3)
  expect(elbow[1]).toBeCloseTo(0.4)
  expect(end(twoBoneReach({ upper: 0, bend: 0 }, 0, 5, 0.42, 0.38, true), -1)[1]).toBeCloseTo(0.8)
})
