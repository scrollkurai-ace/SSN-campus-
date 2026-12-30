import {
  Bone, Color, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh, Sphere, Vector3, type BufferGeometry,
} from 'three'
import type { Avatar as AvatarColors } from '../state/store'
import { MeshBuilder, type Ring } from './meshBuilder'
import { BODY, J, JOINTS, cadence, solvePose, type AvatarPose, type Joints } from './pose'

export type Detail = 'high' | 'low'

const SLOTS = ['skin', 'hair', 'top', 'bottom', 'shoe', 'sole', 'eye', 'lip', 'pack', 'strap'] as const
type Slot = (typeof SLOTS)[number]
const slot = (name: Slot) => SLOTS.indexOf(name)
const FIXED: Partial<Record<Slot, string>> = {
  shoe: '#34363c', sole: '#e9e4d8', eye: '#1b1a1d', lip: '#6b332c', pack: '#3d4658', strap: '#2a3040',
}

const B = {
  hips: 0, chest: 1, head: 2, armL: 3, foreL: 4, armR: 5, foreR: 6, thighL: 7, shinL: 8, thighR: 9, shinR: 10,
}

/** One material for every avatar and bicycle, so they never add shader programs. */
export const vertexColorMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })

function buildBody(detail: Detail, backpack: boolean) {
  const m = new MeshBuilder()
  const high = detail === 'high'
  const segments = high ? 16 : 7
  const limb = high ? 12 : 6
  const skin = slot('skin')
  const top = slot('top')
  const bottom = slot('bottom')

  // Trousers seat, then a shirt that hangs slightly over it.
  m.loft([
    { y: 0.755, rx: 0.085, rz: 0.075, slot: bottom },
    { y: 0.8, rx: 0.146, rz: 0.104, slot: bottom },
    { y: 0.9, rx: 0.152, rz: 0.106, slot: bottom },
    { y: 0.96, rx: 0.13, rz: 0.09, slot: bottom },
  ], { segments, power: 2.4 })
  const torso = (y: number, rx: number, rz: number, mix: number, z = 0): Ring =>
    ({ y, rx, rz, z, slot: top, bone: B.hips, bone2: B.chest, mix })
  m.loft([
    torso(0.872, 0.158, 0.114, 0),
    torso(0.886, 0.164, 0.118, 0),
    torso(0.96, 0.154, 0.11, 0.4),
    torso(1.06, 0.152, 0.108, 1),
    torso(1.2, 0.168, 0.116, 1),
    torso(1.3, 0.186, 0.106, 1),
    torso(1.345, 0.172, 0.094, 1),
    torso(1.38, 0.128, 0.08, 1),
    torso(1.408, 0.08, 0.066, 1),
    torso(1.42, 0.06, 0.056, 1),
  ], { segments, power: 2.35 })
  m.loft([
    { y: 1.38, rx: 0.052, rz: 0.052, slot: skin, bone: B.chest },
    { y: 1.44, rx: 0.049, rz: 0.05, slot: skin, bone: B.chest, bone2: B.head, mix: 0.5 },
    { y: 1.5, rx: 0.05, rz: 0.054, slot: skin, bone: B.head },
  ], { segments: limb })

  for (const side of [-1, 1]) {
    const upper = side < 0 ? B.armL : B.armR
    const fore = side < 0 ? B.foreL : B.foreR
    const x = side * BODY.shoulderX
    const arm = (y: number, r: number, color: number, mix: number): Ring =>
      ({ y, rx: r, rz: r, x, slot: color, bone: upper, bone2: fore, mix })
    m.loft([
      arm(0.812, 0.026, skin, 1),
      arm(0.86, 0.03, skin, 1),
      arm(0.97, 0.037, skin, 1),
      arm(1.035, 0.038, skin, 0.85),
      arm(1.075, 0.04, skin, 0.5),
      arm(1.115, 0.041, skin, 0.15),
      arm(1.17, 0.043, skin, 0),
    ], { segments: limb })
    m.loft([
      arm(1.142, 0.049, top, 0),
      arm(1.15, 0.053, top, 0),
      arm(1.24, 0.054, top, 0),
      arm(1.31, 0.054, top, 0),
      arm(1.348, 0.045, top, 0),
      arm(1.37, 0.027, top, 0),
      arm(1.376, 0.01, top, 0),
    ], { segments: limb })
    m.ellipsoid([x, 0.785, -0.006], [0.028, 0.055, 0.038], { slot: skin, bone: fore }, { segments: limb, rows: high ? 6 : 3 })
    if (high) m.ellipsoid([x - side * 0.012, 0.8, -0.036], [0.012, 0.03, 0.013], { slot: skin, bone: fore }, { segments: 6, rows: 4 })

    const thigh = side < 0 ? B.thighL : B.thighR
    const shin = side < 0 ? B.shinL : B.shinR
    const lx = side * BODY.hipX
    const leg = (y: number, r: number, mix: number, z = 0): Ring =>
      ({ y, rx: r, rz: r * 1.06, x: lx, z, slot: bottom, bone: thigh, bone2: shin, mix })
    m.loft([
      leg(0.075, 0.05, 1),
      leg(0.09, 0.054, 1),
      leg(0.26, 0.056, 1, 0.006),
      leg(0.38, 0.058, 0.9),
      leg(0.44, 0.06, 0.5),
      leg(0.5, 0.063, 0.1),
      leg(0.64, 0.073, 0),
      leg(0.8, 0.081, 0),
      leg(0.88, 0.07, 0),
      leg(0.915, 0.035, 0),
    ], { segments: limb })
    const shoe = (y: number, rx: number, rz: number, z: number, color: Slot): Ring =>
      ({ y, rx, rz, x: lx, z, slot: slot(color), bone: shin })
    m.loft([
      shoe(0, 0.043, 0.128, -0.042, 'sole'),
      shoe(0.008, 0.049, 0.135, -0.042, 'sole'),
      shoe(0.026, 0.049, 0.135, -0.042, 'sole'),
    ], { segments: limb, power: 2.5 })
    m.loft([
      shoe(0.024, 0.047, 0.131, -0.042, 'shoe'),
      shoe(0.055, 0.046, 0.122, -0.036, 'shoe'),
      shoe(0.082, 0.043, 0.085, -0.008, 'shoe'),
      shoe(0.11, 0.041, 0.052, 0.006, 'shoe'),
    ], { segments: limb, power: 2.3 })
  }

  const head = { bone: B.head }
  const rows = high ? 12 : 6
  m.ellipsoid([0, 1.562, -0.004], [0.104, 0.132, 0.114], { ...head, slot: skin }, { segments, rows, power: 2.15 })
  // Hair is a cap tipped back, plus a fuller part over the nape and a soft fringe.
  const tip = (angle: number, y: number, z: number) =>
    new Matrix4().makeTranslation(0, y, z).multiply(new Matrix4().makeRotationX(angle))
  const cover = high ? 1 : 1.06
  m.ellipsoid([0, 0, 0], [0.114 * cover, 0.136 * cover, 0.124 * cover], { ...head, slot: slot('hair') }, {
    segments, rows: high ? 8 : 4, from: 0.02, matrix: tip(0.5, 1.576, 0.004),
  })
  m.ellipsoid([0, 1.56, 0.034], [0.107, 0.106, 0.092], { ...head, slot: slot('hair') }, { segments, rows: high ? 10 : 4 })
  if (high) {
    m.ellipsoid([0, 0, 0], [0.082, 0.02, 0.046], { ...head, slot: slot('hair') }, {
      segments: 14, rows: 6, matrix: tip(-0.75, 1.655, -0.078),
    })
    m.ellipsoid([0, 1.545, -0.116], [0.014, 0.022, 0.016], { ...head, slot: skin }, { segments: 8, rows: 6 })
  }
  // One smooth smile: a tube laid across the face, thin at both ends. Its length runs along the loft's own y.
  const bends = high ? 6 : 2
  m.loft(Array.from({ length: bends * 2 + 1 }, (_, k): Ring => {
    const t = k / bends - 1, full = Math.sqrt(1.04 - t * t)
    return { ...head, slot: slot('lip'), y: t * 0.029, x: -t * t * 0.0095, z: t * t * 0.0052, rx: 0.0042 * full, rz: 0.0075 * full }
  }), { segments: high ? 8 : 4, matrix: new Matrix4().makeTranslation(0, 1.497, -0.1).multiply(new Matrix4().makeRotationZ(-Math.PI / 2)) })
  for (const side of [-1, 1]) {
    m.ellipsoid([side * 0.04, 1.574, -0.105], [0.0125, 0.018, 0.01], { ...head, slot: slot('eye') }, { segments: high ? 10 : 6, rows: high ? 6 : 4 })
    if (!high) continue
    m.ellipsoid([side * 0.041, 1.612, -0.102], [0.02, 0.0045, 0.009], { ...head, slot: slot('hair') }, { segments: 8, rows: 4 })
    m.ellipsoid([side * 0.104, 1.555, 0.004], [0.014, 0.03, 0.02], { ...head, slot: skin }, { segments: 8, rows: 6 })
  }

  if (backpack) {
    const pack = (y: number, rx: number, rz: number): Ring => ({ y, rx, rz, z: 0.168, slot: slot('pack'), bone: B.chest })
    m.loft([
      pack(0.99, 0.1, 0.05), pack(1.005, 0.122, 0.066), pack(1.2, 0.124, 0.07), pack(1.33, 0.112, 0.062), pack(1.365, 0.07, 0.036),
    ], { segments, power: 4 })
    const pocket = (y: number, rx: number, rz: number): Ring => ({ y, rx, rz, z: 0.232, slot: slot('strap'), bone: B.chest })
    if (high) {
      m.loft([pocket(1.03, 0.08, 0.018), pocket(1.04, 0.09, 0.026), pocket(1.15, 0.09, 0.026), pocket(1.16, 0.08, 0.018)], { segments, power: 5 })
    }
    for (const side of [-1, 1]) {
      const strap = (y: number, z: number, rz: number): Ring =>
        ({ y, rx: 0.017, rz, x: side * 0.095, z, slot: slot('strap'), bone: B.chest })
      m.loft([strap(1.05, -0.104, 0.008), strap(1.2, -0.114, 0.008), strap(1.31, -0.1, 0.014), strap(1.385, -0.02, 0.085), strap(1.392, -0.005, 0.07)], { segments: 6, power: 3 })
    }
  }
  return m.build(true)
}

const templates = new Map<string, ReturnType<typeof buildBody>>()
function template(detail: Detail, backpack: boolean) {
  const key = `${detail}${backpack}`
  let found = templates.get(key)
  if (!found) templates.set(key, (found = buildBody(detail, backpack)))
  return found
}

const tint = new Color()
/** Fills a geometry's vertex colours from one colour per slot. */
export function paint(geometry: BufferGeometry, slots: Uint8Array, palette: readonly string[]) {
  const color = geometry.attributes.color
  const linear = palette.map((hex) => tint.set(hex).toArray())
  for (let i = 0; i < slots.length; i++) {
    const [r, g, b] = linear[slots[i]]
    color.setXYZ(i, r, g, b)
  }
  color.needsUpdate = true
}

const smooth = (t: number) => t * t * (3 - 2 * t)
const BLEND_SECONDS = 0.24

/** A whole person in one draw call: a skinned mesh with eleven bones and vertex colours. Faces -z, feet at y = 0. */
export class AvatarRig {
  readonly mesh: SkinnedMesh
  /** Gait or pedal cycle in radians. */
  phase = Math.random() * Math.PI * 2
  private readonly bones: Bone[] = []
  private readonly slots: Uint8Array
  private readonly from: Joints = new Float32Array(JOINTS)
  private readonly target: Joints = new Float32Array(JOINTS)
  private readonly now: Joints = new Float32Array(JOINTS)
  private pose: AvatarPose | null = null
  private blend = 1
  private time = Math.random() * 20
  private colors: AvatarColors | null = null

  constructor(detail: Detail, backpack = false) {
    const shared = template(detail, backpack)
    this.slots = shared.slots
    this.mesh = new SkinnedMesh(shared.geometry.clone(), vertexColorMaterial)
    const bone = (parent: number | null, x: number, y: number, z = 0) => {
      const b = new Bone()
      b.position.set(x, y, z)
      if (parent === null) this.mesh.add(b)
      else this.bones[parent].add(b)
      this.bones.push(b)
    }
    bone(null, 0, BODY.hip)
    bone(B.hips, 0, BODY.chest - BODY.hip)
    bone(B.chest, 0, BODY.neck - BODY.chest)
    for (const side of [-1, 1]) {
      bone(B.chest, side * BODY.shoulderX, BODY.shoulder - BODY.chest)
      bone(this.bones.length - 1, 0, -BODY.upperArm)
    }
    for (const side of [-1, 1]) {
      bone(B.hips, side * BODY.hipX, 0)
      bone(this.bones.length - 1, 0, -BODY.thigh)
    }
    this.mesh.bind(new Skeleton(this.bones))
    // Covers every pose, so the engine never has to skin all vertices on the CPU to find bounds.
    this.mesh.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.25)
    this.update(0, 'idle', 0, true)
  }

  setColors(colors: AvatarColors) {
    if (colors === this.colors) return
    this.colors = colors
    paint(this.mesh.geometry, this.slots, SLOTS.map((name) => FIXED[name] ?? colors[name as keyof AvatarColors]))
  }

  /** Advances the animation. `calm` drops idle sway and body bounce for reduced motion. */
  update(dt: number, pose: AvatarPose, speed: number, calm: boolean) {
    this.time += dt
    this.phase = (this.phase + cadence(pose, speed) * dt) % (Math.PI * 2)
    // Walk and run are one continuous gait, so only real changes of pose need a cross-fade.
    const gait = pose === 'run' ? 'walk' : pose
    if (gait !== this.pose) {
      this.from.set(this.now)
      this.blend = this.pose === null ? 1 : 0
      this.pose = gait
    }
    this.blend = Math.min(1, this.blend + dt / BLEND_SECONDS)
    solvePose(this.target, pose, this.phase, speed, this.time, calm)
    const t = smooth(this.blend)
    const o = this.now
    for (let i = 0; i < JOINTS; i++) o[i] = this.from[i] + (this.target[i] - this.from[i]) * t

    const b = this.bones
    b[B.hips].position.y = BODY.hip + o[J.hipY]
    b[B.hips].position.z = o[J.hipZ]
    b[B.chest].rotation.set(o[J.chestPitch], o[J.chestYaw], 0)
    b[B.head].rotation.set(o[J.headPitch], o[J.headYaw], 0)
    b[B.armL].rotation.set(o[J.armL], 0, -o[J.armOut])
    b[B.armR].rotation.set(o[J.armR], 0, o[J.armOut])
    b[B.foreL].rotation.x = o[J.elbowL]
    b[B.foreR].rotation.x = o[J.elbowR]
    b[B.thighL].rotation.x = o[J.thighL]
    b[B.thighR].rotation.x = o[J.thighR]
    b[B.shinL].rotation.x = -o[J.kneeL]
    b[B.shinR].rotation.x = -o[J.kneeR]
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.skeleton.dispose()
  }
}
