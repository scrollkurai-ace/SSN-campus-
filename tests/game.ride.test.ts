import RAPIER from '@dimforge/rapier3d-compat'
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { DRIVE, freshDrive, kindOf, stepDrive, type DriveInput } from '../src/player/drive'
import { CAPSULE, CENTRE, createMotor, RIDE, stepMotor, teleportMotor, type Motor } from '../src/player/motor'
import { commands, usePlayerState } from '../src/player/state'
import { useGame } from '../src/state/store'
import { dodge, LEAP } from '../src/game/crowd/dodge'
import { groundColliders } from '../src/world/site/surface'
import { STANDS, RAMPS, LAP } from '../src/game/data/rides'
import { freshCombo, hit, medalFor, pointsForAir, stepCombo, trick } from '../src/game/gigs/rules'
import { again, run, startLap, stepRun, useRun } from '../src/game/gigs/run'
import { FRESH, restoreGame } from '../src/game/rules'
import { useSave } from '../src/game/save'
import { pay } from '../src/game/money'
import { useSession } from '../src/game/session'
import type { P3 } from '../src/types'
import { buildingAt } from '../src/game/data/places'
import { index, reached } from './helpers/siteGrid'

vi.useFakeTimers()
const DT = 1 / 60
beforeAll(() => RAPIER.init())
const input = (o: Partial<DriveInput> = {}): DriveInput => ({ gas: 0, steer: 0, drift: false, nitro: false, ...o })
const speedOf = (s: { vx: number; vz: number }) => Math.hypot(s.vx, s.vz)

describe('driving', () => {
  const drive = (o: Partial<DriveInput>, seconds: number, dt = DT, s = freshDrive(0)) => {
    for (let t = 0; t < seconds; t += dt) stepDrive(s, input(o), true, dt)
    return s
  }
  test.each([1 / 60, 1 / 30])('tops out, boosts and reverses at the same speeds (%f)', (dt) => {
    expect(speedOf(drive({ gas: 1 }, 6, dt))).toBeCloseTo(DRIVE.top, 0)
    const s = drive({ gas: 1 }, 6, dt)
    s.nitro = 1
    expect(speedOf(drive({ gas: 1, nitro: true }, 1.6, dt, s))).toBeGreaterThan(DRIVE.top + 3)
    expect(speedOf(drive({ gas: -1 }, 4, dt))).toBeCloseTo(DRIVE.reverse, 0)
  })
  test('gas goes forward and left turns left', () => {
    expect(drive({ gas: 1 }, 1).vz).toBeLessThan(-4)
    expect(drive({ gas: 1, steer: -1 }, 0.5).heading).toBeGreaterThan(0.2)
  })
  test('a drift slides and releases cleanly', () => {
    const s = drive({ gas: 1 }, 4)
    drive({ gas: 1, steer: 1, drift: true }, 0.6, DT, s)
    expect(Math.abs(s.slip)).toBeGreaterThan(0.26)
    drive({ gas: 1 }, 1.5, DT, s)
    expect(Math.abs(s.slip)).toBeLessThan(0.05)
  })
  test('boost drains and regenerates', () => {
    const s = drive({ gas: 1, nitro: true }, 10)
    expect(s.nitro).toBeGreaterThanOrEqual(0)
    expect(s.nitro).toBeLessThan(0.1)
    drive({ gas: 1, steer: 1, drift: true }, 30, DT, s)
    expect(s.nitro).toBe(1)
  })
  test('scooters and bicycles are told apart by id', () => {
    expect(kindOf('scooter:dash')).toBe('scooter')
    expect(kindOf('site:gate')).toBe('bicycle')
  })
})

describe('jumps', () => {
  const box = (world: RAPIER.World, centre: P3, half: P3, tilt = 0) => world.createCollider(
    RAPIER.ColliderDesc.cuboid(...half).setTranslation(...centre).setRotation({ x: Math.sin(tilt / 2), y: 0, z: 0, w: Math.cos(tilt / 2) }))
  function setup(z: number) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    box(world, [0, -0.5, 0], [60, 0.5, 60])
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
    const collider = world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE.halfHeight, CAPSULE.radius), body)
    const motor = createMotor(RAPIER, world, body, collider)
    teleportMotor(motor, [0, 0, z])
    return { world, motor }
  }
  const go = (world: RAPIER.World, m: Motor, seconds: number, speed: number, watch?: () => void) => {
    for (let i = 0; i < seconds / DT; i++) { stepMotor(m, 0, -speed, false, 40, DT, RIDE); world.step(); watch?.() }
  }
  const ramp = (world: RAPIER.World) => {
    const r = RAMPS[0], slope = Math.atan2(r.h, r.len)
    box(world, [0, r.h / 2 - 0.1 * Math.cos(slope), -(0.1 * Math.sin(slope))], [r.w / 2, 0.1, Math.hypot(r.h, r.len) / 2], slope)
  }
  test.each([13, 18])('a ramp at %i m/s launches cleanly and lands', (speed) => {
    const { world, motor } = setup(12)
    ramp(world)
    let top = 0, air = 0
    go(world, motor, 3, speed, () => { top = Math.max(top, motor.body.translation().y - CENTRE); air = Math.max(air, motor.airTime) })
    expect(air).toBeGreaterThan(0.4)
    expect(air).toBeLessThan(1.6)
    expect(top).toBeGreaterThan(1.2)
    expect(motor.grounded).toBe(true)
    expect(motor.lastAir).toBeCloseTo(air, 1)
  })
})

describe('where things stand', () => {
  test('every scooter stand is clear ground', () => {
    for (const s of STANDS) expect(reached[index(s.p[0], s.p[2])], s.id).toBe(1)
    expect(STANDS.every((s) => kindOf(s.id) === 'scooter')).toBe(true)
  })
  test('the real 619.8 m Campus Dash loop, stands, and ramps sit outside every building', () => {
    LAP.line.forEach(([x, z], i) => {
      const [nx, nz] = LAP.line[Math.min(i + 1, LAP.line.length - 1)]
      for (let t = 0; t <= 1; t += 0.05) expect(buildingAt(x + (nx - x) * t, 0.2, z + (nz - z) * t)?.id ?? null, `${i} ${t.toFixed(2)}`).toBeNull()
    })
    for (const { p } of [...STANDS, ...RAMPS]) expect(buildingAt(p[0], 0.2, p[2])).toBeNull()
  })
})

describe('people get out of the way', () => {
  test('someone in front jumps to the nearer side', () => {
    const side = dodge(0.3, -6, 0, -12)
    expect(side).not.toBeNull()
    expect(side![0]).toBeGreaterThan(0.9)
    expect(0.3 + side![0] * LEAP).toBeGreaterThan(1.2)
    expect(dodge(-0.3, -6, 0, -12)![0]).toBeLessThan(-0.9)
  })
  test('nobody jumps for slow or distant riders', () => {
    expect(dodge(0, -6, 0, -2)).toBeNull()
    expect(dodge(0, -30, 0, -12)).toBeNull()
    expect(dodge(0, 6, 0, -12)).toBeNull()
  })
})

describe('Campus Dash', () => {
  beforeEach(() => {
    useGame.getState().reset()
    useSave.getState().wipe()
    useSession.setState({ panel: 'start', card: null, toasts: [], talk: null })
    usePlayerState.setState({ riding: null })
    commands.teleport = commands.mount = null
    useRun.setState({ phase: 'off', gate: 0, result: null })
  })
  const ride = (seconds: number, upTo = LAP.gates.length) => {
    startLap()
    usePlayerState.setState({ riding: 'scooter:dash' })
    let [x, z] = [LAP.start.p[0], LAP.start.p[2]]
    stepRun(x, 0, z, true, false, DT)
    const each = seconds / upTo
    for (const g of LAP.gates.slice(0, upTo)) {
      const [ax, az] = [x, z], n = Math.max(1, Math.ceil(Math.hypot(g.p[0] - x, g.p[1] - z) / 0.9))
      for (let i = 1; i <= n; i++) stepRun(x = ax + ((g.p[0] - ax) * i) / n, 0, z = az + ((g.p[1] - az) * i) / n, true, false, each / n)
    }
  }
  test('matches the real OSM 9-gate Campus Dash contract', () => {
    expect(LAP.title).toBe('Campus Dash')
    expect(LAP.hour).toBe(8)
    expect(LAP.gates).toHaveLength(9)
    expect(LAP.samosas).toHaveLength(18)
    expect(LAP.medals).toEqual([42, 55, 78])
  })
  test('a fast lap pays gold and is remembered', () => {
    ride(LAP.medals[0] - 2)
    expect(useRun.getState().phase).toBe('won')
    expect(useRun.getState().result!.medal).toBe(0)
    expect(useSave.getState().rupees).toBeGreaterThanOrEqual(LAP.pay[0])
  })
  test('gates count in order and cannot be skipped', () => {
    startLap()
    stepRun(LAP.gates[2].p[0], 0, LAP.gates[2].p[1], true, false, DT)
    expect(useRun.getState().gate).toBe(0)
    expect(hit(0, 0.5, 0, -0.4, 0.2, 0, 0.3)).toBe(true)
    expect(hit(0, 10, 0, 9, 0, 0, 4)).toBe(false)
  })
  test('pause stops clock and teleporting ends lap', () => {
    ride(10, 2)
    const before = run.time, g = LAP.gates[1].p
    stepRun(g[0], 0, g[1], true, true, 5)
    expect(run.time).toBe(before)
    stepRun(g[0], 0, g[1] - 40, true, false, DT)
    expect(useRun.getState().phase).toBe('off')
    again()
    expect(useRun.getState().phase).toBe('on')
  })
  test('medals', () => {
    expect([30, LAP.medals[0], LAP.medals[1], LAP.medals[2], 999].map((t) => medalFor(t, LAP.medals))).toEqual([0, 0, 1, 2, -1])
  })
})

describe('stunts & money', () => {
  test('tricks add up and crash clears combo', () => {
    const c = freshCombo()
    trick(c, 'air', pointsForAir(1))
    trick(c, 'near', 50)
    expect(c.times).toBe(2)
    expect(stepCombo(c, 1.6, 0)).toBe((400 + 50) * 2)
    trick(c, 'air', 400)
    expect(stepCombo(c, 0.1, 8)).toBe(-1)
  })
  test('money clamps safely', () => {
    useSave.getState().wipe()
    pay(12.7); expect(useSave.getState().rupees).toBe(12)
    pay(1e9); expect(useSave.getState().rupees).toBe(99_999)
    expect(restoreGame({ ...FRESH, rupees: -4, gigBest: { lap: 'fast' } })).toMatchObject({ rupees: 0, gigBest: {} })
  })
})

test('flat ground across real Kalavakkam campus never knocks or lifts a scooter', () => {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  for (const { p, h } of groundColliders()) world.createCollider(RAPIER.ColliderDesc.cuboid(h[0], h[1], h[2]).setTranslation(p[0], p[1], p[2]))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
  const m = createMotor(RAPIER as never, world, body, world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE.halfHeight, CAPSULE.radius), body))
  let knocks = 0, high = 0
  for (const speed of [6, 13, 18]) for (const [x, z, angle] of [[446, -4.4, 1.57], [150.5, 20, 0], [-44, 0, 3.14], [-139, -9, 0], [0, 22, -1.57]]) {
    teleportMotor(m, [x, 0.1, z])
    for (let i = 0; i < 120; i++) {
      stepMotor(m, -Math.sin(angle) * speed, -Math.cos(angle) * speed, false, 60, 1 / 60, RIDE)
      if (m.bumped) knocks++
      world.step()
      if (i > 30) high = Math.max(high, body.translation().y - CENTRE)
    }
  }
  world.free()
  expect(knocks).toBe(0)
  expect(high).toBeLessThan(0.03)
})
