import { Vector3, type BufferGeometry } from 'three'
import { expect, test } from 'vitest'
import { AvatarRig } from '../src/player/avatarRig'
import { MeshBuilder } from '../src/player/meshBuilder'
import { BIKE, SCOOT, cadence, type AvatarPose } from '../src/player/pose'

const POSES: AvatarPose[] = ['idle', 'walk', 'run', 'sit', 'sitGround', 'ride', 'scoot', 'jump']

/** Positive when faces point outward. */
function volume(g: BufferGeometry) {
  const p = g.attributes.position
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()]
  let sum = 0
  for (let i = 0; i < g.index!.count; i += 3) {
    a.fromBufferAttribute(p, g.index!.getX(i))
    b.fromBufferAttribute(p, g.index!.getX(i + 1))
    c.fromBufferAttribute(p, g.index!.getX(i + 2))
    sum += a.dot(b.cross(c)) / 6
  }
  return sum
}

test('every builder shape faces outward', () => {
  const shape = (f: (m: MeshBuilder) => void) => {
    const m = new MeshBuilder()
    f(m)
    return volume(m.build(false).geometry)
  }
  expect(shape((m) => m.loft([{ y: 0, rx: 1, rz: 1 }, { y: 1, rx: 1, rz: 1 }], { segments: 32 }))).toBeCloseTo(Math.PI, 1)
  expect(shape((m) => m.ellipsoid([0, 3, 0], [1, 1, 1], {}, { segments: 32, rows: 24 }))).toBeCloseTo((4 / 3) * Math.PI, 1)
  expect(shape((m) => m.wheel([0, 0, 0], 1, 0.1, 0, 32, 12))).toBeGreaterThan(0.15)
  for (const to of [[0, 1, 0], [1, 0, 0], [0.3, -1, 0.4]] as [number, number, number][]) {
    expect(shape((m) => m.tube([0, 0, 0], to, 0.2, 0, 12))).toBeGreaterThan(0.1)
  }
})

test('avatars stay within their triangle budgets', () => {
  const triangles = (r: AvatarRig) => r.mesh.geometry.index!.count / 3
  expect(triangles(new AvatarRig('high', true))).toBeLessThan(6000)
  expect(triangles(new AvatarRig('low'))).toBeLessThan(1500)
})

const extent = (rig: AvatarRig) => {
  rig.mesh.updateMatrixWorld(true)
  rig.mesh.skeleton.update()
  const v = new Vector3()
  let low = Infinity
  let high = -Infinity
  let reach = 0
  for (let i = 0; i < rig.mesh.geometry.attributes.position.count; i++) {
    rig.mesh.getVertexPosition(i, v)
    low = Math.min(low, v.y)
    high = Math.max(high, v.y)
    reach = Math.max(reach, v.distanceTo(rig.mesh.boundingSphere!.center))
  }
  return { low, high, reach }
}

test('standing height is 1.7 m and feet stay near the floor through the walk', () => {
  const rig = new AvatarRig('low')
  expect(extent(rig).high).toBeCloseTo(1.7, 1)
  for (let i = 0; i < 40; i++) {
    rig.update(0.05, 'walk', 2.1, true)
    const { low } = extent(rig)
    expect(low).toBeGreaterThan(-0.09)
    expect(low).toBeLessThan(0.05)
  }
})

test('every pose is finite and inside the fixed culling sphere', () => {
  const rig = new AvatarRig('low')
  for (const pose of POSES) {
    for (let i = 0; i < 30; i++) rig.update(0.05, pose, pose === 'run' ? 5 : 2, false)
    const { low, high, reach } = extent(rig)
    expect(Number.isFinite(low + high), pose).toBe(true)
    expect(reach, pose).toBeLessThan(rig.mesh.boundingSphere!.radius)
    expect(low, pose).toBeGreaterThan(-0.12)
  }
})

test('riding puts feet on the pedals and hands on the bars', () => {
  const rig = new AvatarRig('low')
  rig.update(0, 'ride', 4, true)
  for (let i = 0; i < 20; i++) rig.update(0.1, 'ride', 4, true)
  rig.mesh.updateMatrixWorld(true)
  const bones = rig.mesh.skeleton.bones
  const ankle = bones[8].localToWorld(new Vector3(0, -0.38, 0))
  expect(ankle.y).toBeCloseTo(BIKE.crank.y + Math.cos(rig.phase) * BIKE.crank.r + 0.06, 2)
  expect(ankle.z).toBeCloseTo(BIKE.crank.z - Math.sin(rig.phase) * BIKE.crank.r, 2)
  const hand = bones[4].localToWorld(new Vector3(0, -0.26, 0))
  expect(Math.abs(hand.y - BIKE.grip.y)).toBeLessThan(0.06)
  expect(Math.abs(hand.z - BIKE.grip.z)).toBeLessThan(0.06)
  expect(Math.abs(-hand.x - BIKE.grip.x)).toBeLessThan(0.05)
})

test('only moving poses advance the gait', () => {
  expect(cadence('idle', 3)).toBe(0)
  expect(cadence('run', 5)).toBeGreaterThan(cadence('walk', 2))
})

test('a scooter rider has feet on the board and hands on the grips', () => {
  const rig = new AvatarRig('low')
  for (let i = 0; i < 20; i++) rig.update(0.1, 'scoot', 9, true)
  rig.mesh.updateMatrixWorld(true)
  const bones = rig.mesh.skeleton.bones, foot = bones[8].localToWorld(new Vector3(0, -0.38, 0)), hand = bones[4].localToWorld(new Vector3(0, -0.26, 0))
  expect(foot.y).toBeCloseTo(SCOOT.board.y + 0.06, 1)
  expect(Math.abs(foot.z - SCOOT.board.z)).toBeLessThan(0.06)
  expect(Math.abs(hand.y - SCOOT.grip.y)).toBeLessThan(0.08)
  expect(Math.abs(hand.z - SCOOT.grip.z)).toBeLessThan(0.08)
  expect(Math.abs(-hand.x - SCOOT.grip.x)).toBeLessThan(0.07)
})
