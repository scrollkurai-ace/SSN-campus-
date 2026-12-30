import { clamp, damp, wrapAngle } from './logic'

/** Scooter handling, in metres and seconds. Pure, so it can be tested without a world. */
export const DRIVE = {
  top: 13, boost: 18, reverse: 3, accel: 8, boostAccel: 13, brake: 18, coast: 3,
  /** Turning, rad/s. */
  turn: 2.2, driftTurn: 2.9,
  /** How fast a sideways slide dies out, per second. */
  grip: 9, driftGrip: 1.7,
}
/** Boost used and earned per second, as a share of a full bar. */
const NITRO = { drain: 0.4, idle: 0.05, drift: 0.3, air: 0.35 }

export type RideKind = 'scooter' | 'bicycle'
export const kindOf = (id: string): RideKind => (id.startsWith('scooter:') ? 'scooter' : 'bicycle')

export interface DriveInput { gas: number; steer: number; drift: boolean; nitro: boolean }
export interface DriveState {
  heading: number
  vx: number
  vz: number
  /** 0 empty, 1 full. */
  nitro: number
  boosting: boolean
  drifting: boolean
  /** Angle between where it points and where it goes. */
  slip: number
  /** The bar ran dry; the button must be let go before it works again. */
  spent: boolean
  /** Smoothed steering, for the front wheel and the lean. */
  steer: number
}
export const freshDrive = (heading: number): DriveState => ({ heading, vx: 0, vz: 0, nitro: 0.6, boosting: false, drifting: false, slip: 0, spent: false, steer: 0 })

/** One fixed step. Changes `s` in place and allocates nothing. */
export function stepDrive(s: DriveState, i: Readonly<DriveInput>, grounded: boolean, dt: number) {
  if (!i.nitro) s.spent = false
  s.boosting = i.nitro && !s.spent && s.nitro > 0
  s.steer = damp(s.steer, i.steer, 10, dt)
  const total = Math.hypot(s.vx, s.vz)
  if (grounded) {
    const back = -s.vx * Math.sin(s.heading) - s.vz * Math.cos(s.heading) < -0.2
    s.drifting = i.drift && total > 4 && !back
    // A little turn even at a standstill, so nobody stays stuck against a wall.
    const bite = Math.max(Math.min(1, total / 3), Math.abs(i.gas) > 0.1 ? 0.35 : 0)
    s.heading = wrapAngle(s.heading - s.steer * (back ? -1 : 1) * (s.drifting ? DRIVE.driftTurn : DRIVE.turn) * bite * dt)
  } else s.drifting = false

  const fx = -Math.sin(s.heading), fz = -Math.cos(s.heading)
  if (grounded) {
    let along = s.vx * fx + s.vz * fz, side = s.vx * -fz + s.vz * fx
    const before = Math.abs(side)
    side *= Math.exp(-(s.drifting ? DRIVE.driftGrip : DRIVE.grip) * dt)
    // Grip turns the slide into forward speed instead of throwing it away.
    if (along > 0) along = Math.sqrt(along * along + (before * before - side * side) * 0.85)
    const top = s.boosting ? DRIVE.boost : DRIVE.top
    if (s.boosting || i.gas > 0.05) {
      const goal = s.boosting ? top : top * i.gas
      if (along < goal) along = Math.min(goal, along + (along < 0 ? DRIVE.brake : s.boosting ? DRIVE.boostAccel : DRIVE.accel) * dt)
      else along = Math.max(goal, along - DRIVE.coast * 1.5 * dt)
    } else if (i.gas < -0.05) along = along > 0 ? Math.max(0, along - DRIVE.brake * dt) : Math.max(-DRIVE.reverse, along + DRIVE.accel * i.gas * dt)
    else along -= Math.sign(along) * Math.min(Math.abs(along), DRIVE.coast * dt)
    s.vx = fx * along - fz * side
    s.vz = fz * along + fx * side
  }
  const now = Math.hypot(s.vx, s.vz), ahead = s.vx * fx + s.vz * fz
  s.slip = now > 2 && ahead > 0 ? Math.atan2(s.vx * -fz + s.vz * fx, ahead) : 0
  s.nitro = clamp(s.nitro + (s.boosting ? -NITRO.drain : (i.nitro ? 0 : NITRO.idle) + (s.drifting ? NITRO.drift : 0) + (grounded ? 0 : NITRO.air)) * dt, 0, 1)
  if (s.boosting && s.nitro === 0) s.spent = true
}

/** The scooter being ridden, read every frame by the game, the HUD and the sound. Never React state. */
export const ride = {
  ...freshDrive(0),
  active: false,
  speed: 0,
  /** Seconds in the air so far, 0 on the ground. */
  air: 0,
  /** Counts landings and knocks, so a reader can tell a new one from the last. */
  landings: 0,
  lastAir: 0,
  knocks: 0,
  lastKnock: 0,
  /** Counts the times a doorway turned the scooter away. */
  refused: 0,
  horn: 0,
}
