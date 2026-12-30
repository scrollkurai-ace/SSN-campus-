/** Rules for laps and stunts. Pure. */

/** Whether the move from a to b passed within r of c, so nothing is skipped at speed. */
export function hit(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, r: number): boolean {
  const dx = bx - ax, dz = bz - az, d = dx * dx + dz * dz
  const t = d > 0 ? Math.min(1, Math.max(0, ((cx - ax) * dx + (cz - az) * dz) / d)) : 0
  return Math.hypot(ax + dx * t - cx, az + dz * t - cz) <= r
}
/** 0 gold, 1 silver, 2 bronze, -1 for just finishing. */
export const medalFor = (seconds: number, medals: readonly number[]) => medals.findIndex((m) => seconds <= m)
export const lapTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`

export type Trick = 'air' | 'drift' | 'near'
export interface Combo { points: number; times: number; last: Trick | null; quiet: number }
export const freshCombo = (): Combo => ({ points: 0, times: 0, last: null, quiet: 0 })
const BANK_AFTER = 1.5, CRASH = 6
export const pointsForAir = (seconds: number) => (seconds < 0.4 ? 0 : Math.round(seconds * 400))

/** A different trick from the last one raises the multiplier, up to five. */
export function trick(c: Combo, kind: Trick, points: number) {
  if (points <= 0) return
  c.points += points
  if (c.last !== kind) c.times = Math.min(5, c.times + 1)
  c.last = kind
  c.quiet = 0
}
/** Returns the banked score, -1 when a crash lost it, or 0 while nothing is settled. */
export function stepCombo(c: Combo, dt: number, bump: number): number {
  if (c.points === 0) return 0
  c.quiet += dt
  const crashed = bump > CRASH
  if (!crashed && c.quiet < BANK_AFTER) return 0
  const total = crashed ? -1 : Math.round(c.points) * c.times
  Object.assign(c, freshCombo())
  return total
}
/** Rupees for a banked score. */
export const tipFor = (score: number) => Math.min(40, Math.floor(score / 20))
