/** Metres someone jumps to the side, and how long that takes. */
export const LEAP = 1.5
export const LEAP_SECONDS = 0.35
const SLOW = 4

/**
 * Which way someone at (dx, dz) from a rider should jump, as a unit x/z direction, or null if they are in no danger.
 * `scare` widens the danger line, for the horn.
 */
export function dodge(dx: number, dz: number, vx: number, vz: number, scare = 0): [number, number] | null {
  const speed = Math.hypot(vx, vz)
  if (speed < SLOW) return null
  const ux = vx / speed, uz = vz / speed, along = dx * ux + dz * uz
  if (along < -0.3 || along > speed * 0.75 + 1.5) return null
  const side = -dx * uz + dz * ux
  if (Math.abs(side) > 1.3 + scare) return null
  const s = side < 0 ? -1 : 1
  return [-uz * s, ux * s]
}
