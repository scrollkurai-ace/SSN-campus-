import RAPIER from '@dimforge/rapier3d-compat'
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { Group, type Mesh } from 'three'
import { Batch, skipFine } from '../src/kit'
import { propBatch } from '../src/kit/props'
import { CAPSULE, CENTRE, createMotor, stepMotor, teleportMotor } from '../src/player/motor'
import { setFloorCheck } from '../src/player/state'
import { BUILDINGS, type Side } from '../src/world/buildings'
import { INTERIORS, away, floorReady, missingAt, missingFor, setPhase, useInteriors } from '../src/world/nearInteriors'
import { FLIGHTS, PLACES, ROOMS } from '../src/world/rooms'

afterEach(() => {
  useInteriors.setState({ phase: {} })
  setFloorCheck(null)
})
const owners = (x: number, y: number, z: number) =>
  INTERIORS.filter((it) => it.owns.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1)).map((it) => it.id)

describe('Official SSN map interior loading contract', () => {
  test('all 22 buildings have an interior entry and every room belongs to exactly one', () => {
    expect(INTERIORS).toHaveLength(22)
    for (const r of ROOMS) {
      const [x, y, z] = r.spawn
      const own = owners(x, y + 0.5, z)
      expect(own, r.id).toHaveLength(1)
      const it = INTERIORS.find((i) => i.id === own[0])!
      expect(away(it.building.rect, x, z), r.id).toBeLessThan(it.near)
      expect(it.seen(x, y + 1.7, z), `${r.id} visible inside`).toBe(true)
    }
  })
  test('no floor has two owners, and flights have one owner', () => {
    for (let i = 0; i < INTERIORS.length; i++) for (let j = i + 1; j < INTERIORS.length; j++) {
      for (const a of INTERIORS[i].owns) for (const b of INTERIORS[j].owns) {
        const both = a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.y0 < b.y1 - 0.01 && b.y0 < a.y1 - 0.01 && a.z0 < b.z1 - 0.01 && b.z0 < a.z1 - 0.01
        expect(both, `${INTERIORS[i].id} ${INTERIORS[j].id}`).toBe(false)
      }
    }
    for (const f of FLIGHTS) for (const t of [0.05, 0.5, 0.95]) {
      expect(owners((f.x0 + f.x1) / 2, f.y0 + (f.y1 - f.y0) * t + 0.1, (f.z0 + f.z1) / 2), f.id).toHaveLength(1)
    }
  })
  test('open ground never waits for anything', () => {
    for (const p of PLACES) expect(missingFor(p.spawn)?.id, p.id).toBeUndefined()
    for (const b of BUILDINGS) for (const d of b.doors) {
      const [nx, nz] = { e: [1, 0], w: [-1, 0], s: [0, 1], n: [0, -1] }[d.side as Side]
      expect(missingAt(d.p[0] + nx * 0.8, d.p[1] + 0.5, d.p[2] + nz * 0.8)?.id, d.id).toBeUndefined()
    }
  })
  test('a floor counts as real only once its interior stands', () => {
    const r = ROOMS.find((x) => x.id === 'library')!, [x, y, z] = r.spawn
    expect(floorReady(x, y + 0.5, z)).toBe(false)
    setPhase('central-library', 'ready')
    expect(floorReady(x, y + 0.5, z)).toBe(true)
  })
})

describe('player & LOD sanity', () => {
  beforeAll(() => RAPIER.init())
  test('a traveller is held until floor loads, then stands', () => {
    let ready = false
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
    const collider = world.createCollider(RAPIER.ColliderDesc.capsule(CAPSULE.halfHeight, CAPSULE.radius), body)
    const m = createMotor(RAPIER, world, body, collider)
    setFloorCheck((_x, _y, z) => z > -5 || ready)
    teleportMotor(m, [0, 4, -10])
    for (let i = 0; i < 60; i++) { stepMotor(m, 0, 0, false, 13, 1 / 60); world.step() }
    expect(m.body.translation().y - CENTRE).toBeCloseTo(4, 2)
    world.createCollider(RAPIER.ColliderDesc.cuboid(5, 0.5, 5).setTranslation(0, 3.5, -10))
    ready = true
    for (let i = 0; i < 60; i++) { stepMotor(m, 0, 0, false, 13, 1 / 60); world.step() }
    expect(m.grounded).toBe(true)
  })
  test('trees have lighter distant meshes & quiet parts stay culled in shadows', () => {
    expect(propBatch('neem', true).triangles).toBeLessThan(propBatch('neem').triangles * 0.6)
    const b = new Batch()
    b.box('paint', [3, 1, 0], [1, 1, 1])
    b.quiet(() => b.box('paint', [0, 1, 0], [1, 1, 1]))
    const root = new Group().add(...b.toMeshes()), mesh = root.children[0] as Mesh
    ;(mesh.onBeforeShadow as () => void)()
    expect(mesh.geometry.drawRange.count).toBe(36)
    skipFine(root, true)
    ;(mesh.onBeforeShadow as () => void)()
    expect(mesh.geometry.drawRange.count).toBe(36)
  })
})
