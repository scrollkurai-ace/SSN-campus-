import { clamp, twoBoneReach } from './logic'

export type AvatarPose = 'idle' | 'walk' | 'run' | 'sit' | 'sitGround' | 'ride' | 'scoot' | 'jump' | 'dance' | 'eat'

/** Body measurements in metres, feet at y = 0. */
export const BODY = {
  hip: 0.86, hipX: 0.085, thigh: 0.42, shin: 0.38,
  chest: 0.98, shoulder: 1.345, shoulderX: 0.182, upperArm: 0.27, foreArm: 0.26, neck: 1.43,
}
/** Height of a seat surface above the sitter's feet. */
export const SEAT_HEIGHT = 0.42

/** Bicycle measurements shared by its mesh and the riding pose. The rider's feet origin is the frame's origin. */
export const BIKE = {
  wheel: 0.33, rearZ: 0.5, frontZ: -0.56,
  crank: { y: 0.29, z: 0.06, r: 0.165 },
  saddle: { y: 0.82, z: 0.27 },
  grip: { x: 0.23, y: 1.02, z: -0.3 },
}

/** The same for a scooter: feet on the board, hands on the bars. */
export const SCOOT = {
  wheel: { r: 0.23, rearZ: 0.56, frontZ: -0.66 },
  seat: { y: 0.76, z: 0.2 },
  board: { y: 0.26, z: -0.16 },
  grip: { x: 0.25, y: 1, z: -0.28 },
}

/** Joint indices in a pose. Angles are radians; positive swings a limb forward or leans the torso back. */
export const J = {
  hipY: 0, hipZ: 1, chestPitch: 2, chestYaw: 3, headPitch: 4, headYaw: 5,
  armL: 6, armR: 7, elbowL: 8, elbowR: 9, armOut: 10,
  thighL: 11, thighR: 12, kneeL: 13, kneeR: 14,
} as const
export const JOINTS = 15
export type Joints = Float32Array

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const reach = { upper: 0, bend: 0 }

/** 0 at walking pace, 1 at a full run. */
export const runAmount = (speed: number) => clamp((speed - 2.4) / 2.4, 0, 1)

/** Radians of gait (or pedal) cycle covered per second, matched to ground speed so feet do not slide. */
export function cadence(pose: AvatarPose, speed: number) {
  if (pose === 'ride') return (speed / 4.6) * Math.PI * 2
  if (pose !== 'walk' && pose !== 'run') return 0
  return (speed / mix(1.45, 2.75, runAmount(speed))) * Math.PI * 2
}

/** How far the hips drop so that the lower foot touches the floor. */
const legDrop = (thigh: number, knee: number) =>
  BODY.thigh * (Math.cos(thigh) - 1) + BODY.shin * (Math.cos(thigh - knee) - 1)

function gait(o: Joints, phase: number, speed: number, calm: boolean) {
  const run = runAmount(speed)
  const size = clamp(speed / 1.3, 0, 1)
  const swing = mix(0.46, 0.82, run) * size
  const lift = mix(0.85, 1.55, run) * size
  const bent = mix(0.08, 0.3, run) * size
  const s = Math.sin(phase)
  const c = Math.cos(phase)
  o[J.thighL] = s * swing + run * 0.12
  o[J.thighR] = -s * swing + run * 0.12
  o[J.kneeL] = bent + lift * Math.max(0, c)
  o[J.kneeR] = bent + lift * Math.max(0, -c)
  const drop = Math.max(legDrop(o[J.thighL], o[J.kneeL]), legDrop(o[J.thighR], o[J.kneeR]))
  o[J.hipY] = drop + (calm ? 0 : run * 0.05 * c * c)
  o[J.chestPitch] = -mix(0.03, 0.2, run)
  o[J.chestYaw] = calm ? 0 : -s * mix(0.06, 0.14, run) * size
  o[J.headPitch] = mix(0.02, 0.14, run)
  o[J.headYaw] = -o[J.chestYaw]
  o[J.armL] = -s * mix(0.42, 0.85, run) * size
  o[J.armR] = -o[J.armL]
  o[J.elbowL] = mix(0.22, 1.5, run) - s * 0.15 * size
  o[J.elbowR] = mix(0.22, 1.5, run) + s * 0.15 * size
  o[J.armOut] = mix(0.09, 0.14, run)
}

function pedal(angle: number) {
  const { crank, saddle } = BIKE
  const footY = crank.y + Math.cos(angle) * crank.r + 0.06
  const footForward = -crank.z + Math.sin(angle) * crank.r
  return twoBoneReach(reach, footForward + saddle.z, saddle.y + 0.07 - footY, BODY.thigh, BODY.shin, true)
}

function scoot(o: Joints) {
  const { seat, board, grip } = SCOOT, lean = 0.2, hip = seat.y + 0.07
  o[J.hipY] = hip - BODY.hip
  o[J.hipZ] = seat.z
  o[J.chestPitch] = -lean
  o[J.headPitch] = lean * 0.8
  const leg = twoBoneReach(reach, seat.z - board.z, hip - board.y - 0.06, BODY.thigh, BODY.shin, true)
  o[J.thighL] = o[J.thighR] = leg.upper
  o[J.kneeL] = o[J.kneeR] = leg.bend
  const fromChest = BODY.shoulder - BODY.chest
  const arm = twoBoneReach(
    reach, seat.z - Math.sin(lean) * fromChest - grip.z, hip + BODY.chest - BODY.hip + Math.cos(lean) * fromChest - grip.y - 0.03, BODY.upperArm, BODY.foreArm, false,
  )
  o[J.armL] = o[J.armR] = arm.upper + lean
  o[J.elbowL] = o[J.elbowR] = arm.bend
  o[J.armOut] = 0.12
}

/** Writes the joint angles for a pose. `phase` is the gait cycle, `time` drives breathing, `calm` removes sway. */
export function solvePose(o: Joints, pose: AvatarPose, phase: number, speed: number, time: number, calm: boolean) {
  o.fill(0)
  if (pose === 'walk' || pose === 'run') {
    gait(o, phase, speed, calm)
    return o
  }
  if (pose === 'scoot') {
    scoot(o)
    return o
  }
  const breath = calm ? 0 : Math.sin(time * 1.7)
  o[J.armOut] = 0.09
  if (pose === 'idle') {
    o[J.chestPitch] = breath * 0.012
    o[J.headPitch] = -breath * 0.01
    o[J.headYaw] = calm ? 0 : Math.sin(time * 0.37) * 0.16
    o[J.armL] = 0.03 + breath * 0.018
    o[J.armR] = 0.03 - breath * 0.018
    o[J.elbowL] = o[J.elbowR] = 0.16
  } else if (pose === 'jump') {
    o[J.thighL] = 0.75
    o[J.thighR] = -0.12
    o[J.kneeL] = 1.05
    o[J.kneeR] = 0.55
    o[J.chestPitch] = -0.1
    o[J.armL] = -0.35
    o[J.armR] = 0.75
    o[J.elbowL] = o[J.elbowR] = 0.7
    o[J.armOut] = 0.42
  } else if (pose === 'sit') {
    o[J.hipY] = SEAT_HEIGHT + 0.08 - BODY.hip
    o[J.thighL] = o[J.thighR] = 1.45
    o[J.kneeL] = o[J.kneeR] = 1.45
    o[J.chestPitch] = breath * 0.012 + 0.04
    o[J.armL] = o[J.armR] = 0.42
    o[J.elbowL] = o[J.elbowR] = 0.62
  } else if (pose === 'dance') {
    const beat = calm ? 0 : time * (122 / 60) * Math.PI * 2
    const bounce = Math.abs(Math.sin(beat * 0.5))
    const sway = Math.sin(beat * 0.5)
    o[J.hipY] = -bounce * 0.08
    o[J.hipZ] = sway * 0.04
    o[J.thighL] = 0.14 + bounce * 0.16 + Math.max(0, sway) * 0.12
    o[J.thighR] = 0.14 + bounce * 0.16 + Math.max(0, -sway) * 0.12
    o[J.kneeL] = 0.24 + bounce * 0.28
    o[J.kneeR] = 0.24 + bounce * 0.28
    o[J.chestPitch] = -0.06 + Math.sin(beat) * 0.09
    o[J.chestYaw] = sway * 0.26
    o[J.headPitch] = 0.08 + Math.sin(beat) * 0.12
    o[J.headYaw] = -sway * 0.16
    o[J.armL] = calm ? 1.85 : 1.7 + Math.sin(beat) * 0.85
    o[J.armR] = calm ? 1.85 : 1.7 - Math.sin(beat) * 0.85
    o[J.elbowL] = 0.55 + Math.max(0, -Math.sin(beat)) * 0.55
    o[J.elbowR] = 0.55 + Math.max(0, Math.sin(beat)) * 0.55
    o[J.armOut] = 0.36 + bounce * 0.18
  } else if (pose === 'eat') {
    const bite = calm ? 0 : 0.5 + 0.5 * Math.sin(time * 2.8)
    o[J.hipY] = SEAT_HEIGHT + 0.08 - BODY.hip
    o[J.thighL] = o[J.thighR] = 1.45
    o[J.kneeL] = o[J.kneeR] = 1.45
    o[J.chestPitch] = -0.14 + breath * 0.014 + bite * 0.04
    o[J.headPitch] = -0.18 + bite * 0.08
    o[J.armL] = 0.62
    o[J.elbowL] = 1.05
    o[J.armR] = 0.72 + bite * 0.38
    o[J.elbowR] = 1.15 + bite * 0.75
    o[J.armOut] = 0.12
  } else if (pose === 'sitGround') {
    o[J.hipY] = 0.1 - BODY.hip
    o[J.thighL] = o[J.thighR] = 2.2
    o[J.kneeL] = o[J.kneeR] = 1.485
    o[J.chestPitch] = -0.12 + breath * 0.012
    o[J.headPitch] = 0.1
    o[J.armL] = o[J.armR] = 1.05
    o[J.elbowL] = o[J.elbowR] = 0.45
  } else {
    const lean = 0.6
    o[J.hipY] = BIKE.saddle.y + 0.07 - BODY.hip
    o[J.hipZ] = BIKE.saddle.z
    o[J.chestPitch] = -lean
    o[J.headPitch] = lean * 0.8
    const left = pedal(phase)
    o[J.thighL] = left.upper
    o[J.kneeL] = left.bend
    const right = pedal(phase + Math.PI)
    o[J.thighR] = right.upper
    o[J.kneeR] = right.bend
    const fromChest = BODY.shoulder - BODY.chest
    const shoulderY = BIKE.saddle.y + 0.07 + BODY.chest - BODY.hip + Math.cos(lean) * fromChest
    const shoulderZ = BIKE.saddle.z - Math.sin(lean) * fromChest
    const arm = twoBoneReach(
      reach, shoulderZ - BIKE.grip.z, shoulderY - BIKE.grip.y - 0.03, BODY.upperArm, BODY.foreArm, false,
    )
    o[J.armL] = o[J.armR] = arm.upper + lean
    o[J.elbowL] = o[J.elbowR] = arm.bend
    o[J.armOut] = 0.07
  }
  return o
}
