import type { RapierContext } from '@react-three/rapier'
import { Vector3 } from 'three'
import { isWall, type WallBox } from '../env/roomField'
import type { Zone } from './zones'

type World = RapierContext['world']
type Rapier = RapierContext['rapier']

const EYE = 1.5
/** The camera moves at most this far from the player to stand in the middle of the room. */
const STEP = 6
const REACH = 70
/** Reach past the wall faces, so that the faces themselves are well inside the box. */
const SKIN = 0.3
/** How far the light of a room runs on past an opening before it has faded. */
const RUN_ON = 2
/** Openings up to this wide may lead to another room; wider ones join two parts of the same one. */
const DOORWAY = 2.6
/** An opening must stay wide for this many metres beyond, or it is only a recess or a side door of a corridor. */
const OPENS = 3
/** Only what is this near counts when asking whether someone's surroundings have been captured. */
export const AROUND = 10

/** Distance to the nearest fixed collider from a point along a unit direction, or `far`. */
export type Look = (x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) => number

export const WAYS = 96
const COS = Array.from({ length: WAYS }, (_, i) => Math.cos((i / WAYS) * Math.PI * 2))
const TILT_COS = Math.cos(0.6), TILT_SIN = Math.sin(0.6)
const SIN = Array.from({ length: WAYS }, (_, i) => Math.sin((i / WAYS) * Math.PI * 2))

/** The floor area seen from one point: how far one can look each way before a wall or a doorway to another room. */
export interface Fan { x: number; z: number; far: Float32Array }

/** The room around the player as the walls make it, which is often smaller than its zone. */
export interface Measured {
  eye: Vector3; lo: Vector3; hi: Vector3
  /** How far past each side of the box its light may run on. */
  overLo: Vector3; overHi: Vector3
  /** What the eye sees. */
  fan: Fan
}

/** Cupboards, shelves and counters stand in a room and do not end it. Doors, panes and walls do. */
export function isFurniture({ x, y, z }: { x: number; y: number; z: number }): boolean {
  return Math.min(x, z) * 2 > 0.45 && Math.max(x, z) * 2 < 6 && y * 2 > 0.6 && y * 2 < 2.5
}

/** `past`: see over furniture. */
export function lookIn(world: World, rapier: Rapier, past = false): Look {
  const { EXCLUDE_SENSORS, ONLY_FIXED } = rapier.QueryFilterFlags
  const known = new WeakMap<object, boolean>()
  const stops = past ? (c: ReturnType<World['getCollider']>) => {
    let stop = known.get(c)
    if (stop === undefined) known.set(c, stop = c.shapeType() !== rapier.ShapeType.Cuboid || !isFurniture(c.halfExtents()))
    return stop
  } : undefined
  const from = { x: 0, y: 0, z: 0 }, way = { x: 0, y: 0, z: 0 }, ray = new rapier.Ray(from, way)
  return (x, y, z, dx, dy, dz, far) => {
    ray.origin.x = x; ray.origin.y = y; ray.origin.z = z
    ray.dir.x = dx; ray.dir.y = dy; ray.dir.z = dz
    const hit = world.castRay(ray, far, true, EXCLUDE_SENSORS | ONLY_FIXED, undefined, undefined, undefined, stops)
    return hit ? hit.timeOfImpact : far
  }
}

/**
 * Looks round at one height and stops at doorways. Two rays that land where walls end on either side of a gap, with
 * everything between them going further, mark an opening. It leads to another room if the space is wider before it or behind it; a corridor simply goes on.
 */
export function seeRoom(look: Look, x: number, y: number, z: number, reach = REACH): Fan {
  const all = new Float32Array(WAYS)
  for (let i = 0; i < WAYS; i++) all[i] = look(x, y, z, COS[i], 0, SIN[i], reach)
  const far = all.slice()
  /** Whether a point has more room than `least` to its sides. Asked at three angles, as a slanting line looks long even in a corridor. */
  const roomy = (px: number, pz: number, tx: number, tz: number, least: number) => {
    for (let a = -1; a <= 1; a++) {
      const dx = tx * (a ? TILT_COS : 1) - tz * a * TILT_SIN, dz = tz * (a ? TILT_COS : 1) + tx * a * TILT_SIN
      if (look(px, y, pz, dx, 0, dz, least + 1) + look(px, y, pz, -dx, 0, -dz, least + 1) <= least) return false
    }
    return true
  }
  /** Whether the wall that ray k lands on goes on to where the next ray would meet it, `turn` being 1 or -1. */
  const goesOn = (k: number, turn: number) => {
    const p = (k - turn + WAYS) % WAYS, q = (k + turn + WAYS) % WAYS
    const kx = COS[k] * all[k], kz = SIN[k] * all[k], ux = kx - COS[p] * all[p], uz = kz - SIN[p] * all[p]
    const meets = (kx * uz - kz * ux) / (COS[q] * uz - SIN[q] * ux)
    return meets > 0 && Math.abs(all[q] - meets) < 0.1 + 0.03 * meets
  }
  for (let i = 0; i < WAYS; i++) {
    const ax = COS[i] * all[i], az = SIN[i] * all[i], iOn = goesOn(i, 1)
    // Pairs that share a ray are much alike: once two of them turn out to be no doorway, the rest are not worth the looking.
    for (let n = 2, tries = 0; n < WAYS / 2 - 1 && tries < 2; n++) {
      const j = (i + n) % WAYS
      let bx = COS[j] * all[j], bz = SIN[j] * all[j], wide = Math.hypot(bx - ax, bz - az)
      // From afar the rays land some way off the jambs.
      const most = DOORWAY + Math.min(0.6, 0.05 * Math.max(all[i], all[j]))
      if (wide < 0.5 || wide > most) continue
      let tx = (bx - ax) / wide, tz = (bz - az) / wide
      // Away from the eye.
      const side = Math.sign(tz * ax - tx * az) || 1
      let nx = tz * side, nz = -tx * side, plane = nx * ax + nz * az
      if (plane < 0.3) continue
      const until = (k: number, past: number) => (plane + past) / Math.max(1e-3, COS[k] * nx + SIN[k] * nz)
      // Close to a doorway the first rays past a jamb may land right behind it.
      const edge = plane < 1.5 ? 4 : 0
      let open = true
      for (let m = 1; m < n && open; m++) { const k = (i + m) % WAYS; open = all[k] > until(k, 0) + (m <= edge || n - m <= edge ? 0.03 : 0.5) }
      if (!open) continue
      const jOn = goesOn(j, -1)
      if (iOn && jOn) continue
      let mx = x + (ax + bx) / 2, mz = z + (az + bz) / 2
      if (iOn || jOn) {
        // One wall ends and the other goes on past it: the opening lies square to the one that goes on.
        const k = iOn ? i : j, p = (k + (iOn ? -1 : 1) + WAYS) % WAYS, wx = iOn ? ax : bx, wz = iOn ? az : bz, ex = iOn ? bx : ax, ez = iOn ? bz : az
        const ux = wx - COS[p] * all[p], uz = wz - SIN[p] * all[p], size = Math.hypot(ux, uz) || 1
        nx = ux / size; nz = uz / size; plane = nx * ex + nz * ez
        const along = (ex - wx) * nx + (ez - wz) * nz
        bx = wx + nx * along; bz = wz + nz * along
        wide = Math.hypot(bx - ex, bz - ez)
        if (plane < 0.3 || wide < 0.5 || wide > most) continue
        tx = (bx - ex) / wide; tz = (bz - ez) / wide
        mx = x + (ex + bx) / 2; mz = z + (ez + bz) / 2
      }
      const room = Math.max(wide * 1.5, wide + 0.9)
      // Wide for some way on this side, not just where a side door happens to stand open.
      const back = plane + look(x, y, z, -nx, 0, -nz, OPENS) - 0.1
      let before = true, past = -1
      for (let s = Math.min(0.6, plane * 0.8); s < back && s < OPENS && before; s++) before = roomy(mx - nx * s, mz - nz * s, tx, tz, room)
      if (before) past = 0
      else {
        const end = look(mx, y, mz, nx, 0, nz, reach)
        for (let s = 0.6, run = 0; s < end; s++) {
          run = roomy(mx + nx * s, mz + nz * s, tx, tz, room) ? run + 1 : 0
          if (run === OPENS) { past = Math.max(0, s - OPENS + 0.5); break }
        }
      }
      if (past < 0) { tries++; continue }
      for (let m = 1; m < n; m++) { const k = (i + m) % WAYS; far[k] = Math.min(far[k], until(k, past)) }
    }
  }
  return { x, z, far }
}

/** The share of the floor around one point that can be seen from another. */
export function shared(from: Fan, by: Fan): number {
  let all = 0, seen = 0
  for (let i = 0; i < WAYS; i++) {
    const d = Math.min(AROUND, from.far[i]), area = d * d
    all += area
    for (let k = 0; k < 4; k++) {
      const r = d * Math.sqrt((k + 0.5) / 4)
      const x = from.x + COS[i] * r - by.x, z = from.z + SIN[i] * r - by.z
      const at = (Math.atan2(z, x) / (Math.PI * 2) + 1) * WAYS, a = Math.floor(at) % WAYS
      if (x * x + z * z < (Math.max(by.far[a], by.far[(a + 1) % WAYS]) + 0.2) ** 2) seen += area / 4
    }
  }
  return all > 0 ? seen / all : 0
}

/** The share of the smaller floor that two boxes have in common; 0 on different storeys. */
export function overlap(a: { lo: Vector3; hi: Vector3 }, b: { lo: Vector3; hi: Vector3 }): number {
  const side = (k: 'x' | 'y' | 'z') => Math.max(0, Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k]))
  const floor = (p: { lo: Vector3; hi: Vector3 }) => (p.hi.x - p.lo.x) * (p.hi.z - p.lo.z)
  return side('y') > 1 ? (side('x') * side('z')) / Math.max(1e-6, Math.min(floor(a), floor(b))) : 0
}

/**
 * Finds a good spot for the camera and the extent of what it can see. Null while the physics world is still empty here.
 * `look` sees over furniture; `touch` does not, so that the camera never ends up inside any.
 */
export function measureRoom(look: Look, touch: Look, { min, max }: Zone, feet: { x: number; y: number; z: number }): Measured | null {
  const eye = new Vector3(feet.x, feet.y + 0.6, feet.z)
  if (touch(eye.x, eye.y, eye.z, 0, -1, 0, 3) >= 3) return null
  const height = Math.min(touch(eye.x, eye.y, eye.z, 0, 1, 0, REACH) + 0.6, max[1] - feet.y)
  eye.y = feet.y + Math.min(EYE, height * 0.55)
  // The middle of the floor area in sight, not of the box.
  const here = seeRoom(look, eye.x, eye.y, eye.z)
  let area = 0, mx = 0, mz = 0, px = 0, pz = 0
  for (let i = 0; i <= WAYS; i++) {
    const k = i % WAYS, d = here.far[k]
    const qx = Math.min(max[0], Math.max(min[0], eye.x + COS[k] * d)) - eye.x, qz = Math.min(max[2], Math.max(min[2], eye.z + SIN[k] * d)) - eye.z
    if (i) {
      const wedge = Math.abs(px * qz - pz * qx)
      area += wedge
      mx += wedge * (px + qx) / 3
      mz += wedge * (pz + qz) / 3
    }
    px = qx; pz = qz
  }
  let moved = false
  if (area > 0) {
    mx /= area; mz /= area
    const far = Math.hypot(mx, mz)
    if (far > 0.05) {
      // Stop short of whatever stands in the way, so the player always sees the spot.
      const go = Math.min(far, STEP, touch(eye.x, eye.y, eye.z, mx / far, 0, mz / far, far + 0.4) - 0.4)
      if (go > 0) { eye.x += (mx / far) * go; eye.z += (mz / far) * go; moved = true }
    }
  }
  const fan = moved ? seeRoom(look, eye.x, eye.y, eye.z) : here
  const lo = eye.clone().subScalar(0.4), hi = eye.clone().addScalar(0.4), at = new Vector3()
  const see = (x: number, y: number, z: number, most = REACH) => {
    at.set(x, y, z).multiplyScalar(Math.min(most, look(eye.x, eye.y, eye.z, x, y, z, REACH))).add(eye)
    lo.min(at)
    hi.max(at)
  }
  see(0, 1, 0)
  see(0, -1, 0)
  for (let i = 0; i < WAYS; i++) {
    const d = fan.far[i], x = COS[i], z = SIN[i]
    at.set(eye.x + x * d, eye.y, eye.z + z * d)
    lo.min(at)
    hi.max(at)
    if (i % 4) continue
    // Upwards the room may be wider, but not through a doorway.
    const shut = d < look(eye.x, eye.y, eye.z, x, 0, z, REACH) - 0.05
    see(x * 0.85, 0.527, z * 0.85, shut ? d / 0.85 : REACH)
    if (i % 8) see(x * 0.5, 0.866, z * 0.5, shut ? d / 0.5 : REACH)
  }
  lo.subScalar(SKIN).max(at.set(min[0] - 0.15, min[1] - 0.15, min[2] - 0.15))
  hi.addScalar(SKIN).min(at.set(max[0] + 0.15, max[1] + 0.15, max[2] + 0.15))
  // A point on the very edge of its zone must still leave a box with some size.
  for (const k of ['x', 'y', 'z'] as const) if (hi[k] - lo[k] < 0.8) { lo[k] = eye[k] - 0.4; hi[k] = eye[k] + 0.4 }
  // The light may run on within the zone only, or it would spill outdoors.
  const over = (gap: number) => Math.min(RUN_ON, Math.max(0.2, gap))
  return {
    eye, lo, hi, fan,
    overLo: new Vector3(over(lo.x - min[0]), 0.2, over(lo.z - min[2])), overHi: new Vector3(over(max[0] - hi.x), 0.2, over(max[2] - hi.z)),
  }
}

/** Every wall, floor and ceiling collider that can darken something inside the box. */
export function wallsAround(world: World, rapier: Rapier, lo: Vector3, hi: Vector3, reach: number): WallBox[] {
  const found: WallBox[] = []
  const half = { x: (hi.x - lo.x) / 2 + reach, y: (hi.y - lo.y) / 2 + reach, z: (hi.z - lo.z) / 2 + reach }
  world.collidersWithAabbIntersectingAabb({ x: (lo.x + hi.x) / 2, y: (lo.y + hi.y) / 2, z: (lo.z + hi.z) / 2 }, half, (c) => {
    if (c.shapeType() === rapier.ShapeType.Cuboid && !c.isSensor() && c.parent()?.isFixed()) {
      const box = { p: c.translation(), q: c.rotation(), h: c.halfExtents() }
      if (isWall(box)) found.push(box)
    }
    return true
  })
  return found
}
