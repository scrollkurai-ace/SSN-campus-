import {
  BufferAttribute, BufferGeometry, Color, DataTexture, FloatType, MeshStandardMaterial, NearestFilter, RGBAFormat, type Texture,
} from 'three'
import { AvatarRig } from '../../player/avatarRig'
import { MeshBuilder, type Ring } from '../../player/meshBuilder'
import { nightFactor } from '../../env'
import { B } from './clips'
import { HAIRS, SKINS, type Look } from '../data/npcs'

/** Palette columns: the first five change from person to person, the rest are the avatar's fixed colours. */
const SLOT = { skin: 0, hair: 1, top: 2, bottom: 3, accent: 4 } as const
const FIXED = 5
export const COLUMNS = 16
/** Clothing a person may or may not wear; bit n of the look's mask shows part n + 1. */
const PART = { pack: 1, long: 2, kurta: 3, card: 4, apron: 5, cap: 6, glasses: 7, dupatta: 8 } as const
type PartName = keyof typeof PART
const EXTRA: Record<string, string> = { white: '#f4f1ea', frame: '#1c1a1b', lens: '#c4d2d4', red: '#c3202f' }

const MARK = { skin: '#ff0000', hair: '#00ff00', top: '#0000ff', bottom: '#ffff00' }
const close = (a: number, b: number) => Math.abs(a - b) < 0.004

interface Raw { position: number[]; normal: number[]; slot: number[]; part: number[]; skin: number[]; index: number[] }
const empty = (): Raw => ({ position: [], normal: [], slot: [], part: [], skin: [], index: [] })

function append(raw: Raw, g: BufferGeometry, slotOf: (i: number) => number, partOf: (i: number) => number) {
  const start = raw.slot.length, p = g.attributes.position, n = g.attributes.normal, b = g.attributes.skinIndex, w = g.attributes.skinWeight
  for (let i = 0; i < p.count; i++) {
    raw.position.push(p.getX(i), p.getY(i), p.getZ(i))
    raw.normal.push(n.getX(i), n.getY(i), n.getZ(i))
    raw.slot.push(slotOf(i))
    raw.part.push(partOf(i))
    raw.skin.push(b.getX(i), b.getY(i), w.getY(i))
  }
  for (const i of g.index!.array) raw.index.push(i + start)
}

/** Reads the cheap avatar back into slots by painting it in marker colours, then adds clothes. */
function readBody(raw: Raw, fixed: Color[]) {
  const plain = new AvatarRig('low'), packed = new AvatarRig('low', true)
  const bare = plain.mesh.geometry.attributes.position.count
  packed.setColors(MARK)
  const g = packed.mesh.geometry, c = g.attributes.color, marks = Object.values(MARK).map((m) => new Color(m))
  const slotOf = (i: number) => {
    const r = c.getX(i), gr = c.getY(i), b = c.getZ(i)
    const own = marks.findIndex((m) => close(m.r, r) && close(m.g, gr) && close(m.b, b))
    if (own >= 0) return own
    let at = fixed.findIndex((m) => close(m.r, r) && close(m.g, gr) && close(m.b, b))
    if (at < 0) at = fixed.push(new Color(r, gr, b)) - 1
    return FIXED + at
  }
  append(raw, g, slotOf, (i) => (i < bare ? 0 : PART.pack))
  plain.dispose()
  packed.dispose()
}

function clothes(raw: Raw, extra: Record<string, number>) {
  const add = (part: PartName, build: (m: MeshBuilder) => void) => {
    const m = new MeshBuilder()
    build(m)
    const { geometry, slots } = m.build(true)
    append(raw, geometry, (i) => slots[i], () => PART[part])
    geometry.dispose()
  }
  const hips = (y: number, rx: number, rz: number, slot: number, mix = 0): Ring => ({ y, rx, rz, slot, bone: B.hips, bone2: B.chest, mix })
  add('long', (m) => m.loft([
    { y: 1.24, rx: 0.075, rz: 0.028, z: 0.118, slot: SLOT.hair, bone: B.chest, bone2: B.head, mix: 0.35 },
    { y: 1.36, rx: 0.104, rz: 0.044, z: 0.102, slot: SLOT.hair, bone: B.chest, bone2: B.head, mix: 0.6 },
    { y: 1.48, rx: 0.114, rz: 0.066, z: 0.066, slot: SLOT.hair, bone: B.head },
    { y: 1.6, rx: 0.112, rz: 0.07, z: 0.048, slot: SLOT.hair, bone: B.head },
  ], { segments: 7 }))
  // A knee-length kurta: the skirt follows the hips, split so legs still show in stride.
  add('kurta', (m) => m.loft([hips(0.56, 0.182, 0.152, SLOT.top), hips(0.74, 0.176, 0.138, SLOT.top), hips(0.9, 0.166, 0.121, SLOT.top), hips(0.97, 0.157, 0.113, SLOT.top, 0.4)], { segments: 8, power: 2.5 }))
  add('card', (m) => {
    m.loft([{ y: 1.05, rx: 0.026, rz: 0.004, z: -0.12, slot: extra.white, bone: B.chest }, { y: 1.13, rx: 0.026, rz: 0.004, z: -0.123, slot: extra.white, bone: B.chest }], { segments: 4, power: 6 })
    for (const s of [-1, 1]) m.loft([
      { y: 1.13, rx: 0.006, rz: 0.004, x: s * 0.008, z: -0.124, slot: extra.red, bone: B.chest }, { y: 1.3, rx: 0.007, rz: 0.004, x: s * 0.05, z: -0.112, slot: extra.red, bone: B.chest },
      { y: 1.405, rx: 0.008, rz: 0.008, x: s * 0.064, z: -0.03, slot: extra.red, bone: B.chest },
    ], { segments: 4 })
  })
  add('apron', (m) => m.loft([
    { y: 0.6, rx: 0.15, rz: 0.012, z: -0.135, slot: SLOT.accent, bone: B.hips }, { y: 0.9, rx: 0.142, rz: 0.02, z: -0.118, slot: SLOT.accent, bone: B.hips },
    { y: 1.06, rx: 0.13, rz: 0.02, z: -0.106, slot: SLOT.accent, bone: B.hips, bone2: B.chest, mix: 1 }, { y: 1.27, rx: 0.086, rz: 0.014, z: -0.11, slot: SLOT.accent, bone: B.chest },
  ], { segments: 6, power: 3 }))
  add('cap', (m) => {
    m.loft([{ y: 1.635, rx: 0.124, rz: 0.134, slot: SLOT.accent, bone: B.head, z: 0.004 }, { y: 1.7, rx: 0.114, rz: 0.12, slot: SLOT.accent, bone: B.head, z: 0.008 }, { y: 1.735, rx: 0.06, rz: 0.066, slot: SLOT.accent, bone: B.head, z: 0.01 }], { segments: 8 })
    m.loft([{ y: 1.632, rx: 0.074, rz: 0.052, z: -0.142, slot: SLOT.accent, bone: B.head }, { y: 1.644, rx: 0.074, rz: 0.052, z: -0.138, slot: SLOT.accent, bone: B.head }], { segments: 6 })
  })
  add('glasses', (m) => {
    for (const s of [-1, 1]) for (const [grow, z, slot] of [[0, -0.119, extra.frame], [-0.005, -0.1215, extra.lens]] as const) m.loft([
      { y: 1.553 - grow, rx: 0.027 + grow, rz: 0.004, x: s * 0.04, z, slot, bone: B.head }, { y: 1.596 + grow, rx: 0.027 + grow, rz: 0.004, x: s * 0.04, z, slot, bone: B.head },
    ], { segments: 5, power: 4 })
    m.loft([{ y: 1.576, rx: 0.02, rz: 0.004, z: -0.12, slot: extra.frame, bone: B.head }, { y: 1.584, rx: 0.02, rz: 0.004, z: -0.12, slot: extra.frame, bone: B.head }], { segments: 4 })
  })
  add('dupatta', (m) => {
    m.loft([
      { y: 0.74, rx: 0.05, rz: 0.012, x: -0.1, z: -0.142, slot: SLOT.accent, bone: B.hips }, { y: 1.02, rx: 0.046, rz: 0.012, x: -0.1, z: -0.124, slot: SLOT.accent, bone: B.hips, bone2: B.chest, mix: 0.7 },
      { y: 1.26, rx: 0.044, rz: 0.012, x: -0.098, z: -0.118, slot: SLOT.accent, bone: B.chest }, { y: 1.385, rx: 0.044, rz: 0.03, x: -0.1, z: -0.03, slot: SLOT.accent, bone: B.chest },
      { y: 1.39, rx: 0.044, rz: 0.03, x: -0.1, z: 0.03, slot: SLOT.accent, bone: B.chest },
    ], { segments: 5 })
    m.loft([
      { y: 0.86, rx: 0.05, rz: 0.012, x: -0.1, z: 0.13, slot: SLOT.accent, bone: B.hips }, { y: 1.2, rx: 0.046, rz: 0.012, x: -0.1, z: 0.126, slot: SLOT.accent, bone: B.chest },
      { y: 1.37, rx: 0.044, rz: 0.016, x: -0.1, z: 0.08, slot: SLOT.accent, bone: B.chest },
    ], { segments: 5 })
  })
}

/** A few hundred triangles, for anyone more than a cricket pitch or two away. */
function simple(raw: Raw, shoe: number) {
  const m = new MeshBuilder(), s = 5
  m.loft([{ y: 0.84, rx: 0.155, rz: 0.11, slot: SLOT.top, bone: B.hips }, { y: 1.06, rx: 0.152, rz: 0.108, slot: SLOT.top, bone: B.chest }, { y: 1.31, rx: 0.186, rz: 0.106, slot: SLOT.top, bone: B.chest }, { y: 1.42, rx: 0.06, rz: 0.056, slot: SLOT.skin, bone: B.chest }], { segments: 6 })
  m.loft([{ y: 1.4, rx: 0.05, rz: 0.05, slot: SLOT.skin, bone: B.head }, { y: 1.5, rx: 0.096, rz: 0.108, slot: SLOT.skin, bone: B.head }, { y: 1.6, rx: 0.106, rz: 0.116, slot: SLOT.skin, bone: B.head }], { segments: 6 })
  m.loft([{ y: 1.52, rx: 0.09, rz: 0.07, z: 0.05, slot: SLOT.hair, bone: B.head }, { y: 1.62, rx: 0.12, rz: 0.12, z: 0.012, slot: SLOT.hair, bone: B.head }, { y: 1.71, rx: 0.06, rz: 0.07, slot: SLOT.hair, bone: B.head }], { segments: 6 })
  for (const side of [-1, 1]) {
    const [arm, fore, thigh, shin] = side < 0 ? [B.armL, B.foreL, B.thighL, B.shinL] : [B.armR, B.foreR, B.thighR, B.shinR]
    m.loft([{ y: 0.76, rx: 0.03, rz: 0.034, x: side * 0.182, slot: SLOT.skin, bone: fore }, { y: 1.08, rx: 0.042, rz: 0.042, x: side * 0.182, slot: SLOT.skin, bone: arm, bone2: fore, mix: 0.5 }, { y: 1.15, rx: 0.052, rz: 0.052, x: side * 0.182, slot: SLOT.top, bone: arm }, { y: 1.36, rx: 0.04, rz: 0.04, x: side * 0.182, slot: SLOT.top, bone: arm }], { segments: s })
    m.loft([{ y: 0, rx: 0.048, rz: 0.12, z: -0.03, x: side * 0.085, slot: shoe, bone: shin }, { y: 0.09, rx: 0.046, rz: 0.06, x: side * 0.085, slot: shoe, bone: shin }, { y: 0.1, rx: 0.055, rz: 0.055, x: side * 0.085, slot: SLOT.bottom, bone: shin }, { y: 0.44, rx: 0.06, rz: 0.062, x: side * 0.085, slot: SLOT.bottom, bone: thigh, bone2: shin, mix: 0.5 }, { y: 0.88, rx: 0.08, rz: 0.084, x: side * 0.085, slot: SLOT.bottom, bone: thigh }], { segments: s })
  }
  const { geometry, slots } = m.build(true)
  append(raw, geometry, (i) => slots[i], () => 0)
  geometry.dispose()
}

function toGeometry(raw: Raw): BufferGeometry {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(raw.position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(raw.normal), 3))
  g.setAttribute('aSkin', new BufferAttribute(new Float32Array(raw.skin), 3))
  const paint = new Float32Array(raw.slot.length * 2)
  raw.slot.forEach((s, i) => { paint[i * 2] = s; paint[i * 2 + 1] = raw.part[i] })
  g.setAttribute('aPaint', new BufferAttribute(paint, 2))
  g.setIndex(raw.index)
  return g
}

export interface Figures { near: BufferGeometry; far: BufferGeometry; fixed: Color[] }
export function buildFigures(): Figures {
  const near = empty(), far = empty(), fixed: Color[] = []
  readBody(near, fixed)
  const extra: Record<string, number> = {}
  for (const [name, hex] of Object.entries(EXTRA)) extra[name] = FIXED + fixed.push(new Color(hex)) - 1
  clothes(near, extra)
  simple(far, FIXED)
  return { near: toGeometry(near), far: toGeometry(far), fixed }
}

const maskOf = (look: Look) => (Object.keys(PART) as PartName[]).reduce((m, name) => (look[name] ? m | (1 << (PART[name] - 1)) : m), 0)
/** One row a person: colours by slot, with the clothing mask in the last column. */
export function palette(looks: readonly Look[], fixed: readonly Color[]): DataTexture {
  const data = new Float32Array(COLUMNS * looks.length * 4), c = new Color()
  looks.forEach((look, row) => {
    const own = [SKINS[look.skin], HAIRS[look.hair], look.top, look.bottom, look.accent ?? look.top]
    for (let i = 0; i < COLUMNS - 1; i++) {
      if (i < FIXED) c.set(own[i])
      else c.copy(fixed[i - FIXED] ?? c)
      c.toArray(data, (row * COLUMNS + i) * 4)
    }
    data[(row * COLUMNS + COLUMNS - 1) * 4] = maskOf(look)
  })
  const t = new DataTexture(data, COLUMNS, looks.length, RGBAFormat, FloatType)
  t.minFilter = t.magFilter = NearestFilter
  t.needsUpdate = true
  return t
}

/** The avatar's own matte look, moved by baked poses. `aAnim` is frame, next frame, blend and palette row. */
export function crowdMaterial(poses: Texture, colors: Texture): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.82, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPoses = { value: poses }
    shader.uniforms.uColors = { value: colors }
    shader.uniforms.uDark = nightFactor.uniform
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aSkin; attribute vec2 aPaint; attribute vec4 aAnim;
        uniform highp sampler2D uPoses; uniform highp sampler2D uColors;
        varying vec3 vCloth;
        mat4 crowdBone(float bone, float frame) {
          int x = int(bone) * 3, y = int(frame);
          vec4 a = texelFetch(uPoses, ivec2(x, y), 0), b = texelFetch(uPoses, ivec2(x + 1, y), 0), c = texelFetch(uPoses, ivec2(x + 2, y), 0);
          return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
        }
        mat4 crowdPose(float frame) { return crowdBone(aSkin.x, frame) * (1.0 - aSkin.z) + crowdBone(aSkin.y, frame) * aSkin.z; }`)
      .replace('#include <beginnormal_vertex>', `
        mat4 crowdSkin = crowdPose(aAnim.x) * (1.0 - aAnim.z) + crowdPose(aAnim.y) * aAnim.z;
        vec3 objectNormal = mat3(crowdSkin) * normal;`)
      .replace('#include <begin_vertex>', `
        int crowdRow = int(aAnim.w);
        float crowdMask = texelFetch(uColors, ivec2(${COLUMNS - 1}, crowdRow), 0).r;
        bool crowdWorn = aPaint.y < 0.5 || mod(floor(crowdMask / exp2(aPaint.y - 1.0) + 0.01), 2.0) > 0.5;
        vec3 transformed = crowdWorn ? (crowdSkin * vec4(position, 1.0)).xyz : vec3(0.0);
        vCloth = texelFetch(uColors, ivec2(int(aPaint.x), crowdRow), 0).rgb;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCloth; uniform float uDark;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCloth;')
      // A little light of their own, so nobody is a black shape on the dark lawn.
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vCloth * uDark * 0.07;')
  }
  material.customProgramCacheKey = () => 'ssn-crowd'
  return material
}
