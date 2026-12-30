import RAPIER from '@dimforge/rapier3d-compat'
import * as THREE from 'three'
import { beforeAll, describe, expect, test } from 'vitest'
import type { P2, P3 } from '../src/types'
import { propColliders } from '../src/kit/components'
import { Batch, type BoxCollider } from '../src/kit/batch'
import { facade, facadeLayout, hostelFacade, hostelLayout, placeFacade } from '../src/kit/facade'
import {
  COURTS, beam, ceilingBaffles, column, court, curvedStairs, doorLeaf, ground, hedge, plate, railing, roadStrip, slab, stairPlan, stairs, stairwell,
  subtractRects, wall, type CourtKind, type Rect,
} from '../src/kit/parts'
import { PROP_KINDS, propBatch, propDef, putProp } from '../src/kit/props'
import { brickTones, leafMips } from '../src/kit/textures'

beforeAll(() => RAPIER.init())

const area = (r: Rect) => (r.x1 - r.x0) * (r.y1 - r.y0)
const total = (rs: Rect[]) => rs.reduce((t, r) => t + area(r), 0)

/** Every triangle: finite, non-degenerate where it matters, and wound the way its normals point. */
function audit(b: Batch, name = '') {
  expect(b.triangles, name).toBeGreaterThan(0)
  for (const key of b.materials) {
    const g = b.toGeometry(key)!
    const P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv'), C = g.getAttribute('color')
    for (const a of [P, N, U, C]) if (a) for (const v of a.array) if (!Number.isFinite(v)) throw new Error(`${name}/${key}: non-finite ${a === P ? 'position' : 'attribute'}`)
    expect(N.count).toBe(P.count)
    if (C) expect(C.count, `${name}/${key} colours`).toBe(P.count)
    const [p, q, r, n] = [0, 0, 0, 0].map(() => new THREE.Vector3())
    const I = g.index!
    for (let i = 0; i < I.count; i += 3) {
      const [a, c, d] = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]
      p.fromBufferAttribute(P, a)
      const face = q.fromBufferAttribute(P, c).sub(p).cross(r.fromBufferAttribute(P, d).sub(p))
      if (face.length() < 1e-9) continue
      n.fromBufferAttribute(N, a).add(r.fromBufferAttribute(N, c)).add(p.fromBufferAttribute(N, d))
      expect(n.length(), `${name}/${key} normal`).toBeGreaterThan(0.1)
      // Leaf cards are lit as one crown on purpose; their normals ignore the card.
      if (key !== 'foliage' && face.dot(n) <= 0) throw new Error(`${name}/${key}: triangle ${i / 3} faces inwards`)
    }
  }
  for (const c of b.colliders) {
    for (const v of [...c.p, ...c.h, ...(c.q ?? [])]) expect(Number.isFinite(v)).toBe(true)
    for (const h of c.h) expect(h, `${name} collider extent`).toBeGreaterThan(0)
  }
}

const inside = (cs: readonly BoxCollider[], p: P3) => cs.some((c) => {
  const v = new THREE.Vector3(...p).sub(new THREE.Vector3(...c.p))
  if (c.q) v.applyQuaternion(new THREE.Quaternion(...c.q).invert())
  return Math.abs(v.x) < c.h[0] && Math.abs(v.y) < c.h[1] && Math.abs(v.z) < c.h[2]
})

/** Walks the project's player capsule (1.7 m, r 0.3) along waypoints with Rapier's character controller. */
function walk(cs: readonly BoxCollider[], from: P3, path: P2[], opts: { floor?: boolean } = {}) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const add = (c: BoxCollider) => {
    const d = RAPIER.ColliderDesc.cuboid(...c.h).setTranslation(...c.p)
    if (c.q) d.setRotation({ x: c.q[0], y: c.q[1], z: c.q[2], w: c.q[3] })
    world.createCollider(d)
  }
  cs.forEach(add)
  if (opts.floor !== false) add({ p: [0, -0.5, 0], h: [100, 0.5, 100] })
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(from[0], from[1] + 0.87, from[2]))
  const col = world.createCollider(RAPIER.ColliderDesc.capsule(0.55, 0.3), body)
  const ctl = world.createCharacterController(0.02)
  ctl.enableSnapToGround(0.3)
  ctl.setMaxSlopeClimbAngle((50 * Math.PI) / 180)
  world.step()
  let highest = -Infinity
  for (const [x, z] of path) {
    for (let i = 0; i < 900; i++) {
      const p = body.translation(), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz)
      if (d < 0.08) break
      const s = Math.min(0.05, d)
      ctl.computeColliderMovement(col, { x: (dx / d) * s, y: -0.06, z: (dz / d) * s })
      const m = ctl.computedMovement()
      body.setNextKinematicTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z })
      world.step()
      highest = Math.max(highest, body.translation().y - 0.85)
    }
  }
  const e = body.translation()
  const end = { x: e.x, y: e.y - 0.85, z: e.z, highest }
  world.free()
  return end
}

describe('Batch', () => {
  test('box: outward faces, exact bounds, matching collider under nested rotation', () => {
    const b = new Batch()
    b.at([10, 1, -4], Math.PI / 3, () => b.at([2, 0, 1], [0.3, 0, 0], () => b.box('brick', [1, 2, 3], [2, 4, 1], { collide: true, rot: [0, 0.5, 0.2] })))
    audit(b)
    const c = b.colliders[0], g = b.toGeometry('brick')!, P = g.getAttribute('position')
    // Every drawn corner sits on a corner of the collider.
    const q = new THREE.Quaternion(...c.q!).invert()
    for (let i = 0; i < P.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(P, i).sub(new THREE.Vector3(...c.p)).applyQuaternion(q)
      expect(Math.abs(v.x)).toBeCloseTo(1, 4)
      expect(Math.abs(v.y)).toBeCloseTo(2, 4)
      expect(Math.abs(v.z)).toBeCloseTo(0.5, 4)
    }
  })
  test('texture runs on in metres across neighbouring boxes', () => {
    const b = new Batch()
    b.box('brick', [0.5, 0.5, 0], [1, 1, 1], { omit: 'xXyYz' }).box('brick', [1.5, 0.5, 0], [1, 1, 1], { omit: 'xXyYz' })
    const g = b.toGeometry('brick')!, P = g.getAttribute('position'), U = g.getAttribute('uv')
    for (let i = 0; i < P.count; i++) {
      expect(U.getX(i)).toBeCloseTo(P.getX(i))
      expect(U.getY(i)).toBeCloseTo(P.getY(i))
    }
  })
  test('colours are only stored once a tint is used, and earlier parts stay white', () => {
    const b = new Batch().box('paint', [0, 0, 0], [1, 1, 1])
    expect(b.toGeometry('paint')!.hasAttribute('color')).toBe(false)
    b.box('paint', [2, 0, 0], [1, 1, 1], { color: '#ff0000' })
    const C = b.toGeometry('paint')!.getAttribute('color')
    expect([C.getX(0), C.getY(0), C.getX(24), C.getY(24)]).toEqual([1, 1, 1, 0])
  })
  test('one mesh worth of data per material, panes get distinct numbers', () => {
    const b = new Batch().pane('glass', [0, 1, 0], 1, 1).pane('glass', [2, 1, 0], 1, 1).box('brick', [0, 0, 0], [1, 1, 1])
    expect(b.materials).toEqual(['glass', 'brick'])
    const U = b.toGeometry('glass')!.getAttribute('uv')
    expect([Math.floor(U.getX(0)), Math.floor(U.getX(2)), Math.floor(U.getX(4)), Math.floor(U.getX(6))]).toEqual([0, 0, 1, 1])
  })
  test('jali, tube, beam and imported geometry are sound', () => {
    const b = new Batch().jali([0, 2, 0], 1.7, 3.4).tube('steel', [0, 0, 0], [1, 2, 3], 0.05, { caps: true }).geometry('brick', new THREE.SphereGeometry(1, 8, 6), [4, 0, 0], { scale: [1, 2, 1], rot: [0.2, 1, 0] })
    beam(b, 'steel', [0, 0, 0], [3, 1, -2], 0.1, 0.2, { collide: true })
    audit(b)
  })
})

describe('openings', () => {
  const outer: Rect = { x0: 0, x1: 10, y0: 0, y1: 4 }
  const holes: Rect[] = [{ x0: 1, x1: 2.2, y0: 0, y1: 2.2 }, { x0: 4, x1: 6, y0: 1, y1: 2.5 }, { x0: 4.5, x1: 5.5, y0: 3, y1: 3.6 }]
  test.each([true, false])('subtractRects keeps the exact area and never enters a hole (merged %s)', (merged) => {
    const rs = subtractRects(outer, holes, merged)
    expect(total(rs)).toBeCloseTo(40 - holes.reduce((t, h) => t + area(h), 0), 5)
    for (const r of rs) for (const h of holes) expect(Math.min(r.x1, h.x1) - Math.max(r.x0, h.x0) > 1e-6 && Math.min(r.y1, h.y1) - Math.max(r.y0, h.y0) > 1e-6).toBe(false)
    for (let i = 0; i < rs.length; i++) for (let j = 0; j < i; j++) {
      const [a, c] = [rs[i], rs[j]]
      expect(Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0) > 1e-6 && Math.min(a.y1, c.y1) - Math.max(a.y0, c.y0) > 1e-6).toBe(false)
    }
  })
  test('holes that stick out or cover everything are handled', () => {
    expect(total(subtractRects(outer, [{ x0: -5, x1: 1, y0: -1, y1: 9 }]))).toBeCloseTo(36)
    expect(subtractRects(outer, [{ x0: -1, x1: 11, y0: -1, y1: 9 }])).toEqual([])
  })
  test('plate is closed: its signed volume matches the solid it stands for', () => {
    const b = new Batch()
    plate(b, 'brick', outer, holes.slice(1), 0.3)
    audit(b)
    const g = b.toGeometry('brick')!, P = g.getAttribute('position'), I = g.index!
    const v = [0, 1, 2].map(() => new THREE.Vector3())
    let vol = 0
    for (let i = 0; i < I.count; i += 3) {
      v.forEach((x, k) => x.fromBufferAttribute(P, I.getX(i + k)))
      vol += v[0].dot(v[1].cross(v[2])) / 6
    }
    expect(vol).toBeCloseTo((40 - 3 - 0.6) * 0.3, 4)
  })
  test.each([[[0, 0], [8, 0]], [[3, -2], [3, 6]], [[5, 5], [-1, -3]]] as [P2, P2][])('wall %j -> %j: doorway clear, window and pier solid, outer face on the right', (from, to) => {
    const b = new Batch()
    const info = wall(b, { from, to, height: 3.5, material: 'brick', inner: 'plaster', openings: [{ at: 2, width: 1.2, height: 2.2 }, { at: 5, width: 1.5, height: 1.2, sill: 1 }] })
    audit(b)
    const u = [(to[0] - from[0]) / info.length, (to[1] - from[1]) / info.length]
    const at = (s: number, y: number, side = 0): P3 => [from[0] + u[0] * s - u[1] * side, y, from[1] + u[1] * s + u[0] * side]
    expect(info.openings[0].p[0]).toBeCloseTo(at(2, 0)[0])
    expect(info.openings[0].p[2]).toBeCloseTo(at(2, 0)[2])
    for (const y of [0.05, 1, 2.15]) for (const s of [1.45, 2, 2.55]) expect(inside(b.colliders, at(s, y))).toBe(false)
    expect(inside(b.colliders, at(2, 2.4))).toBe(true)
    expect(inside(b.colliders, at(5, 1.5))).toBe(true)
    expect(inside(b.colliders, at(3.5, 1))).toBe(true)
    // Brick must include a face pointing to the walker's right.
    const N = b.toGeometry('brick')!.getAttribute('normal')
    let best = -1
    for (let i = 0; i < N.count; i++) best = Math.max(best, N.getX(i) * -u[1] + N.getZ(i) * u[0])
    expect(best).toBeCloseTo(1)
  })
  test('the player walks through a 1.2 m doorway but not through the wall', () => {
    const b = new Batch()
    wall(b, { from: [-4, 0], to: [4, 0], height: 3, openings: [{ at: 4, width: 1.2, height: 2.2 }] })
    expect(walk(b.colliders, [0, 0, 2], [[0, -2]]).z).toBeLessThan(-1.8)
    expect(walk(b.colliders, [2, 0, 2], [[2, -2]]).z).toBeGreaterThan(0.3)
  })
  test('slab holes: open inside, solid around, for rectangles and ovals', () => {
    const b = new Batch()
    slab(b, { x: [0, 20], z: [0, 12], y: 4, holes: [{ x: 4, z: 6, w: 3, d: 5 }, { x: 13, z: 6, rx: 4, rz: 3 }] })
    audit(b)
    const y = 3.9
    expect(inside(b.colliders, [4, y, 6])).toBe(false)
    expect(inside(b.colliders, [2.4, y, 6])).toBe(true)
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2
      expect(inside(b.colliders, [13 + Math.cos(a) * 3.9, y, 6 + Math.sin(a) * 2.92])).toBe(false)
      expect(inside(b.colliders, [13 + Math.cos(a) * 5.1, y, 6 + Math.sin(a) * 4])).toBe(true)
    }
    // The walking surface is at y exactly and nothing is drawn above it.
    const P = b.toGeometry('granite')!.getAttribute('position')
    for (let i = 0; i < P.count; i++) expect(P.getY(i)).toBeCloseTo(4)
  })
})

describe('stairs', () => {
  test.each([0.3, 1.7, 3.4, 3.6, 4.2])('a %s m climb never has a riser over 0.18 m', (rise) => {
    for (const max of [undefined, 0.15, 0.5]) {
      const s = stairPlan(rise, 0.3, max)
      expect(s.riser).toBeLessThanOrEqual(0.18 + 1e-9)
      expect(s.riser * s.steps).toBeCloseTo(rise)
    }
  })
  test('ramp surface stays within half a riser of the drawn treads', () => {
    const b = new Batch(), info = stairs(b, { p: [0, 0, 0], width: 1.6, rise: 3.4, rails: 'none' })
    audit(b)
    for (let i = 0; i < info.steps; i++) {
      const y = (i + 1) * info.riser, z = -(i + 0.5) * info.tread
      expect(inside(b.colliders, [0, y - 0.02, z])).toBe(true)
      expect(inside(b.colliders, [0, y + 0.02, z])).toBe(false)
    }
  })
  test.each([0, 0.7, Math.PI / 2, -2])('the capsule climbs a flight at heading %s', (ry) => {
    const b = new Batch(), p: P3 = [3, 0, -2], info = stairs(b, { p, ry, width: 1.6, rise: 3.4, rails: 'both' })
    const f = [-Math.sin(ry), -Math.cos(ry)], go = (d: number): P2 => [p[0] + f[0] * d, p[2] + f[1] * d]
    b.at(info.top, ry, () => b.box('granite', [0, -0.1, -1.5], [3, 0.2, 3], { collide: true }))
    const end = walk(b.colliders, [go(-1)[0], 0, go(-1)[1]], [go(info.run + 1)])
    expect(end.y).toBeCloseTo(3.4, 1)
    expect(Math.hypot(end.x - go(info.run + 1)[0], end.z - go(info.run + 1)[1])).toBeLessThan(0.2)
  })
  test('the capsule climbs two storeys of a stairwell through its slab holes', () => {
    const b = new Batch(), H = 3.4, w = stairwell(b, { p: [0, 0, 0], floorHeight: H, floors: 2 })
    for (const y of [H, 2 * H]) slab(b, { x: [-4, 4], z: [-8, 3], y, holes: [{ x: w.centre[0], z: w.centre[2], w: w.width, d: w.depth }] })
    audit(b)
    const x = 0.76, far = -w.depth + 0.75
    const floor: P2[] = [[x, far], [-x, far], [-x, 0.7], [x, 0.7]]
    expect(walk(b.colliders, [x, 0, 1], floor.slice(0, 3)).y).toBeCloseTo(H, 1)
    expect(walk(b.colliders, [x, 0, 1], [...floor, ...floor.slice(0, 3)]).y).toBeCloseTo(2 * H, 1)
  })
  test.each([1, -1])('the capsule climbs a curved stair (turning %s)', (dir) => {
    const b = new Batch(), sweep = 2.6 * dir
    curvedStairs(b, { centre: [0, 0, 0], radius: 3, width: 1.5, rise: 3.6, start: 0.2, sweep, rodsTo: 3.6 })
    audit(b)
    const at = (a: number): P2 => [Math.cos(a) * 3, Math.sin(a) * 3]
    const s = at(0.2 - 0.25 * dir)
    const end = walk(b.colliders, [s[0], 0, s[1]], Array.from({ length: 30 }, (_, i) => at(0.2 + (sweep * (i + 1)) / 31)))
    expect(end.y).toBeGreaterThan(3.2)
  })
  test('a railing holds the player on a landing', () => {
    const b = new Batch().box('granite', [0, 2.9, 0], [6, 0.2, 6], { collide: true })
    railing(b, [[-3, 3, 2.9], [3, 3, 2.9]])
    railing(b, [[-3, 3, -2.9], [3, 3, -2.9]], { style: 'glass' })
    railing(b, [[-2.9, 3, -2.9], [-2.9, 3, 2.9]], { style: 'cable' })
    audit(b)
    expect(walk(b.colliders, [0, 3, 0], [[0, 5]]).y).toBeCloseTo(3, 1)
    expect(walk(b.colliders, [0, 3, 0], [[0, -5]]).y).toBeCloseTo(3, 1)
  })
})

describe('facades', () => {
  test('layout fills the length exactly', () => {
    for (const length of [12, 25.8, 36.6, 70]) {
      const L = facadeLayout({ length, floors: 3 })
      expect(L.piers[0].x0).toBe(0)
      expect(L.piers[L.bays].x1).toBeCloseTo(length)
      const bricks = L.piers.reduce((t, p) => t + p.x1 - p.x0, 0)
      expect(bricks + L.bays * L.bayWidth).toBeCloseTo(length)
      expect(L.cells).toHaveLength(L.bays * 3)
      for (const c of L.cells) expect(c.x1 - c.x0).toBeCloseTo(L.bayWidth)
    }
  })
  test('neighbouring cells alternate between upright and flat screens', () => {
    const upright = (k: string) => k === 'jaliLeft' || k === 'jaliRight'
    const { cells } = facadeLayout({ length: 30, floors: 3 })
    for (const a of cells) for (const c of cells) if ((c.bay === a.bay + 1 && c.floor === a.floor) || (c.bay === a.bay && c.floor === a.floor + 1)) expect(upright(a.kind)).not.toBe(upright(c.kind))
  })
  test.each(['glazed', 'brick', 'stone', 'open'] as const)('%s base: the player gets in through each door, wherever it falls', (kind) => {
    const b = new Batch()
    const f = placeFacade(b, { from: [-12, 1], to: [12, 1] }, (length) =>
      facade(b, { length, floors: 3, base: { kind }, doors: [{ x: 5.1 }, { x: 14, width: 1.2 }], roofFrame: { from: 1, to: 3, jali: true }, stoneBands: [1], cell: (bay, fl) => (bay === 0 ? (['brick', 'open', 'jali'] as const)[fl] : undefined) }))
    audit(b, kind)
    expect(f.worldDoors.map((d) => d.p[0])).toEqual([expect.closeTo(-6.9), expect.closeTo(2)])
    for (const d of f.worldDoors) expect(walk(b.colliders, [d.p[0], 0, 4], [[d.p[0], -3]]).z).toBeLessThan(-2.8)
    if (kind !== 'open') expect(walk(b.colliders, [8, 0, 4], [[8, -3]]).z).toBeGreaterThan(1.2)
    // Nothing is drawn inside a doorway.
    for (const key of b.materials) {
      const P = b.toGeometry(key)!.getAttribute('position')
      for (let i = 0; i < P.count; i++) for (const d of f.worldDoors) expect(Math.abs(P.getX(i) - d.p[0]) < d.width / 2 - 0.06 && P.getY(i) < d.height - 0.06, `${key} in doorway`).toBe(false)
    }
  })
  test('faces: glass and brick look outwards when the facade is turned', () => {
    const b = new Batch()
    // Walking north (towards -z) the outside is east.
    placeFacade(b, { from: [0, 0], to: [0, -20] }, (length) => facade(b, { length, floors: 2 }))
    const N = b.toGeometry('glass')!.getAttribute('normal')
    for (let i = 0; i < N.count; i++) expect(N.getX(i)).toBeCloseTo(1)
  })
  test('hostel: columns fill the front, windows avoid the door, the player gets in', () => {
    for (const length of [28, 60, 89]) {
      const doors = [{ x: length / 2 }]
      const L = hostelLayout({ length, doors })
      expect(L.columns.at(-1)!.x1).toBeCloseTo(length)
      expect(L.jali.length).toBeGreaterThan(3)
      expect(L.balconies).toHaveLength(2)
      const b = new Batch()
      placeFacade(b, { from: [-length / 2, 0], to: [length / 2, 0] }, (l) => hostelFacade(b, { length: l, doors }))
      audit(b, `hostel ${length}`)
      expect(walk(b.colliders, [0, 0, 5], [[0, -4]]).z).toBeLessThan(-3.8)
      expect(b.triangles).toBeLessThan(30000)
      expect(b.materials.length).toBeLessThanOrEqual(8)
    }
  })
  test('impossible facades say why', () => {
    expect(() => facadeLayout({ length: 20, floors: 2, doors: [{ x: 0.5 }] })).toThrow(/runs off/)
    expect(() => facadeLayout({ length: 5, floors: 2, bays: 9 })).toThrow(/do not fit/)
    expect(() => hostelLayout({ length: 50, pattern: 'swq' })).toThrow(/unknown column/)
  })
})

describe('ground and small parts', () => {
  test('ground faces up for either winding, with the right area, holes cut', () => {
    const sq: P2[] = [[0, 0], [10, 0], [10, 6], [0, 6]], hole: P2[] = [[2, 2], [4, 2], [4, 4], [2, 4]]
    for (const outline of [sq, [...sq].reverse()]) for (const h of [hole, [...hole].reverse()]) {
      const b = new Batch()
      ground(b, 'grass', outline, { y: 1, holes: [h] })
      audit(b)
      const g = b.toGeometry('grass')!, P = g.getAttribute('position'), I = g.index!
      let sum = 0
      for (let i = 0; i < I.count; i += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, I.getX(i + k)))
        sum += q.sub(p).cross(r.sub(p)).y / 2
      }
      expect(sum).toBeCloseTo(56)
    }
  })
  test('road strip faces up round a bend and v counts metres along it', () => {
    const b = new Batch()
    roadStrip(b, 'road', [[0, 0], [10, 0], [10, -10], [4, -16]], 5, { kerb: true })
    audit(b)
    const g = b.toGeometry('road')!, N = g.getAttribute('normal'), U = g.getAttribute('uv')
    for (let i = 0; i < N.count; i++) expect(N.getY(i)).toBeCloseTo(1)
    expect(Math.max(...Array.from({ length: U.count }, (_, i) => U.getY(i)))).toBeCloseTo(20 + Math.hypot(6, 6), 3)
  })
  test.each(Object.keys(COURTS) as CourtKind[])('%s court: lines stay on the surface and face up', (kind) => {
    const b = new Batch(), size = court(b, kind, [0, 0, 0])
    audit(b, kind)
    const g = b.toGeometry('line')!, P = g.getAttribute('position'), N = g.getAttribute('normal')
    for (let i = 0; i < P.count; i++) {
      expect(N.getY(i)).toBeCloseTo(1)
      expect(Math.abs(P.getX(i))).toBeLessThanOrEqual(COURTS[kind].l / 2 + 0.06)
      expect(Math.abs(P.getZ(i))).toBeLessThanOrEqual(COURTS[kind].w / 2 + 0.06)
    }
    expect(size.length).toBeGreaterThan(COURTS[kind].l)
  })
  test('columns, baffles, hedges and door leaves are sound', () => {
    const b = new Batch()
    column(b, [0, 0, 0], 3)
    column(b, [3, 0, 0], 3, 0.5, { shape: 'round' })
    ceilingBaffles(b, [0, 4, 0], 8, 6)
    hedge(b, [[0, 5], [6, 5], [8, 8]], { flowers: '#ffcc00' })
    doorLeaf(b, [0, 0, 9], 1, 2.1, { glazed: true })
    audit(b)
    expect(b.colliders).toHaveLength(5)
  })
})

describe('props', () => {
  test.each(PROP_KINDS)('%s: sound, on the ground or hanging, and affordable', (kind) => {
    const b = propBatch(kind)
    audit(b, kind)
    expect(b.triangles).toBeLessThan(700)
    expect(b.materials.length).toBeLessThanOrEqual(3)
    const box = new THREE.Box3()
    for (const k of b.materials) box.union(new THREE.Box3().setFromBufferAttribute(b.toGeometry(k)!.getAttribute('position') as THREE.BufferAttribute))
    const hanging = ['ceilingFan', 'tubeLight', 'panelLight', 'pendantDisc'].includes(kind)
    if (hanging) expect(box.max.y).toBeLessThan(0.05)
    else if (!['foliage'].includes(propDef(kind).tint ?? '')) expect(Math.abs(box.min.y)).toBeLessThan(0.05)
    if (propDef(kind).tint) expect(b.materials).toContain(propDef(kind).tint)
    // Colliders never reach past what is drawn.
    for (const c of b.colliders) for (const i of [0, 1, 2] as const) {
      expect(c.p[i] + c.h[i]).toBeLessThanOrEqual(box.max.getComponent(i) + 0.06)
      expect(c.p[i] - c.h[i]).toBeGreaterThanOrEqual(box.min.getComponent(i) - 0.06)
    }
    if (propDef(kind).solid) expect(b.colliders.length).toBeGreaterThan(0)
  })
  test('instance colliders match the same prop baked into a batch', () => {
    const [c] = propColliders('hostelBed', [{ p: [3, 1, 2], r: 0.8, s: 1.5 }])
    expect(c.h[2]).toBeCloseTo(0.99 * 1.5)
    const b = new Batch()
    putProp(b, 'hostelBed', [3, 1, 2], 0.8)
    const [d] = propColliders('hostelBed', [{ p: [3, 1, 2], r: 0.8 }])
    d.p.forEach((v, i) => expect(v).toBeCloseTo(b.colliders[0].p[i]))
    d.q!.forEach((v, i) => expect(v).toBeCloseTo(b.colliders[0].q![i]))
  })
  test('putProp places, tints and respects solidity', () => {
    const b = new Batch()
    putProp(b, 'messTable', [5, 0, 2], Math.PI / 2)
    putProp(b, 'messChair', [5, 0, 4], 0, { color: '#f2701d' })
    putProp(b, 'messChair', [6, 0, 4])
    audit(b)
    expect(b.colliders).toHaveLength(1)
    expect(b.colliders[0].p[0]).toBeCloseTo(5)
    expect(inside(b.colliders, [5, 0.4, 2.8])).toBe(true)
    expect(inside(b.colliders, [5.8, 0.4, 2])).toBe(false)
    const C = b.toGeometry('plastic')!.getAttribute('color'), want = new THREE.Color('#f2701d')
    expect(C.getX(0)).toBeCloseTo(want.r)
    expect(C.getX(C.count - 1)).toBeCloseTo(new THREE.Color('#d3202b').r)
  })
})

describe('plants', () => {
  /** Triangles and overall size each species had before its crown was redrawn: never cost more, stay as big. */
  const WAS = {
    neem: [380, 6.3, 7.6], gulmohar: [218, 8.2, 6], gulmoharBloom: [218, 8.2, 6], ashoka: [374, 2.5, 7.55], sapling: [142, 2.6, 3.55], bush: [156, 2.2, 1.4], bushYellow: [416, 2.2, 1.4],
  } as const
  test.each(Object.entries(WAS))('%s keeps its budget and size', (kind, [triangles, width, height]) => {
    const b = propBatch(kind as keyof typeof WAS), g = b.toGeometry('foliage')!
    g.computeBoundingBox()
    const { min, max } = g.boundingBox!
    expect(b.triangles).toBeLessThanOrEqual(triangles)
    for (const span of [max.x - min.x, max.z - min.z]) {
      expect(span).toBeLessThanOrEqual(width + 0.1)
      expect(span).toBeGreaterThan(width * 0.75)
    }
    expect(max.y).toBeLessThanOrEqual(height + 0.05)
    expect(max.y).toBeGreaterThan(height * 0.85)
  })
})

describe('textures', () => {
  test('brick tones vary brick to brick but not course to course', () => {
    const nx = 12, ny = 36, t = brickTones(nx, ny, 11)
    const spread = (v: number[]) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length)
    const rows = Array.from({ length: ny }, (_, y) => t.slice(y * nx, (y + 1) * nx).reduce((a, b) => a + b, 0) / nx)
    const cols = Array.from({ length: nx }, (_, x) => Array.from({ length: ny }, (_, y) => t[y * nx + x]).reduce((a, b) => a + b, 0) / ny)
    expect(spread([...t])).toBeGreaterThan(0.25)
    expect(spread(rows)).toBeLessThan(0.01)
    expect(spread(cols)).toBeLessThan(0.06)
  })
  test('leaf mipmaps keep the share of leaf that a cell has close up', () => {
    const S = 256, base = new Uint8Array(S * S * 4)
    // Thin stripes in one cell, solid in the next, nothing in the other two.
    for (let y = 0; y < S / 2; y++) for (let x = 0; x < S; x++) base[(y * S + x) * 4 + 3] = x >= S / 2 || (x + (y >> 4)) % 7 < 2 ? 255 : 0
    const levels = leafMips(base, S, [88, 112, 50])
    expect(levels.map((l) => l.length)).toEqual([256, 128, 64, 32, 16, 8, 4, 2, 1].map((s) => s * s * 4))
    levels.slice(0, 5).forEach((l, lod) => {
      const s = S >> lod, h = s / 2, kept = [0, 0, 0, 0]
      for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) if ((l[(y * s + x) * 4 + 3] / 255) * (1 + 0.3 * lod) > 0.42) kept[(y < h ? 0 : 2) + (x < h ? 0 : 1)]++
      expect(kept[0] / (h * h), `level ${lod}`).toBeCloseTo(2 / 7, 1)
      expect(kept[1]).toBe(h * h)
      expect(kept[2] + kept[3]).toBe(0)
    })
  })
})
