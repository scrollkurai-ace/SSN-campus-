/**
 * Prop prototypes: furniture, plants, vehicles and fittings.
 * Each is drawn once into its own Batch at the origin, standing on y = 0 and facing -z
 * (ceiling items hang from y = 0 downwards). <Props> instances them; putProp() bakes one into a Batch.
 */
import * as THREE from 'three'
import type { P3 } from '../types'
import { Batch } from './batch'
import type { MatKey } from './materials'
import { beam } from './parts'
import { FOLIAGE, rng } from './textures'

export interface PropDef {
  build: (b: Batch) => void
  /** Material that takes the per-instance `color`; other parts keep their own. */
  tint?: MatKey
  /** Colour of the tinted part when an item gives none. */
  color?: THREE.ColorRepresentation
  /** Whether <Props> makes instances solid unless told otherwise. */
  solid: boolean
  /** Has a simpler form for a distance, made when `simple` is on. */
  plain?: boolean
}

/** On while a prototype is being made for a distance: fewer, larger leaves and plain chairs. */
let simple = false
const SPARSE = 0.42
const some = (n: number) => (simple ? Math.max(5, Math.round(n * SPARSE)) : n)
const LARGER = 1.42

type Color = THREE.ColorRepresentation
const CHROME = '#c2c6ca'

// ---------------------------------------------------------------- plants

type Cell = keyof typeof FOLIAGE
const cellUv = (cell: Cell, u: number, v: number): [number, number] => {
  const [u0, v0, u1, v1] = FOLIAGE[cell]
  return [u0 + (u1 - u0) * u, v0 + (v1 - v0) * v]
}

/** Points a geometry's 0..1 UVs at one atlas cell. */
function toCell(g: THREE.BufferGeometry, cell: Cell) {
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ...cellUv(cell, uv.getX(i), uv.getY(i)))
  return g
}

function limb(b: Batch, a: P3, c: P3, r1: number, r2: number, seg = 7) {
  const d = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), len = d.length()
  const g = toCell(new THREE.CylinderGeometry(r2, r1, len, seg, 1, true), 'bark')
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
  b.geometry('foliage', g, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], { uv: 'keep' })
}

interface Spray {
  /** Where the twig starts, which way it grows and which way its upper side faces. */
  p: THREE.Vector3; dir: THREE.Vector3; up: THREE.Vector3
  len: number; cell: 'broad' | 'feather'; color: THREE.Color
  /** Normal used for light, usually that of the whole crown. */
  lit: THREE.Vector3
  /** How far the two halves fold down and the tip hangs, as shares of the length. */
  fold?: number; droop?: number
}

/** One leafy twig: two triangles hinged along the stem, which runs from corner to corner of the atlas cell. */
function spray(b: Batch, o: Spray) {
  const { p, len, cell, fold = 0.12, droop = 0.12 } = o
  const d = o.dir.clone().normalize(), n = o.up.clone().addScaledVector(d, -o.up.dot(d)).normalize(), s = new THREE.Vector3().crossVectors(n, d)
  const at = (along: number, side: number, up: number) => p.clone().addScaledVector(d, along * len).addScaledVector(s, side * len).addScaledVector(n, up * len)
  const pts = [at(0, 0, 0), at(0.5, 0.5, -fold), at(1, 0, 0), at(0.5, -0.5, -fold)]
  pts[2].y -= droop * len
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((q) => q.toArray()), 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pts.flatMap(() => o.lit.toArray()), 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute([[0, 0], [0, 1], [1, 1], [1, 0]].flatMap(([u, v]) => cellUv(cell, u, v)), 2))
  g.setIndex([0, 1, 2, 0, 2, 3])
  b.geometry('foliage', g, [0, 0, 0], { uv: 'keep', color: o.color })
}

interface Lobe { c: P3; r: P3; n: number }
interface Crown {
  lobes: Lobe[]
  /** Centre and radii of the whole crown, for light and for the shade inside it. */
  c: P3; r: P3
  len: number; color?: Color
  /** Pull towards the ground: 0 sprays spread evenly, 1 they hang. */
  hang?: number
  /** Dark solid heart, as a share of the lobe, for plants seen from close by. */
  core?: number
}

/** Broad-leaved crown: leafy twigs shingled over a few overlapping lobes, darker inside and underneath. */
function crown(b: Batch, o: Crown, r: () => number) {
  const { hang = 0.35, core = 0 } = o, tint = new THREE.Color(o.color ?? '#ffffff'), up = new THREE.Vector3(0, 1, 0)
  const C = new THREE.Vector3(...o.c), R = new THREE.Vector3(...o.r)
  for (const { c, r: q, n: all } of o.lobes) {
    const n = some(all)
    if (core > 0) {
      const g = new THREE.IcosahedronGeometry(1, simple ? 0 : 1)
      const uv = g.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ...cellUv('leaves', uv.getX(i) % 1, uv.getY(i)))
      b.geometry('foliage', g, c, { scale: [q[0] * core, q[1] * core, q[2] * core], uv: 'keep', color: tint.clone().multiplyScalar(0.36) })
    }
    for (let i = 0; i < n; i++) {
      // Even spread over the lobe, then jitter.
      const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + r() * 0.7, k = Math.sqrt(1 - y * y), len = o.len * (0.8 + r() * 0.45) * (simple ? LARGER : 1)
      const out = new THREE.Vector3(Math.cos(a) * k, y, Math.sin(a) * k)
      const along = new THREE.Vector3(r() - 0.5, r() - 0.5 - hang * 0.6, r() - 0.5).cross(out).cross(out).negate().normalize()
      const dir = along.addScaledVector(out, 0.25 + r() * 0.5).normalize()
      const mid = new THREE.Vector3(c[0] + out.x * q[0] * (0.74 + r() * 0.2), c[1] + y * q[1] * (0.74 + r() * 0.2), c[2] + out.z * q[2] * (0.74 + r() * 0.2))
      const rel = mid.clone().sub(C).divide(R), depth = Math.min(1, rel.length())
      const lit = rel.clone().divide(R).normalize().multiplyScalar(0.75).addScaledVector(out, 0.35).addScaledVector(up, 0.2).normalize()
      const shade = (0.5 + 0.42 * depth * depth) * (0.94 + 0.2 * rel.y) + (r() - 0.5) * 0.16
      spray(b, { p: mid.addScaledVector(dir, -len / 2), dir, up: out, len, cell: 'broad', color: tint.clone().multiplyScalar(shade), lit, fold: 0.06 + r() * 0.12, droop: hang * 0.2 })
    }
  }
}

/** Arching fronds from a crown point; each is a bent strip with a slight V section. */
function fronds(b: Batch, top: P3, n: number, len: number, lift: number, droop: number, r: () => number, width = 0.42) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.35, up = lift * (0.35 + 0.9 * ((i * 7) % n) / n), L = len * (0.85 + r() * 0.3), S = simple ? 2 : 5
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = []
    const ca = Math.cos(a), sa = Math.sin(a)
    for (let k = 0; k <= S; k++) {
      const t = k / S, out = L * t * (1 - 0.18 * t), y = up * t * L - droop * t * t * L
      for (const side of [-1, 0, 1]) {
        const w = side * L * width * 0.5
        pos.push(top[0] + ca * out - sa * w, top[1] + y - Math.abs(side) * L * 0.05, top[2] + sa * out + ca * w)
        uv.push(...cellUv('frond', 0.02 + t * 0.96, 0.5 + side * 0.42))
        const nn = new THREE.Vector3(ca * 0.35 - sa * side * 0.35, 1, sa * 0.35 + ca * side * 0.35).normalize()
        nor.push(nn.x, nn.y, nn.z)
      }
      if (k < S) for (const s of [0, 1]) {
        const p = k * 3 + s
        idx.push(p, p + 1, p + 3, p + 1, p + 4, p + 3)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    b.geometry('foliage', g, [0, 0, 0], { uv: 'keep', color: new THREE.Color().setScalar(0.85 + r() * 0.3) })
  }
}

const trunk = (b: Batch, r: number, h = 2.4) => b.collider([0, h / 2, 0], [r * 1.7, h, r * 1.7])

function neem(b: Batch) {
  const r = rng(3)
  limb(b, [0, 0, 0], [0.1, 2.3, 0.05], 0.2, 0.15)
  for (const [x, y, z] of [[1.1, 4.1, 0.5], [-1, 4.2, 0.7], [0.1, 4.5, -1.2]] as P3[]) limb(b, [0.1, 2.2, 0.05], [x, y, z], 0.12, 0.05, 5)
  crown(b, {
    c: [0, 4.9, 0], r: [2.9, 2.3, 2.8], len: 1.5,
    lobes: [
      { c: [1.45, 4.5, 0.55], r: [1.35, 1.05, 1.3], n: 26 }, { c: [-1.35, 4.35, 0.95], r: [1.3, 1, 1.25], n: 25 },
      { c: [-0.95, 4.75, -1.2], r: [1.35, 1.05, 1.3], n: 25 }, { c: [0.9, 4.95, -1.3], r: [1.25, 1, 1.2], n: 23 },
      { c: [0.1, 5.2, 1.25], r: [1.25, 0.95, 1.1], n: 22 }, { c: [0.15, 6.05, -0.1], r: [1.55, 1.05, 1.5], n: 32 },
    ],
  }, r)
  trunk(b, 0.2)
}
function gulmohar(b: Batch, flowers: boolean) {
  const r = rng(5)
  limb(b, [0, 0, 0], [-0.1, 1.9, 0.1], 0.19, 0.14)
  const tips: P3[] = [[2.1, 4.1, 0.6], [-1.9, 4.2, 1.1], [-0.6, 4.5, -2], [0.9, 4.6, 2]]
  for (const t of tips) limb(b, [-0.1, 1.8, 0.1], t, 0.1, 0.035, 5)
  const up = new THREE.Vector3(0, 1, 0), n = some(82), red = flowers ? some(26) : 0
  for (let i = 0; i < n; i++) {
    // An umbrella: feathery sprays in loose tiers that lift in the middle and arch down at the rim.
    const bloom = i < red, j = bloom ? i : i - red, of = bloom ? red : n - red
    const k = Math.sqrt((j + 0.5) / of) * (bloom ? 0.88 : 1), a = j * 2.39996 + r() * 0.5, tier = bloom ? 1 : [1, 0.5, 0.8][j % 3]
    const len = (bloom ? 0.95 + r() * 0.35 : 1.75 + r() * 0.5) * (simple ? 1.35 : 1), yaw = a + (r() - 0.5) * 1.5
    const x = Math.cos(a) * k * 2.75, z = Math.sin(a) * k * 2.75, y = 3.2 + 2.3 * tier * Math.sqrt(1 - k * k * 0.8) + (bloom ? 0.12 : (r() - 0.5) * 0.4)
    const dir = new THREE.Vector3(Math.cos(yaw), 0.42 - k * 0.75 + (r() - 0.5) * 0.5, Math.sin(yaw))
    const lit = new THREE.Vector3(x / 9, 0.75, z / 9).normalize()
    const shade = (0.3 + 0.6 * tier * (0.8 + 0.2 * k)) * (0.86 + r() * 0.28)
    spray(b, {
      p: new THREE.Vector3(x, y, z).addScaledVector(dir.normalize(), -len / 2), dir, len, cell: 'feather', lit,
      up: up.clone().add(new THREE.Vector3(r() - 0.5, 0, r() - 0.5).multiplyScalar(1.3)),
      // The atlas is green, so scarlet needs more than full strength in red.
      color: bloom ? new THREE.Color().setRGB(5.2 * shade, 0.62 * shade, 0.5 * shade) : new THREE.Color('#e4f3cc').multiplyScalar(shade),
      fold: 0.1 + r() * 0.12, droop: 0.06 + 0.16 * k,
    })
  }
  trunk(b, 0.19, 1.8)
}
function ashoka(b: Batch) {
  const r = rng(9)
  limb(b, [0, 0, 0], [0, 1.4, 0], 0.11, 0.09)
  crown(b, {
    c: [0, 4, 0], r: [0.95, 3.4, 0.95], len: 1.05, hang: 1.6, color: '#c8dba0',
    lobes: [{ c: [0, 1.9, 0], r: [0.72, 0.9, 0.72], n: 40 }, { c: [0, 3.3, 0], r: [0.74, 1.2, 0.74], n: 46 }, { c: [0, 4.9, 0], r: [0.58, 1.2, 0.58], n: 42 }, { c: [0, 6.35, 0], r: [0.34, 1, 0.34], n: 30 }],
  }, r)
  trunk(b, 0.12)
}
function sapling(b: Batch) {
  const r = rng(13)
  limb(b, [0, 0, 0], [0.05, 1.7, 0], 0.05, 0.03, 5)
  crown(b, {
    c: [0.05, 2.4, 0], r: [0.95, 1.1, 0.95], len: 0.95, color: '#eefad2',
    lobes: [{ c: [0.3, 2.2, 0.15], r: [0.6, 0.6, 0.6], n: 22 }, { c: [-0.3, 2.35, -0.1], r: [0.55, 0.6, 0.6], n: 21 }, { c: [0.05, 2.9, 0], r: [0.5, 0.55, 0.5], n: 21 }],
  }, r)
}
function palm(b: Batch) {
  const r = rng(17)
  let y = 0
  for (let i = 0; i < 6; i++) {
    limb(b, [Math.sin(i * 0.5) * 0.06, y, 0], [Math.sin((i + 1) * 0.5) * 0.06, y + 0.95, 0], 0.2 - i * 0.012, 0.175 - i * 0.012, 8)
    y += 0.93
  }
  fronds(b, [0.01, y, 0], 15, 2.6, 0.75, 1.05, r)
  trunk(b, 0.18)
}
function shrubPalm(b: Batch) {
  const r = rng(19)
  limb(b, [0, 0, 0], [0, 0.55, 0], 0.16, 0.13, 7)
  fronds(b, [0, 0.5, 0], 16, 1.6, 1.25, 0.95, r, 0.45)
}
function bush(b: Batch, flowers?: Color) {
  const r = rng(23)
  crown(b, { c: [0, 0.4, 0], r: [1, 0.8, 1], len: 0.85, hang: 0.1, core: 0.78, lobes: [{ c: [0, 0.5, 0], r: [0.82, 0.6, 0.82], n: 38 }] }, r)
  if (flowers !== undefined) for (let i = 0; i < 26; i++) {
    const a = i * 2.4, h = 0.24 + r() * 0.82, k = Math.sqrt(Math.max(0.1, 1 - ((h - 0.5) / 0.62) ** 2)) * 0.85
    b.box('paint', [Math.cos(a) * k, h, Math.sin(a) * k], [0.115, 0.048, 0.115], { rot: [r() * 3, r() * 3, 0], color: flowers, omit: 'y' })
  }
}
function cassiaBloom(b: Batch) {
  const r = rng(29)
  limb(b, [0, 0, 0], [0.05, 2.2, -0.05], 0.18, 0.13)
  for (const [x, y, z] of [[1.4, 4.1, 0.7], [-1.3, 4.2, 0.8], [0.1, 4.4, -1.4]] as P3[]) limb(b, [0.05, 2.1, -0.05], [x, y, z], 0.1, 0.04, 5)
  crown(b, {
    c: [0, 4.8, 0], r: [2.5, 1.9, 2.4], len: 1.4, color: '#d8ecc0',
    lobes: [
      { c: [1.2, 4.4, 0.5], r: [1.2, 0.9, 1.2], n: 22 },
      { c: [-1.1, 4.3, 0.8], r: [1.2, 0.9, 1.1], n: 22 },
      { c: [0.1, 5.2, -0.5], r: [1.4, 0.95, 1.4], n: 28 },
    ],
  }, r)
  // Golden shower (Cassia fistula) cascading blossom clusters.
  for (let i = 0; i < some(42); i++) {
    const a = i * 2.39996, rad = 0.7 + r() * 1.9, y = 3.5 + r() * 2.1
    b.box('paint', [Math.cos(a) * rad, y, Math.sin(a) * rad], [0.22, 0.34, 0.22], { rot: [0.2, a, 0], color: i % 3 === 0 ? '#ffd838' : '#f5b81e', omit: 'y' })
  }
  trunk(b, 0.18)
}

// ---------------------------------------------------------------- chairs

const legs = (b: Batch, mat: MatKey, w: number, d: number, h: number, r: number, splay: number, color?: Color, z = 0) => {
  for (const x of [-1, 1]) for (const s of [-1, 1]) b.tube(mat, [x * (w / 2 + splay), 0, z + s * (d / 2 + splay)], [(x * w) / 2, h, z + (s * d) / 2], r, { r2: r * 1.25, seg: 5, color })
}

/** Bends a flat xy shape backwards (+z) with height and wraps its sides forward. */
function curveBack(g: THREE.BufferGeometry, lean: number, wrap: number) {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    p.setZ(i, p.getZ(i) + y * lean - x * x * wrap)
  }
  g.computeVertexNormals()
  return g
}

/** The mess chair: one moulded piece, whale-tail back with a Y-shaped cut-out. */
function messChair(b: Batch) {
  if (simple) {
    // Same outline and colour: back, seat and four thin legs.
    const back = new THREE.Shape([[-0.12, 0], [-0.13, 0.15], [-0.25, 0.28], [-0.2, 0.42], [0.2, 0.42], [0.25, 0.28], [0.13, 0.15], [0.12, 0]].map(([x, y]) => new THREE.Vector2(x, y)))
    const hole = new THREE.Path([[-0.05, 0.05], [0.05, 0.05], [0.13, 0.32], [-0.13, 0.32]].map(([x, y]) => new THREE.Vector2(x, y)))
    back.holes.push(hole)
    b.geometry('plastic', curveBack(new THREE.ShapeGeometry(back), 0.2, 0.9), [0, 0.44, 0.19])
    b.geometry('plastic', curveBack(new THREE.ShapeGeometry(back), -0.2, -0.9), [0, 0.44, 0.17], { rot: [0, Math.PI, 0] })
    b.box('plastic', [0, 0.44, 0], [0.42, 0.035, 0.42], { rot: [-0.04, 0, 0] })
    for (const x of [-1, 1]) for (const s of [-1, 1]) b.tube('plastic', [x * 0.215, 0, s * 0.21], [x * 0.185, 0.44, s * 0.18], 0.018, { seg: 3 })
    return
  }
  const s = new THREE.Shape()
  s.moveTo(-0.13, 0)
  s.bezierCurveTo(-0.1, 0.12, -0.13, 0.17, -0.2, 0.22)
  s.bezierCurveTo(-0.29, 0.3, -0.27, 0.42, -0.17, 0.42)
  s.bezierCurveTo(-0.08, 0.42, -0.06, 0.39, 0, 0.39)
  s.bezierCurveTo(0.06, 0.39, 0.08, 0.42, 0.17, 0.42)
  s.bezierCurveTo(0.27, 0.42, 0.29, 0.3, 0.2, 0.22)
  s.bezierCurveTo(0.13, 0.17, 0.1, 0.12, 0.13, 0)
  s.closePath()
  for (const k of [-1, 1]) {
    const h = new THREE.Path()
    h.moveTo(k * 0.025, 0.05)
    h.lineTo(k * 0.03, 0.2)
    h.quadraticCurveTo(k * 0.06, 0.29, k * 0.19, 0.34)
    h.quadraticCurveTo(k * 0.21, 0.28, k * 0.14, 0.235)
    h.quadraticCurveTo(k * 0.07, 0.17, k * 0.075, 0.05)
    h.closePath()
    s.holes.push(h)
  }
  const back = curveBack(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false, curveSegments: 4 }), 0.2, 0.9)
  b.geometry('plastic', back, [0, 0.44, 0.17])
  b.box('plastic', [0, 0.445, 0.0], [0.42, 0.025, 0.42], { rot: [-0.04, 0, 0] })
  b.box('plastic', [0, 0.42, -0.2], [0.4, 0.04, 0.03])
  b.box('plastic', [0, 0.44, 0.19], [0.27, 0.05, 0.05])
  legs(b, 'plastic', 0.37, 0.36, 0.44, 0.016, 0.03)
  b.collider([0, 0.35, 0.02], [0.44, 0.7, 0.46])
}

/** Lounge shell chair: bowl seat, wrap-around back band with a gap, splayed wooden legs. */
function shellChair(b: Batch) {
  const surf = (f: (u: number, v: number) => P3, nu: number, nv: number) => {
    const pos: number[] = [], idx: number[] = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv))
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i
      idx.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    b.geometry('plastic', g)
  }
  // Seat bowl: u round, v from centre to rim.
  surf((u, v) => {
    const a = -u * Math.PI * 2, r = v * 0.27
    return [Math.cos(a) * r * 1.08, 0.41 + v ** 3 * 0.07, Math.sin(a) * r]
  }, 18, 4)
  // Back band: joins the bowl at the sides, rises and thins to a loop behind.
  surf((u, v) => {
    const t = u * 2 - 1, a = Math.PI / 2 - t * 2.15, k = Math.cos((t * Math.PI) / 2)
    const lo = 0.47 + 0.15 * k ** 0.8, hi = 0.52 + 0.27 * k ** 0.6, y = lo + (hi - lo) * v, r = 0.285 + 0.035 * v + 0.015 * k
    return [Math.cos(a) * r * 1.1, y, Math.sin(a) * r]
  }, 20, 2)
  legs(b, 'paint', 0.26, 0.24, 0.42, 0.014, 0.1, '#b98a55')
  b.collider([0, 0.4, 0], [0.56, 0.8, 0.54])
}

function tubChair(b: Batch) {
  const h = 0.36, R = 0.37
  b.box('fabric', [0, 0.32, -0.03], [0.5, 0.2, 0.52])
  const wall = (r: number, inside: boolean) => {
    const g = new THREE.CylinderGeometry(r, r * 0.92, h, 16, 1, true, -Math.PI * 0.62, Math.PI * 1.24)
    if (inside) { g.scale(-1, 1, 1); g.computeVertexNormals() }
    b.geometry('fabric', g, [0, 0.42, 0])
  }
  wall(R, false)
  wall(R - 0.09, true)
  b.geometry('fabric', new THREE.RingGeometry(R - 0.09, R, 16, 1, -Math.PI * 1.12, Math.PI * 1.24).rotateX(-Math.PI / 2), [0, 0.6, 0])
  b.tube('chrome', [0, 0.04, 0], [0, 0.24, 0], 0.035, { seg: 8 })
  b.tube('chrome', [0, 0, 0], [0, 0.03, 0], 0.24, { r2: 0.22, seg: 16, caps: true })
  b.collider([0, 0.31, 0.03], [0.72, 0.62, 0.64])
}

/** Library chair: mesh back in the tint, black seat, chrome frame and timber arms. */
function libraryChair(b: Batch) {
  const s = new THREE.Shape()
  s.moveTo(-0.19, 0); s.lineTo(0.19, 0); s.quadraticCurveTo(0.24, 0.3, 0.21, 0.46); s.quadraticCurveTo(0, 0.5, -0.21, 0.46); s.quadraticCurveTo(-0.24, 0.3, -0.19, 0)
  b.geometry('fabric', curveBack(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false, curveSegments: 5 }), 0.18, 0.7), [0, 0.42, 0.21])
  b.box('paint', [0, 0.45, 0], [0.46, 0.06, 0.44], { color: '#1c1d20' })
  for (const x of [-1, 1]) {
    b.box('paint', [x * 0.27, 0.66, -0.02], [0.045, 0.025, 0.34], { color: '#cda06a' })
    b.tube('paint', [x * 0.27, 0, -0.24], [x * 0.27, 0.65, -0.17], 0.011, { seg: 5, color: CHROME })
    b.tube('paint', [x * 0.25, 0, 0.26], [x * 0.24, 0.66, 0.2], 0.011, { seg: 5, color: CHROME })
  }
  b.collider([0, 0.45, 0.02], [0.58, 0.9, 0.54])
}

function wheeledChair(b: Batch) {
  b.box('fabric', [0, 0.74, 0.23], [0.44, 0.5, 0.05], { rot: [0.12, 0, 0] })
  b.box('paint', [0, 0.47, 0], [0.47, 0.07, 0.46], { color: '#1c1d20' })
  b.tube('paint', [0, 0.1, 0], [0, 0.45, 0], 0.028, { seg: 6, color: '#2a2b2e' })
  b.box('paint', [0, 0.55, 0.27], [0.06, 0.24, 0.03], { color: '#1c1d20' })
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.27
    b.tube('paint', [0, 0.11, 0], [x, 0.07, z], 0.017, { seg: 5, color: '#2a2b2e' })
    b.box('paint', [x, 0.03, z], [0.05, 0.06, 0.05], { color: '#111214', omit: 'y' })
  }
  for (const x of [-1, 1]) {
    b.box('paint', [x * 0.27, 0.66, 0.02], [0.05, 0.025, 0.28], { color: '#1c1d20' })
    b.box('paint', [x * 0.27, 0.56, 0.06], [0.03, 0.19, 0.04], { color: '#1c1d20' })
  }
  b.collider([0, 0.45, 0.02], [0.55, 0.9, 0.55])
}

function auditoriumSeat(b: Batch) {
  const red = '#8e1f3a', black = '#1a1a1d', w = 0.5
  b.box('fabric', [0, 0.74, 0.17], [w, 0.56, 0.09], { rot: [0.16, 0, 0], color: red, omit: 'Zy' })
  b.box('paint', [0, 0.72, 0.235], [w - 0.02, 0.58, 0.04], { rot: [0.16, 0, 0], color: black, omit: 'zy' })
  // Seat tipped up, as they rest when empty.
  b.box('fabric', [0, 0.6, 0.02], [w - 0.03, 0.42, 0.1], { rot: [0.22, 0, 0], color: red })
  for (const x of [-1, 1]) {
    b.box('paint', [x * 0.28, 0.3, 0.12], [0.045, 0.6, 0.28], { color: black, omit: 'y' })
    b.box('paint', [x * 0.28, 0.62, 0.03], [0.065, 0.035, 0.42], { color: '#2a2325' })
  }
  b.collider([0, 0.5, 0.13], [0.6, 1, 0.34])
}

// ---------------------------------------------------------------- tables, rooms

function messTable(b: Batch) {
  b.box('paint', [0, 0.745, 0], [1.8, 0.035, 0.75], { color: '#eceded' })
  for (const x of [-0.62, 0.62]) {
    b.tube('paint', [x, 0.02, 0], [x, 0.73, 0], 0.035, { seg: 8, color: CHROME })
    b.box('paint', [x, 0.025, 0], [0.06, 0.03, 0.62], { color: CHROME, omit: 'y' })
    b.box('paint', [x, 0.72, 0], [0.05, 0.025, 0.56], { color: CHROME, omit: 'Y' })
  }
  b.collider([0, 0.38, 0], [1.8, 0.76, 0.75])
}

function roundTable(b: Batch) {
  b.tube('paint', [0, 0.72, 0], [0, 0.75, 0], 0.6, { seg: 28, caps: true, color: '#eceded' })
  b.tube('paint', [0, 0.03, 0], [0, 0.72, 0], 0.04, { seg: 8, color: CHROME })
  b.tube('paint', [0, 0, 0], [0, 0.03, 0], 0.32, { seg: 20, caps: true, color: CHROME })
  b.collider([0, 0.38, 0], [1, 0.76, 1])
}

function hostelBed(b: Batch) {
  // Head at +z against the wall, long side along z.
  const white = '#efeeea'
  b.box('paint', [0, 0.23, 0], [0.92, 0.46, 1.98], { color: white, omit: 'yY' })
  b.box('paint', [0, 0.51, 0], [0.9, 0.14, 1.94], { color: '#fafaf8', omit: 'y' })
  b.box('paint', [0, 0.62, 0.72], [0.6, 0.09, 0.36], { rot: [-0.12, 0, 0], color: '#ffffff' })
  for (const x of [-1, 1]) for (const z of [-0.5, 0.5]) {
    b.box('paint', [x * 0.463, 0.24, z], [0.012, 0.36, 0.94], { color: '#f8f7f4' })
    b.box('paint', [x * 0.472, 0.38, z], [0.01, 0.02, 0.16], { color: '#9a9c9d' })
  }
  b.collider([0, 0.3, 0], [0.92, 0.6, 1.98])
}

function hostelDesk(b: Batch) {
  // Back at +z against the wall, with the wall cupboard, white board and orange strip above.
  const white = '#f4f3ef'
  b.box('paint', [0, 0.74, 0], [0.9, 0.03, 0.55], { color: white })
  for (const x of [-1, 1]) b.box('paint', [x * 0.435, 0.365, 0], [0.03, 0.73, 0.53], { color: white, omit: 'yY' })
  b.box('paint', [0.21, 0.66, -0.01], [0.42, 0.13, 0.5], { color: '#fbfaf7' })
  b.box('paint', [0.21, 0.66, -0.265], [0.14, 0.015, 0.012], { color: '#9a9c9d' })
  b.box('paint', [0, 0.96, 0.27], [0.86, 0.36, 0.012], { color: '#e6e6e4' })
  b.box('paint', [0, 1.27, 0.27], [0.86, 0.26, 0.014], { color: '#db5a14' })
  b.box('paint', [0, 1.72, 0.13], [0.9, 0.62, 0.29], { color: white })
  b.box('paint', [0, 1.62, -0.018], [0.012, 0.42, 0.008], { color: '#b9b9b5' })
  b.collider([0, 0.38, 0], [0.9, 0.76, 0.55])
}

function cupboard(b: Batch) {
  b.box('paint', [0, 1.05, 0], [0.95, 2.1, 0.58], { color: '#efeeea', omit: 'y' })
  for (const x of [-1, 1]) {
    b.box('paint', [x * 0.235, 1.07, -0.294], [0.455, 2, 0.014], { color: '#f8f7f3' })
    b.box('paint', [x * 0.05, 1.05, -0.31], [0.015, 0.22, 0.02], { color: '#8d9092' })
  }
  b.collider([0, 1.05, 0], [0.95, 2.1, 0.58])
}

function classDesk(b: Batch) {
  // Two-seat bench desk: the pupil faces -z, sitting at +z.
  b.box('plastic', [0, 0.75, -0.18], [1.2, 0.035, 0.45])
  b.box('plastic', [0, 0.45, 0.36], [1.15, 0.035, 0.3])
  b.box('plastic', [0, 0.72, 0.52], [1.15, 0.2, 0.025], { rot: [0.12, 0, 0] })
  b.box('paint', [0, 0.52, -0.36], [1.1, 0.32, 0.018], { color: '#dcdedf' })
  for (const x of [-1, 1]) {
    const c = '#8c9298'
    b.box('paint', [x * 0.54, 0.02, 0.08], [0.035, 0.035, 0.92], { color: c })
    b.box('paint', [x * 0.54, 0.38, -0.2], [0.035, 0.72, 0.035], { color: c, omit: 'yY' })
    b.box('paint', [x * 0.54, 0.23, 0.38], [0.035, 0.42, 0.035], { color: c, omit: 'yY' })
    b.box('paint', [x * 0.54, 0.58, 0.51], [0.03, 0.3, 0.03], { rot: [0.12, 0, 0], color: c })
  }
  b.collider([0, 0.38, -0.18], [1.2, 0.76, 0.45])
  b.collider([0, 0.24, 0.38], [1.15, 0.48, 0.32])
}

function lectureDesk(b: Batch) {
  // Long pale desk, 1.8 m, modesty panel towards -z.
  b.box('timber', [0, 0.745, 0], [1.8, 0.04, 0.45])
  b.box('timber', [0, 0.45, -0.19], [1.78, 0.52, 0.02])
  for (const x of [-0.86, 0.86]) b.box('timber', [x, 0.36, 0], [0.04, 0.73, 0.4], { omit: 'yY' })
  b.collider([0, 0.38, 0], [1.8, 0.76, 0.45])
}

/** Uv window onto one of the five rows of the book texture. */
const bookRow = (row: number, from: number): [number, number][] => [[from, 0.2 * row + 0.004], [from + 0.5, 0.2 * row + 0.004], [from + 0.5, 0.2 * row + 0.186], [from, 0.2 * row + 0.186]]

function libraryShelf(b: Batch) {
  // Double-sided bay, 0.95 m long along x, 0.6 deep, timber ends.
  const H = 2.05, W = 0.95, D = 0.56, metal = '#8b9196'
  for (const x of [-1, 1]) b.box('paint', [x * (W / 2 - 0.0125), H / 2, 0], [0.025, H, D + 0.04], { color: '#9a5a32', omit: 'y' })
  b.box('paint', [0, H - 0.015, 0], [W - 0.05, 0.03, D], { color: metal })
  b.box('paint', [0, H / 2, 0], [W - 0.05, H - 0.06, 0.02], { color: metal, omit: 'xXyY' })
  b.box('paint', [0, 0.05, 0], [W - 0.05, 0.1, D], { color: '#5f656a', omit: 'yxX' })
  const n = 5, gap = (H - 0.15) / n
  for (let i = 0; i < n; i++) {
    const y = 0.1 + i * gap
    if (i) b.box('paint', [0, y, 0], [W - 0.05, 0.02, D], { color: metal, omit: 'xX' })
    for (const s of [-1, 1]) {
      const z = s * (D / 2 - 0.05), a = (W / 2 - 0.03) * s, y0 = y + 0.01, y1 = y + gap - 0.05
      b.quad('books', [[-a, y0, z], [a, y0, z], [a, y1, z], [-a, y1, z]], { uv: bookRow(i, s > 0 ? 0.03 + i * 0.09 : 0.45 - i * 0.07) })
    }
  }
  b.collider([0, H / 2, 0], [W, H, D + 0.04])
}

function longDesk(b: Batch) {
  // Library desk, 3.2 m, lime dividers down the middle, two screens; readers on both sides.
  b.box('timber', [0, 0.735, 0], [3.2, 0.035, 1.3], { color: '#fff3de' })
  for (const x of [-1.5, 0, 1.5]) {
    beam(b, 'paint', [x, 0, -0.55], [x, 0.72, -0.4], 0.05, 0.05, { color: '#2b3036' })
    beam(b, 'paint', [x, 0, 0.55], [x, 0.72, 0.4], 0.05, 0.05, { color: '#2b3036' })
    b.box('paint', [x, 0.69, 0], [0.05, 0.05, 1.1], { color: '#2b3036' })
  }
  for (const x of [-1.05, 0, 1.05]) {
    b.box('paint', [x, 0.95, 0], [0.9, 0.4, 0.03], { color: '#2e3338' })
    b.box('paint', [x, 0.95, 0], [0.85, 0.35, 0.036], { color: '#cfd25f', omit: 'xXyY' })
  }
  for (const [x, s] of [[-1.05, -1], [1.05, 1]] as const) {
    b.box('paint', [x, 1.0, s * 0.2], [0.52, 0.31, 0.03], { color: '#101214' })
    b.box('paint', [x, 0.8, s * 0.2], [0.05, 0.12, 0.03], { color: '#101214' })
    b.box('paint', [x, 0.757, s * 0.2], [0.22, 0.01, 0.15], { color: '#101214' })
    b.box('paint', [x, 0.76, s * 0.42], [0.42, 0.015, 0.13], { color: '#1a1c1f' })
  }
  b.collider([0, 0.38, 0], [3.2, 0.76, 1.3])
}

function sofa(b: Batch) {
  b.box('fabric', [0, 0.28, 0], [1.6, 0.3, 0.75])
  b.box('fabric', [0, 0.56, 0.3], [1.6, 0.45, 0.18], { rot: [0.08, 0, 0] })
  for (const x of [-1, 1]) {
    b.box('fabric', [x * 0.79, 0.4, 0], [0.16, 0.46, 0.78])
    for (const z of [-0.3, 0.3]) b.box('paint', [x * 0.72, 0.065, z], [0.04, 0.13, 0.04], { color: CHROME })
  }
  b.box('paint', [0, 0.432, -0.08], [0.012, 0.012, 0.55], { color: '#77736b' })
  b.collider([0, 0.4, 0], [1.75, 0.8, 0.78])
}

function planter(b: Batch) {
  b.tube('concrete', [0, 0, 0], [0, 0.5, 0], 0.2, { r2: 0.28, seg: 14, color: '#e7e4dd' })
  b.tube('paint', [0, 0.44, 0], [0, 0.46, 0], 0.255, { seg: 14, caps: true, color: '#4a3b2c' })
  fronds(b, [0, 0.44, 0], 9, 0.8, 1.3, 1, rng(29), 0.5)
  b.collider([0, 0.25, 0], [0.45, 0.5, 0.45])
}

// ---------------------------------------------------------------- ceiling

function ceilingFan(b: Batch) {
  const white = '#e9e8e3'
  b.tube('paint', [0, -0.52, 0], [0, 0, 0], 0.012, { seg: 6, color: white })
  b.tube('paint', [0, -0.09, 0], [0, 0, 0], 0.035, { r2: 0.06, seg: 10, color: white })
  b.tube('paint', [0, -0.64, 0], [0, -0.52, 0], 0.09, { r2: 0.05, seg: 14, caps: true, color: white })
  for (let i = 0; i < 3; i++) b.at([0, -0.585, 0], (i * Math.PI * 2) / 3, () => b.box('fanBlade', [0.38, 0, 0], [0.54, 0.008, 0.125], { rot: [0.16, 0, 0], color: '#efeeea' }))
}

function tubeLight(b: Batch) {
  b.box('light', [0, -0.06, 0], [1.2, 0.045, 0.06], { omit: 'Y' })
  b.box('paint', [0, -0.025, 0], [1.24, 0.03, 0.08], { color: '#d9d9d5' })
}
function panelLight(b: Batch) {
  b.box('light', [0, -0.012, 0], [0.58, 0.02, 0.58], { omit: 'Y' })
}
function pendantDisc(b: Batch) {
  // Round acoustic disc, as over the library desks.
  b.tube('fabric', [0, -0.52, 0], [0, -0.46, 0], 0.6, { seg: 28, caps: true })
  for (let i = 0; i < 3; i++) b.tube('paint', [Math.cos(i * 2.1) * 0.4, -0.46, Math.sin(i * 2.1) * 0.4], [0, 0, 0], 0.004, { seg: 3, color: '#55585c' })
}

// ---------------------------------------------------------------- outdoors

/** Lamplight on the ground, `d` metres across. */
function pool(b: Batch, x: number, z: number, d: number) {
  const h = d / 2, y = 0.04
  b.quad('lampPool', [[x - h, y, z + h], [x + h, y, z + h], [x + h, y, z - h], [x - h, y, z - h]], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] })
}

function lampPost(b: Batch) {
  const grey = '#8f969b'
  b.tube('paint', [0, 0, 0], [0, 5, 0], 0.06, { r2: 0.035, seg: 8, color: grey })
  b.box('paint', [0, 0.05, 0], [0.35, 0.1, 0.35], { color: '#b9b4aa', omit: 'y' })
  b.tube('paint', [0, 4.95, 0], [0, 5.25, -0.75], 0.025, { seg: 6, color: grey })
  b.box('paint', [0, 5.27, -0.95], [0.2, 0.05, 0.55], { rot: [0.1, 0, 0], color: grey })
  b.box('lampGlow', [0, 5.237, -0.95], [0.16, 0.02, 0.46], { rot: [0.1, 0, 0], omit: 'Y' })
  pool(b, 0, -1.2, 13)
  b.collider([0, 1.2, 0], [0.14, 2.4, 0.14])
}
function bollard(b: Batch) {
  b.tube('paint', [0, 0, 0], [0, 0.8, 0], 0.06, { seg: 10, caps: true, color: '#3b4046' })
  b.tube('lampGlow', [0, 0.66, 0], [0, 0.74, 0], 0.063, { seg: 10 })
  pool(b, 0, 0, 3.4)
  b.collider([0, 0.4, 0], [0.12, 0.8, 0.12])
}
function bench(b: Batch) {
  for (const z of [-0.16, -0.04, 0.08]) b.box('timber', [0, 0.44, z], [1.6, 0.035, 0.1], { color: '#b98d5f' })
  for (const y of [0.6, 0.73, 0.86]) b.box('timber', [0, y, 0.16 + (y - 0.6) * 0.18], [1.6, 0.1, 0.03], { rot: [0.18, 0, 0], color: '#b98d5f' })
  for (const x of [-0.65, 0.65]) {
    b.box('paint', [x, 0.21, -0.14], [0.05, 0.42, 0.05], { color: '#33383d', omit: 'y' })
    beam(b, 'paint', [x, 0, 0.14], [x, 0.92, 0.2], 0.05, 0.05, { color: '#33383d' })
    b.box('paint', [x, 0.4, 0], [0.05, 0.05, 0.34], { color: '#33383d' })
  }
  b.collider([0, 0.23, -0.02], [1.6, 0.46, 0.36])
  b.collider([0, 0.68, 0.19], [1.6, 0.46, 0.08])
}
function bicycle(b: Batch) {
  const dark = '#1b1c1f', wheel = 0.33
  for (const z of [-0.52, 0.52]) {
    b.geometry('paint', new THREE.TorusGeometry(wheel, 0.018, 5, 22).rotateY(Math.PI / 2), [0, wheel + 0.018, z], { color: dark })
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 6, y = Math.cos(a) * wheel, d = Math.sin(a) * wheel, c = wheel + 0.018
      b.box('paint', [0, c, z], [0.004, 2 * wheel, 0.004], { rot: [Math.atan2(d, y), 0, 0], color: '#b9bdc1', omit: 'yY' })
    }
  }
  const hub = 0.348
  const pipe = (a: P3, c: P3, r = 0.016) => b.tube('gloss', a, c, r, { seg: 6 })
  pipe([0, 0.86, -0.36], [0, hub, -0.52], 0.013)
  pipe([0, 0.78, -0.34], [0, 0.3, 0.05])
  pipe([0, 0.82, -0.35], [0, 0.8, 0.17])
  pipe([0, 0.3, 0.05], [0, 0.88, 0.19])
  pipe([0, 0.3, 0.05], [0, hub, 0.52], 0.011)
  pipe([0, 0.78, 0.17], [0, hub, 0.52], 0.011)
  b.tube('paint', [0, 0.86, -0.36], [0, 1, -0.4], 0.014, { seg: 6, color: dark })
  b.tube('paint', [-0.27, 1.02, -0.36], [0.27, 1.02, -0.36], 0.013, { seg: 6, color: dark })
  b.box('paint', [0, 0.92, 0.2], [0.13, 0.05, 0.25], { color: dark })
  b.tube('paint', [-0.12, 0.3, 0.05], [0.12, 0.3, 0.05], 0.03, { seg: 8, caps: true, color: '#7e8388' })
  b.collider([0, 0.5, 0], [0.4, 1, 1.7])
}
function car(b: Batch) {
  const side = (pts: [number, number][], width: number, mat: MatKey, color?: Color, taper = 0) => {
    // Profile in z (length) and y, extruded across x.
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)))
    const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 3 })
    g.translate(0, 0, -width / 2).rotateY(-Math.PI / 2)
    if (taper) {
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - taper * Math.max(0, p.getY(i) - 0.85)))
    }
    g.computeVertexNormals()
    b.geometry(mat, g, [0, 0, 0], { color })
  }
  side([[-1.88, 0.3], [-1.92, 0.62], [-1.7, 0.8], [-0.95, 0.92], [1.6, 0.95], [1.88, 0.86], [1.9, 0.34]], 1.6, 'gloss')
  side([[-0.95, 0.92], [-0.3, 1.4], [1.05, 1.44], [1.65, 0.95]], 1.46, 'paint', '#1c2428', 0.32)
  side([[-0.24, 1.42], [-0.18, 1.47], [1.0, 1.5], [1.08, 1.45]], 1.16, 'gloss')
  for (const x of [-1, 1]) {
    for (const z of [-1.2, 1.22]) {
      b.tube('paint', [x * 0.68, 0.31, z], [x * 0.87, 0.31, z], 0.31, { seg: 16, caps: true, color: '#17181a' })
      b.tube('paint', [x * 0.87, 0.31, z], [x * 0.885, 0.31, z], 0.19, { seg: 10, caps: true, color: '#b7bbbf' })
    }
    b.box('light', [x * 0.62, 0.68, -1.9], [0.32, 0.1, 0.12])
    b.box('paint', [x * 0.66, 0.74, 1.92], [0.26, 0.13, 0.06], { color: '#a01218' })
    b.box('gloss', [x * 0.92, 0.98, -0.62], [0.16, 0.11, 0.08])
  }
  b.box('paint', [0, 0.45, -1.96], [1.1, 0.16, 0.05], { color: '#1a1c1e' })
  b.box('paint', [0, 0.5, 1.955], [0.5, 0.12, 0.02], { color: '#f2f2ee' })
  b.collider([0, 0.72, 0], [1.72, 1.44, 3.85])
}
function solarPanel(b: Batch) {
  // 1.0 x 1.7 m module tilted 22 degrees: low edge and glass towards -z.
  const a = 0.38, w = 1, l = 1.7, y = 0.2 + (Math.sin(a) * l) / 2
  b.at([0, y, 0], [-a, 0, 0], () => {
    b.quad('solar', [[w / 2, 0.02, -l / 2], [-w / 2, 0.02, -l / 2], [-w / 2, 0.02, l / 2], [w / 2, 0.02, l / 2]], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]] })
    b.box('paint', [0, 0, 0], [w, 0.035, l], { color: '#aab0b6', omit: 'Y' })
  })
  for (const x of [-0.4, 0.4]) {
    b.box('paint', [x, 0.1, -0.72], [0.04, 0.2, 0.04], { color: '#8d9398' })
    b.box('paint', [x, 0.1 + (Math.sin(a) * l) / 2 - 0.02, 0.72], [0.04, 0.2 + Math.sin(a) * l, 0.04], { color: '#8d9398' })
  }
}
function dustbin(b: Batch) {
  b.tube('plastic', [0, 0, 0], [0, 0.8, 0], 0.2, { r2: 0.25, seg: 14 })
  b.tube('paint', [0, 0.8, 0], [0, 0.87, 0], 0.265, { r2: 0.2, seg: 14, caps: true, color: '#2c3033' })
  b.collider([0, 0.43, 0], [0.44, 0.86, 0.44])
}

const DEFS = {
  /** Round, dense shade tree, about 7 m. */
  neem: { build: neem, tint: 'foliage', solid: true },
  /** Flat, feathery crown, about 5.5 m tall and 6 m wide. */
  gulmohar: { build: (b: Batch) => gulmohar(b, false), tint: 'foliage', solid: true },
  /** The same in orange flower. */
  gulmoharBloom: { build: (b: Batch) => gulmohar(b, true), tint: 'foliage', solid: true },
  cassiaBloom: { build: cassiaBloom, tint: 'foliage', solid: true },
  /** Tall narrow column, about 7.5 m, for avenues. */
  ashoka: { build: ashoka, tint: 'foliage', solid: true },
  /** Young tree, about 3.4 m, for Alumni Avenue and park beds. */
  sapling: { build: sapling, tint: 'foliage', solid: false },
  /** Single-trunk palm, about 7 m. */
  palm: { build: palm, tint: 'foliage', solid: true },
  /** Trunkless courtyard palm, about 1.8 m. */
  shrubPalm: { build: shrubPalm, tint: 'foliage', solid: false },
  bush: { build: (b: Batch) => bush(b), tint: 'foliage', solid: false },
  bushYellow: { build: (b: Batch) => bush(b, '#f2c521'), tint: 'foliage', solid: false },
  bushWhite: { build: (b: Batch) => bush(b, '#f7f4ec'), tint: 'foliage', solid: false },
  bushPink: { build: (b: Batch) => bush(b, '#e03a82'), tint: 'foliage', solid: false },
  bushCoral: { build: (b: Batch) => bush(b, '#f05c2b'), tint: 'foliage', solid: false },
  bushPurple: { build: (b: Batch) => bush(b, '#9858d6'), tint: 'foliage', solid: false },
  /** Potted palm for indoors. */
  planter: { build: planter, solid: true },

  lampPost: { build: lampPost, solid: true },
  bollard: { build: bollard, solid: true },
  bench: { build: bench, solid: true },
  bicycle: { build: bicycle, tint: 'gloss', color: '#b3262e', solid: true },
  /** Hatchback, 3.85 x 1.72 m. */
  car: { build: car, tint: 'gloss', color: '#e9eaec', solid: true },
  /** One tilted 1 x 1.7 m module. The glass faces -z: use r = Math.PI to face south. */
  solarPanel: { build: solarPanel, solid: false },
  dustbin: { build: dustbin, tint: 'plastic', color: '#2f7d4a', solid: true },

  /** 1.8 x 0.75 m; put two end to end for the long mess rows. */
  messTable: { build: messTable, solid: true },
  roundTable: { build: roundTable, solid: true },
  /** Cut-out back; alternate '#d3202b' and '#f2701d'. */
  messChair: { build: messChair, tint: 'plastic', color: '#d3202b', solid: false, plain: true },
  /** Common-room shell with wooden legs; red, yellow or green. */
  shellChair: { build: shellChair, tint: 'plastic', color: '#3aa648', solid: false },
  /** Swivel tub armchair, cream by default. */
  tubChair: { build: tubChair, tint: 'fabric', color: '#e6dfd0', solid: true },
  sofa: { build: sofa, tint: 'fabric', color: '#e6dfd0', solid: true },
  libraryChair: { build: libraryChair, tint: 'fabric', color: '#b5121f', solid: false },
  /** Office chair on castors. */
  wheeledChair: { build: wheeledChair, tint: 'fabric', color: '#b5121f', solid: false },
  /** 0.6 m wide, seat tipped up. Space rows 0.95 m or more. */
  auditoriumSeat: { build: auditoriumSeat, solid: false },
  /** 0.92 x 1.98 m, long side along z, pillow at +z. */
  hostelBed: { build: hostelBed, solid: true },
  /** Desk with wall cupboard and orange strip; back at +z against the wall. */
  hostelDesk: { build: hostelDesk, solid: true },
  /** Two-door wardrobe, back at +z. */
  cupboard: { build: cupboard, solid: true },
  /** Two-seat classroom bench desk, red tops; pupils face -z. */
  classDesk: { build: classDesk, tint: 'plastic', color: '#c8202c', solid: true },
  /** 1.8 m pale timber desk for tiered rooms. */
  lectureDesk: { build: lectureDesk, tint: 'timber', solid: true },
  /** Double-sided bay, 0.95 m along x and 0.6 m deep. */
  libraryShelf: { build: libraryShelf, solid: true },
  /** 3.2 x 1.3 m with lime dividers and screens. Chairs go at z = -0.95 (r = Math.PI) and z = +0.95 (r = 0). */
  longDesk: { build: longDesk, solid: true },

  /** Hangs 0.64 m below its position; blades spin. */
  ceilingFan: { build: ceilingFan, solid: false },
  /** 1.2 m along x, just under its position. */
  tubeLight: { build: tubeLight, solid: false },
  /** 0.6 m square recessed panel. */
  panelLight: { build: panelLight, solid: false },
  /** Round acoustic disc, 1.2 m, hung 0.5 m down. */
  pendantDisc: { build: pendantDisc, tint: 'fabric', color: '#a9c23a', solid: false },
} satisfies Record<string, PropDef>

/** Every prop the kit can place. */
export type PropKind = keyof typeof DEFS
export const PROP_KINDS = Object.keys(DEFS) as PropKind[]
export const propDef = (kind: PropKind): PropDef => DEFS[kind]

const built = new Map<string, Batch>()
/** The prototype batch for a prop, made once. Read its colliders and triangles; do not add to it. `plainly` asks for its form for a distance. */
export function propBatch(kind: PropKind, plainly = false): Batch {
  const id = plainly ? `${kind} plain` : kind
  let b = built.get(id)
  if (!b) {
    b = new Batch()
    simple = plainly
    try { DEFS[kind].build(b) } finally { simple = false }
    built.set(id, b)
  }
  return b
}

/**
 * Bakes a single prop into a batch: no extra draw calls beyond its materials.
 * Better than <Props> for one-offs. The tint is the prop's default colour unless given.
 */
export function putProp(b: Batch, kind: PropKind, p: P3, r = 0, o: { color?: Color; collide?: boolean } = {}): void {
  const def = propDef(kind)
  const from = b.colliders.length
  b.at(p, r, () => b.tinting(def.tint, o.color ?? def.color, () => def.build(b)))
  if (!(o.collide ?? def.solid)) b.colliders.length = from
}
