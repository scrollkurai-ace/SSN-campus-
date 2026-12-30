import RAPIER from '@dimforge/rapier3d-compat'
import { PerspectiveCamera, Vector3 } from 'three'
import { beforeAll, expect, test } from 'vitest'
import { aimCamera, CAMERA_RADIUS, createCameraRig, placeCamera } from '../src/player/camera'
import { CAPSULE, CENTRE, createMotor, stepMotor, teleportMotor, type Motor } from '../src/player/motor'
import type { P3 } from '../src/types'

const DT = 1 / 60
beforeAll(() => RAPIER.init())

const box = (world: RAPIER.World, centre: P3, half: P3, tilt = 0) => world.createCollider(
  RAPIER.ColliderDesc.cuboid(...half).setTranslation(...centre)
    .setRotation({ x: Math.sin(tilt / 2), y: 0, z: 0, w: Math.cos(tilt / 2) }),
)

function setup(at: P3 = [0, 0, 0], floor = true) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  if (floor) box(world, [0, -0.5, 0], [60, 0.5, 60])
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
  const collider = world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE.halfHeight, CAPSULE.radius), body)
  const motor = createMotor(RAPIER, world, body, collider)
  teleportMotor(motor, at)
  return { world, motor }
}
const feet = (m: Motor) => {
  const { x, y, z } = m.body.translation()
  return { x, y: y - CENTRE, z }
}
function run(world: RAPIER.World, m: Motor, seconds: number, vx = 0, vz = 0, jump = false, watch?: () => void) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    stepMotor(m, vx, vz, jump && i === 0, 13, DT)
    world.step()
    watch?.()
  }
}

test('stands still on flat ground and walks at the asked speed', () => {
  const { world, motor } = setup()
  run(world, motor, 1)
  expect(feet(motor).y).toBeCloseTo(0, 1)
  expect(motor.grounded).toBe(true)
  run(world, motor, 2, 0, -2)
  expect(motor.speed).toBeCloseTo(2, 1)
  expect(feet(motor).z).toBeLessThan(-3.6)
  expect(Math.abs(feet(motor).y)).toBeLessThan(0.03)
})

test.each([['walking', 2.1], ['running', 5.2], ['cycling', 9.5]])('climbs and descends 0.18 m stairs while %s', (_, speed) => {
  const { world, motor } = setup([0, 0, 1.5])
  const steps = 14
  for (let i = 0; i < steps; i++) box(world, [0, 0.09 * (i + 1), -i * 0.28 - 0.14], [1, 0.09 * (i + 1), 0.14])
  const top = steps * 0.18
  box(world, [0, top / 2, -steps * 0.28 - 5], [1, top / 2, 5])
  run(world, motor, 0.3)
  run(world, motor, (1.5 + steps * 0.28 + 1.5) / speed + 0.8, 0, -speed)
  expect(feet(motor).y).toBeCloseTo(top, 1)
  let airborne = 0
  run(world, motor, 7 / speed + 1, 0, speed, false, () => { if (!motor.grounded) airborne++ })
  expect(feet(motor).y).toBeCloseTo(0, 1)
  if (speed < 3) expect(airborne).toBe(0)
})

test('walks up a ramp but not a steep bank', () => {
  const gentle = setup([0, 0, 4])
  box(gentle.world, [0, 0, 0], [2, 0.1, 6], 0.3)
  run(gentle.world, gentle.motor, 5, 0, -2)
  expect(feet(gentle.motor).y).toBeGreaterThan(0.8)
  const steep = setup([0, 0, 4])
  box(steep.world, [0, 0, 0], [2, 0.1, 6], 1.15)
  run(steep.world, steep.motor, 5, 0, -2)
  expect(feet(steep.motor).y).toBeLessThan(0.6)
})

test('slides along walls, never through them, and fits a 1.1 m door', () => {
  const { world, motor } = setup()
  box(world, [-3.55, 1.5, -2], [3, 1.5, 0.1])
  box(world, [3.55, 1.5, -2], [3, 1.5, 0.1])
  run(world, motor, 0.3)
  run(world, motor, 2, 0, -5.2)
  expect(feet(motor).z).toBeLessThan(-5)
  teleportMotor(motor, [2, 0, 0])
  run(world, motor, 2, 0, -9.5)
  expect(feet(motor).z).toBeGreaterThan(-1.62)
  expect(motor.speed).toBeLessThan(0.1)
})

test('jumps once, lands, and stops at a low ceiling', () => {
  const { world, motor } = setup()
  run(world, motor, 0.5)
  let peak = 0
  run(world, motor, 1.5, 0, 0, true, () => { peak = Math.max(peak, feet(motor).y) })
  expect(peak).toBeGreaterThan(0.7)
  expect(peak).toBeLessThan(1.1)
  expect(motor.grounded).toBe(true)
  box(world, [0, 2.1, 0], [1, 0.1, 1])
  peak = 0
  run(world, motor, 1, 0, 0, true, () => { peak = Math.max(peak, feet(motor).y) })
  expect(peak).toBeLessThan(0.31)
  expect(motor.grounded).toBe(true)
})

test('a teleport waits for a floor that loads late', () => {
  const { world, motor } = setup([0, 9, 0], false)
  run(world, motor, 2, 1, 1)
  expect(feet(motor)).toMatchObject({ x: 0, y: expect.closeTo(9), z: 0 })
  box(world, [0, 8.9, 0], [4, 0.1, 4])
  run(world, motor, 1)
  expect(feet(motor).y).toBeCloseTo(9, 1)
  expect(motor.grounded).toBe(true)
})

test('a teleport into something solid ends up clear of it', () => {
  const { world, motor } = setup([20, 0, 20])
  const block = box(world, [0, 1, 0], [0.6, 1, 0.6])
  run(world, motor, 0.2)
  teleportMotor(motor, [0, 0, 0])
  run(world, motor, 0.5)
  const { x, y, z } = feet(motor)
  expect(Math.max(Math.abs(x), Math.abs(z))).toBeGreaterThan(0.85)
  expect(y).toBeCloseTo(0, 1)
  expect(block.isValid()).toBe(true)
})

test('a long teleport does not sweep through the world', () => {
  const { world, motor } = setup()
  box(world, [10, 2, 0], [0.2, 2, 30])
  run(world, motor, 0.3)
  teleportMotor(motor, [20, 0, 5])
  run(world, motor, 0.3)
  expect(feet(motor)).toMatchObject({ x: expect.closeTo(20, 3), z: expect.closeTo(5, 3) })
})

test('a fixed sensor notices the player', () => {
  const { world, motor } = setup()
  const { DEFAULT, KINEMATIC_FIXED } = RAPIER.ActiveCollisionTypes
  motor.collider.setActiveCollisionTypes(DEFAULT | KINEMATIC_FIXED)
  const sensor = world.createCollider(RAPIER.ColliderDesc.cuboid(1, 1, 1).setTranslation(0, 1, -4).setSensor(true))
  run(world, motor, 0.3)
  expect(world.intersectionPair(sensor, motor.collider)).toBe(false)
  run(world, motor, 2, 0, -2)
  expect(world.intersectionPair(sensor, motor.collider)).toBe(true)
})

test('the camera stays inside a small room from every angle', () => {
  const { world, motor } = setup()
  const half = 1.2
  const height = 2.6
  for (const s of [-1, 1]) {
    box(world, [s * (half + 0.1), height / 2, 0], [0.1, height / 2, half + 0.2])
    box(world, [0, height / 2, s * (half + 0.1)], [half + 0.2, height / 2, 0.1])
  }
  box(world, [0, height + 0.1, 0], [half + 0.2, 0.1, half + 0.2])
  world.step()
  const rig = createCameraRig()
  const camera = new PerspectiveCamera(60, 2)
  const ball = new RAPIER.Ball(CAMERA_RADIUS)
  const filter = RAPIER.QueryFilterFlags.ONLY_FIXED | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS
  const at = new Vector3()
  for (const x of [-0.85, 0, 0.85]) {
    at.set(x, 0, 0.85)
    aimCamera(rig, 0, 'third')
    for (let i = 0; i < 400; i++) {
      rig.yaw += 0.1
      rig.pitch = Math.sin(i * 0.13) * 0.9 - 0.3
      placeCamera(rig, camera, at, 1.56, 'third', world, ball, motor.collider, filter, false, DT)
      const p = camera.position
      expect(Math.max(Math.abs(p.x), Math.abs(p.z))).toBeLessThan(half - CAMERA_RADIUS + 0.02)
      expect(p.y).toBeGreaterThan(CAMERA_RADIUS - 0.02)
      expect(p.y).toBeLessThan(height - CAMERA_RADIUS + 0.02)
    }
  }
  expect(camera.near).toBeLessThan(CAMERA_RADIUS / 1.6)
})
