import type { P2, P3 } from '../../types'
import { TRACK_OVAL_ANCHOR } from '../../data/ssnMapLayout'

/** Numbers shared by the Clock Tower Park ring toss, real OSM basketball court free throws, and tests. */
export const TABLE: P2 = [12, 24]
export const TABLE_TOP = 0.62
export const BOTTLES: readonly P2[] = [[-0.95, 0.62], [0, 0.62], [0.95, 0.62], [-0.5, 0.02], [0.5, 0.02], [-0.95, -0.58], [0, -0.58], [0.95, -0.58]]
export const BOTTLE_TOP = TABLE_TOP + 0.3
export const RINGS = 6
export const SHOTS = 8
const G = 9.81

export const launchSpeed = (d: number, dy: number, angle: number) => {
  const c = Math.cos(angle)
  return Math.sqrt((G * d * d) / (2 * c * c * Math.max(0.05, d * Math.tan(angle) - dy)))
}
export const CHARGE = 1.15
export const chargeAt = (seconds: number) => {
  const t = (seconds / CHARGE) % 2
  return t < 1 ? t : 2 - t
}

export const RING = { from: [TABLE[0], 1.4, TABLE[1] + 3.75] as P3, angle: 0.62, near: 2.4, far: 5.2, yaw: 0.36, grab: 0.15 }
export const ringReach = (power: number) => RING.near + (RING.far - RING.near) * power

/** Real OSM Basketball Court #1 (`[-151.4..-140.8, -50.7..-33.3]`) runs north-south. Shooting north (-z). */
const COURT = TRACK_OVAL_ANCHOR.basketballCourts[0].bbox
const cx = (COURT.x0 + COURT.x1) / 2
export const HOOP: P3 = [cx, 3.05, COURT.z0 + 1.575]
export const BOARD_Z = COURT.z0 + 1.2
/** Eight free-throw arc spots south of the north hoop, shooting north. */
export const SPOTS: readonly P2[] = [[0, 0], [-1.1, 0.1], [1.1, 0.1], [0, 0.6], [-1.9, -0.5], [1.9, -0.5], [-0.7, 0.9], [0.7, 0.9]].map(
  ([dx, dz]) => [cx + dx, HOOP[2] + 4.325 + dz],
)
export const SHOT = { height: 2.05, angle: 0.95, short: 0.72, long: 1.28, yaw: 0.34 }
export const shotReach = (perfect: number, power: number) => perfect * (SHOT.short + (SHOT.long - SHOT.short) * power)

export interface Ball { p: P3; v: P3; rim: boolean; board: boolean; scored: boolean; done: boolean; t: number }
/** One small step of a north-facing free throw: gravity, backboard, rim, net, and floor. */
export function stepBall(b: Ball, dt: number, floor = 0) {
  const { p, v } = b, y0 = p[1], R = 0.12
  b.t += dt
  v[1] -= G * dt
  for (let i = 0; i < 3; i++) p[i] += v[i] * dt
  if (!b.board && p[2] - R < BOARD_Z + 0.02 && Math.abs(p[0] - HOOP[0]) < 0.95 && p[1] > 2.85 && p[1] < 4) {
    p[2] = BOARD_Z + 0.02 + R
    v[2] = Math.abs(v[2]) * 0.42
    v[0] *= 0.7
    b.board = true
  }
  if (p[2] < BOARD_Z - 1.4) { p[2] = BOARD_Z - 1.4; v[2] = Math.abs(v[2]) * 0.35 }
  if (!b.scored && y0 >= HOOP[1] && p[1] < HOOP[1]) {
    const dx = p[0] - HOOP[0], dz = p[2] - HOOP[2], r = Math.hypot(dx, dz)
    if (r < 0.19) {
      b.scored = true
      v[0] *= 0.15; v[2] *= 0.15; v[1] *= 0.45
    } else if (r < 0.37 && !b.rim) {
      b.rim = true
      const k = r < 0.24 ? -0.5 : 0.9
      v[0] = (dx / r) * k + v[0] * 0.2; v[2] = (dz / r) * k + v[2] * 0.2; v[1] = r < 0.24 ? 0.7 : 1.9
      p[1] = HOOP[1] + 0.01
    }
  }
  if (p[1] < floor + R && v[1] < 0) { p[1] = floor + R; v[1] *= -0.68; v[0] *= 0.8; v[2] *= 0.8 }
  if (b.t > 2.6) b.done = true
}
export function catchBottle(x: number, z: number, taken: readonly boolean[]): number {
  let best = -1, least = RING.grab
  BOTTLES.forEach(([bx, bz], i) => {
    const d = Math.hypot(x - TABLE[0] - bx, z - TABLE[1] - bz)
    if (!taken[i] && d < least) { least = d; best = i }
  })
  return best
}
