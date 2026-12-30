/** Pure player maths. Nothing here touches the DOM, three or Rapier, so it can be unit tested. */

export type Action =
  | 'forward' | 'back' | 'left' | 'right' | 'run' | 'turnLeft' | 'turnRight'
  | 'jump' | 'interact' | 'view' | 'sit' | 'bike' | 'horn'

/** Physical key codes, so the layout stays WASD-shaped on non-QWERTY keyboards. */
const KEYS: Record<string, Action> = {
  KeyW: 'forward', ArrowUp: 'forward',
  KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'run', ShiftRight: 'run',
  KeyQ: 'turnLeft', KeyR: 'turnRight',
  Space: 'jump', KeyE: 'interact', KeyV: 'view', KeyC: 'sit', KeyB: 'bike', KeyH: 'horn',
}

export const actionForKey = (code: string): Action | null => KEYS[code] ?? null

export interface Vec2 { x: number; y: number }
export type Held = Record<Action, number>

export const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v)

/** Keys plus stick, x right and y forward, never longer than 1 so diagonals are not faster. */
export function moveAxes(out: Vec2, held: Readonly<Held>, stick: Readonly<Vec2>): Vec2 {
  const x = (held.right > 0 ? 1 : 0) - (held.left > 0 ? 1 : 0) + stick.x
  const y = (held.forward > 0 ? 1 : 0) - (held.back > 0 ? 1 : 0) + stick.y
  const length = Math.hypot(x, y)
  const k = length > 1 ? 1 / length : 1
  out.x = x * k
  out.y = y * k
  return out
}

/** Screen-space finger offset (y down) to a stick value (y forward) with a rescaled dead zone. */
export function joystickVector(out: Vec2, dx: number, dy: number, radius: number, deadZone = 0.14): Vec2 {
  const length = Math.hypot(dx, dy)
  const push = clamp((length / radius - deadZone) / (1 - deadZone), 0, 1)
  out.x = push === 0 ? 0 : (dx / length) * push
  out.y = push === 0 ? 0 : (-dy / length) * push
  return out
}

/** Turns camera-space axes into a world x/z direction. Yaw 0 looks toward -z (north). */
export function cameraRelative(out: { x: number; z: number }, axes: Readonly<Vec2>, yaw: number) {
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  out.x = cos * axes.x - sin * axes.y
  out.z = -sin * axes.x - cos * axes.y
  return out
}

/** Heading in radians about y that faces a world x/z direction. */
export const headingOf = (x: number, z: number) => Math.atan2(-x, -z)

/** Wraps to (-PI, PI]. */
export function wrapAngle(a: number) {
  const t = (a + Math.PI) % (Math.PI * 2)
  return (t <= 0 ? t + Math.PI * 2 : t) - Math.PI
}

/** Frame-rate independent smoothing toward a target. */
export const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt)

export const dampAngle = (from: number, to: number, rate: number, dt: number) =>
  wrapAngle(from + wrapAngle(to - from) * (1 - Math.exp(-rate * dt)))

/** Turns toward a target by at most `step` radians, taking the short way round. */
export const approachAngle = (from: number, to: number, step: number) =>
  wrapAngle(from + clamp(wrapAngle(to - from), -step, step))

export const PITCH = { first: [-1.45, 1.45], third: [-1.25, 0.6] } as const

export const clampPitch = (pitch: number, view: 'first' | 'third') => clamp(pitch, PITCH[view][0], PITCH[view][1])

interface Spot { position: readonly [number, number, number]; radius: number; pull?: number }
/** Half the height of the band around the player's middle in which a thing can be reached. */
const REACH_Y = 1.7
const CHEST = 0.9

/**
 * Nearest thing whose radius covers the player's feet position. Distance is measured on the floor plane, with a
 * height band so nothing on the storey above or below can be used through the slab.
 */
export function nearestInteractable<T extends Spot>(items: readonly T[], x: number, y: number, z: number): T | null {
  let best: T | null = null
  let bestDistance = Infinity
  for (let i = 0; i < items.length; i++) {
    const item = items[i]
    if (Math.abs(item.position[1] - (y + CHEST)) > REACH_Y) continue
    const distance = Math.hypot(item.position[0] - x, item.position[2] - z)
    const ranked = distance - (item.pull ?? 0)
    if (distance <= item.radius && ranked < bestDistance) {
      best = item
      bestDistance = ranked
    }
  }
  return best
}

/** Two-bone reach in the body's side plane. Returns the upper-bone angle (forward positive) and the joint bend. */
export function twoBoneReach(
  out: { upper: number; bend: number }, forward: number, down: number, upper: number, lower: number, kneeForward: boolean,
) {
  const reach = clamp(Math.hypot(forward, down), Math.abs(upper - lower) + 1e-4, upper + lower - 1e-4)
  const aim = Math.atan2(forward, down)
  const inner = Math.acos(clamp((upper * upper + reach * reach - lower * lower) / (2 * upper * reach), -1, 1))
  const joint = Math.acos(clamp((upper * upper + lower * lower - reach * reach) / (2 * upper * lower), -1, 1))
  out.upper = kneeForward ? aim + inner : aim - inner
  out.bend = Math.PI - joint
  return out
}
