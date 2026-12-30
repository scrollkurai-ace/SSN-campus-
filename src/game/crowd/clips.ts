import { DataTexture, FloatType, NearestFilter, RGBAFormat, Matrix4, type Bone } from 'three'
import { AvatarRig } from '../../player/avatarRig'
import type { AvatarPose } from '../../player/pose'
import type { Clip } from '../data/npcs'

/** Bones in the order the cheap avatar builds them. */
export const B = { hips: 0, chest: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, thighL: 7, shinL: 8, thighR: 9, shinR: 10 } as const
export const BONES = 11

interface ClipDef {
  pose: AvatarPose
  frames: number
  /** Seconds for one loop; walking and running are driven by distance instead. */
  seconds: number
  speed?: number
  shape?: (b: Bone[], t: number) => void
}
const wave = (t: number, k = 1, shift = 0) => Math.sin((t * k + shift) * Math.PI * 2)
const breathe = (b: Bone[], t: number) => {
  b[B.chest].rotation.x += wave(t) * 0.014
  b[B.head].rotation.y += wave(t, 1, 0.2) * 0.14
  b[B.armL].rotation.x += wave(t) * 0.02
  b[B.armR].rotation.x -= wave(t) * 0.02
}
/** Both forearms forward over a table. */
const atTable = (b: Bone[], reach = 0.55) => {
  for (const [arm, fore, side] of [[B.armL, B.foreL, -1], [B.armR, B.foreR, 1]] as const) {
    b[arm].rotation.set(reach, 0, side * 0.08)
    b[fore].rotation.x = 1.15
  }
}

export const CLIPS: Record<Clip, ClipDef> = {
  walk: { pose: 'walk', frames: 20, seconds: 0, speed: 1.35 },
  run: { pose: 'run', frames: 18, seconds: 0, speed: 3.1 },
  idle: { pose: 'idle', frames: 12, seconds: 4.2, shape: breathe },
  talk: {
    pose: 'idle', frames: 24, seconds: 4.6, shape: (b, t) => {
      breathe(b, t)
      const open = 0.5 + 0.5 * wave(t, 2)
      b[B.armR].rotation.set(0.3 + 0.28 * open, 0, 0.14 + 0.16 * wave(t, 1))
      b[B.foreR].rotation.x = 1.25 + 0.35 * wave(t, 3)
      b[B.armL].rotation.x = 0.2 + 0.14 * wave(t, 1, 0.4)
      b[B.foreL].rotation.x = 0.95 + 0.25 * wave(t, 2, 0.3)
      b[B.head].rotation.x = 0.05 * wave(t, 3)
    },
  },
  phone: {
    pose: 'idle', frames: 12, seconds: 5, shape: (b, t) => {
      b[B.head].rotation.set(-0.42 + 0.03 * wave(t), 0.05 * wave(t, 1, 0.3), 0)
      b[B.armR].rotation.set(0.62, 0, 0.02)
      b[B.foreR].rotation.x = 1.62 + 0.03 * wave(t, 3)
      b[B.armL].rotation.set(0.1, 0, -0.1)
      b[B.foreL].rotation.x = 0.35
    },
  },
  wave: {
    pose: 'idle', frames: 24, seconds: 3.6, shape: (b, t) => {
      breathe(b, t)
      const up = Math.min(1, Math.max(0, 1.6 * Math.sin(t * Math.PI) - 0.25))
      b[B.armR].rotation.set(0.05 + 0.2 * up, 0, 0.1 + 2.35 * up)
      b[B.foreR].rotation.set(0.2 * (1 - up), 0, up * (0.35 + 0.32 * wave(t, 5)))
    },
  },
  cheer: {
    pose: 'idle', frames: 20, seconds: 2.4, shape: (b, t) => {
      const beat = Math.abs(Math.sin(t * Math.PI * 4))
      b[B.hips].position.y -= 0.03 * beat
      for (const [arm, fore, side] of [[B.armL, B.foreL, -1], [B.armR, B.foreR, 1]] as const) {
        b[arm].rotation.set(0.95 + 0.1 * beat, 0, side * -0.12)
        b[fore].rotation.x = 1.25 + 0.35 * beat
      }
      for (const [thigh, shin] of [[B.thighL, B.shinL], [B.thighR, B.shinR]] as const) {
        b[thigh].rotation.x = 0.14 + 0.12 * beat
        b[shin].rotation.x = -0.28 - 0.24 * beat
      }
    },
  },
  shoot: {
    pose: 'idle', frames: 28, seconds: 3.4, shape: (b, t) => {
      // Dip, then push up through both arms, then settle.
      const dip = Math.max(0, Math.sin(Math.min(1, t / 0.35) * Math.PI)), push = Math.min(1, Math.max(0, (t - 0.3) / 0.12)), rest = Math.min(1, Math.max(0, (t - 0.68) / 0.25))
      const up = push * (1 - rest)
      b[B.hips].position.y += -0.13 * dip + 0.02 * up
      for (const [thigh, shin] of [[B.thighL, B.shinL], [B.thighR, B.shinR]] as const) {
        b[thigh].rotation.x = 0.62 * dip
        b[shin].rotation.x = -1.18 * dip
      }
      for (const [arm, fore, side] of [[B.armL, B.foreL, -1], [B.armR, B.foreR, 1]] as const) {
        b[arm].rotation.set(0.7 + 1.95 * up, 0, side * (0.1 - 0.14 * up))
        b[fore].rotation.x = 1.55 - 1.3 * up
      }
      b[B.head].rotation.x = 0.28 * Math.max(up, dip * 0.4)
    },
  },
  serve: {
    pose: 'idle', frames: 24, seconds: 3.8, shape: (b, t) => {
      b[B.chest].rotation.x = -0.1 - 0.06 * wave(t, 1)
      b[B.chest].rotation.y = 0.28 * wave(t, 1, 0.1)
      b[B.head].rotation.x = -0.14
      b[B.armR].rotation.set(0.75 + 0.22 * wave(t, 1), 0, 0.12)
      b[B.foreR].rotation.x = 0.85 + 0.35 * wave(t, 1, 0.3)
      b[B.armL].rotation.set(0.6, 0, -0.1)
      b[B.foreL].rotation.x = 1.05
    },
  },
  /** Once through, by the jump's own clock: arms up and knees in, then a landing. */
  leap: {
    pose: 'jump', frames: 14, seconds: 0.6, shape: (b, t) => {
      const up = Math.sin(Math.min(1, t * 1.15) * Math.PI)
      for (const [arm, fore, side] of [[B.armL, B.foreL, -1], [B.armR, B.foreR, 1]] as const) {
        b[arm].rotation.set(0.4 + 1.5 * up, 0, side * (0.3 + 0.9 * up))
        b[fore].rotation.x = 0.4 + 0.5 * up
      }
      b[B.chest].rotation.x = 0.18 * up
      b[B.head].rotation.x = 0.1 * up
    },
  },
  /** A fist after the scooter. */
  shake: {
    pose: 'idle', frames: 20, seconds: 1.3, shape: (b, t) => {
      b[B.armR].rotation.set(1.75 + 0.2 * wave(t, 3), 0, 0.2)
      b[B.foreR].rotation.x = 1.15 + 0.3 * wave(t, 3, 0.2)
      b[B.armL].rotation.set(0.25, 0, -0.45)
      b[B.foreL].rotation.x = 1.5
      b[B.head].rotation.set(0.05, 0.08 * wave(t, 2), 0)
      b[B.chest].rotation.x = -0.06
    },
  },
  sit: { pose: 'sit', frames: 10, seconds: 4.4, shape: (b, t) => { b[B.head].rotation.y += wave(t) * 0.3; b[B.head].rotation.x += 0.04 * wave(t, 2) } },
  eat: {
    pose: 'sit', frames: 24, seconds: 3.8, shape: (b, t) => {
      atTable(b)
      const bite = Math.max(0, wave(t, 1)) ** 0.8
      b[B.chest].rotation.x = -0.1
      b[B.armR].rotation.set(0.55 + 0.45 * bite, 0, 0.08 - 0.2 * bite)
      b[B.foreR].rotation.x = 1.15 + 1.08 * bite
      b[B.head].rotation.x = -0.24 + 0.16 * bite
    },
  },
  read: { pose: 'sit', frames: 10, seconds: 6, shape: (b, t) => { atTable(b, 0.5); b[B.chest].rotation.x = -0.14 + 0.01 * wave(t); b[B.head].rotation.set(-0.4, 0.14 * wave(t), 0) } },
  type: {
    pose: 'sit', frames: 16, seconds: 1.8, shape: (b, t) => {
      atTable(b, 0.5)
      b[B.foreL].rotation.x = 1.12 + 0.05 * wave(t, 4)
      b[B.foreR].rotation.x = 1.12 + 0.05 * wave(t, 3, 0.5)
      b[B.head].rotation.x = -0.2
    },
  },
  ground: { pose: 'sitGround', frames: 10, seconds: 4.8, shape: (b, t) => { b[B.head].rotation.y = wave(t) * 0.35; b[B.chest].rotation.x += 0.02 * wave(t, 1, 0.3) } },
}

export const CLIP_START = {} as Record<Clip, number>
export const TOTAL_FRAMES = (Object.keys(CLIPS) as Clip[]).reduce((sum, name) => {
  CLIP_START[name] = sum
  return sum + CLIPS[name].frames
}, 0)

/** Every frame of every clip as bone matrices: three texels a bone, one row a frame. */
export function bakeClips(): DataTexture {
  const width = BONES * 3, data = new Float32Array(width * TOTAL_FRAMES * 4), m = new Matrix4()
  const rig = new AvatarRig('low')
  const { bones, boneInverses } = rig.mesh.skeleton
  for (const name of Object.keys(CLIPS) as Clip[]) {
    const { pose, frames, speed = 0, shape } = CLIPS[name]
    // Let the pose change finish blending before sampling.
    rig.update(1, pose, speed, true)
    for (let f = 0; f < frames; f++) {
      const t = f / frames
      rig.phase = t * Math.PI * 2
      rig.update(0, pose, speed, true)
      shape?.(bones, t)
      rig.mesh.updateMatrixWorld(true)
      for (let i = 0; i < BONES; i++) {
        const e = m.multiplyMatrices(bones[i].matrixWorld, boneInverses[i]).elements
        const at = ((CLIP_START[name] + f) * width + i * 3) * 4
        for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) data[at + row * 4 + col] = e[col * 4 + row]
      }
    }
  }
  rig.dispose()
  const texture = new DataTexture(data, width, TOTAL_FRAMES, RGBAFormat, FloatType)
  texture.minFilter = texture.magFilter = NearestFilter
  texture.needsUpdate = true
  return texture
}
