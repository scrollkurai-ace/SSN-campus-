/**
 * Batch: declare any number of boxes, panes, tubes and geometries, get one mesh per material.
 * Pure data and three.js maths: no DOM, no React, no physics world, so it runs in unit tests.
 */
import * as THREE from 'three'
import type { P3 } from '../types'
import { JALI_SOLID, JALI_TILE } from './textures'
import { getMaterial, matInfo, type MatKey } from './materials'

/** Box faces: lower case is the negative side, upper case the positive side. */
export type Face = 'x' | 'X' | 'y' | 'Y' | 'z' | 'Z'

/** A fixed cuboid collider. `h` are half extents, `q` a quaternion (identity if absent). */
export interface BoxCollider {
  p: P3
  h: P3
  q?: [x: number, y: number, z: number, w: number]
}

export interface PlaceOpts {
  /** Euler XYZ rotation in radians about the shape's own centre. */
  rot?: P3
  /** Multiplies the material's colour. Use freely: tints share one draw call per material. */
  color?: THREE.ColorRepresentation
}
export interface BoxOpts extends PlaceOpts {
  /** Also add a matching solid collider. */
  collide?: boolean
  /** Faces to leave out, e.g. 'y' for a hidden underside or 'yzZ'. */
  omit?: string
  /** Different material on some faces, e.g. { z: 'plaster' } for a painted inner side. */
  faces?: Partial<Record<Face, MatKey>>
}
export interface GeoOpts extends PlaceOpts {
  scale?: number | P3
  /** 'metric' projects metre UVs per triangle; 'keep' uses the geometry's own. Default follows the material. */
  uv?: 'metric' | 'keep'
}

interface Buffers { pos: number[]; nor: number[]; uv: number[]; col: number[]; idx: number[]; quiet: number[]; tinted: boolean }

const FACES: readonly [f: Face, n: P3, u: P3, v: P3][] = [
  ['X', [1, 0, 0], [0, 0, -1], [0, 1, 0]],
  ['x', [-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  ['Y', [0, 1, 0], [1, 0, 0], [0, 0, -1]],
  ['y', [0, -1, 0], [1, 0, 0], [0, 0, 1]],
  ['Z', [0, 0, 1], [1, 0, 0], [0, 1, 0]],
  ['z', [0, 0, -1], [-1, 0, 0], [0, 1, 0]],
]

const v = new THREE.Vector3()
const n = new THREE.Vector3()
const c = new THREE.Color()
const IDENT = new THREE.Quaternion()

export class Batch {
  /** Solid cuboids gathered so far, in the batch's root frame. */
  readonly colliders: BoxCollider[] = []
  private readonly bufs = new Map<MatKey, Buffers>()
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private panes = 0
  private wash?: { mat: MatKey; color: THREE.Color }
  private hushed = false

  /**
   * Runs `build` with everything it adds moved to `p` and turned by `rot`
   * (a heading about y in radians, or an Euler triple). Calls nest.
   */
  at(p: P3, rot: number | P3, build: () => void): this {
    const m0 = this.m.clone(), q0 = this.q.clone()
    const q = quat(typeof rot === 'number' ? [0, rot, 0] : rot)
    this.m.multiply(new THREE.Matrix4().compose(v.set(...p), q, new THREE.Vector3(1, 1, 1)))
    this.q.multiply(q)
    build()
    this.m.copy(m0)
    this.q.copy(q0)
    return this
  }

  /** Runs `build` with everything it adds left out of shadows, for detail so fine that its shadow is never missed. */
  quiet(build: () => void): this {
    const before = this.hushed
    this.hushed = true
    build()
    this.hushed = before
    return this
  }

  /** Runs `build` with every use of `mat` multiplied by `color`, on top of any colour given there. */
  tinting(mat: MatKey | undefined, color: THREE.ColorRepresentation | undefined, build: () => void): this {
    const before = this.wash
    this.wash = mat && color !== undefined ? { mat, color: new THREE.Color(color) } : undefined
    build()
    this.wash = before
    return this
  }

  /** Axis-aligned (or `rot`-ated) box by centre and full size, in metres. */
  box(mat: MatKey, p: P3, size: P3, o: BoxOpts = {}): this {
    const q = o.rot ? quat(o.rot) : IDENT
    // The centre seen from the box's own axes keeps textures continuous between neighbouring boxes.
    const own = new THREE.Vector3(...p).applyQuaternion(q.clone().invert())
    const [hx, hy, hz] = [size[0] / 2, size[1] / 2, size[2] / 2]
    for (const [f, nn, uu, vv] of FACES) {
      if (o.omit?.includes(f)) continue
      const key = o.faces?.[f] ?? mat
      const color = this.washed(key, o.color)
      const b = this.buf(key, color)
      const info = matInfo(key)
      const hu = Math.abs(uu[0] * hx + uu[1] * hy + uu[2] * hz), hv = Math.abs(vv[0] * hx + vv[1] * hy + vv[2] * hz)
      const id = info.uv === 'pane' ? this.panes++ : 0
      const base = b.pos.length / 3
      n.set(...nn).applyQuaternion(q).applyQuaternion(this.q)
      for (const [su, sv] of CORNERS) {
        const lx = nn[0] * hx + uu[0] * hu * su + vv[0] * hv * sv
        const ly = nn[1] * hy + uu[1] * hu * su + vv[1] * hv * sv
        const lz = nn[2] * hz + uu[2] * hu * su + vv[2] * hv * sv
        v.set(lx, ly, lz).applyQuaternion(q)
        v.x += p[0]; v.y += p[1]; v.z += p[2]
        v.applyMatrix4(this.m)
        b.pos.push(v.x, v.y, v.z)
        b.nor.push(n.x, n.y, n.z)
        if (info.uv === 'metric') {
          const wx = own.x + lx, wy = own.y + ly, wz = own.z + lz
          b.uv.push(wx * uu[0] + wy * uu[1] + wz * uu[2], wx * vv[0] + wy * vv[1] + wz * vv[2])
        } else if (info.uv === 'hub') b.uv.push(this.m.elements[12], this.m.elements[14])
        else b.uv.push(id + (su > 0 ? 0.999 : 0.001), sv > 0 ? 1 : 0)
      }
      this.list(b).push(base, base + 1, base + 2, base, base + 2, base + 3)
      this.tint(b, color, 4)
    }
    if (o.collide) this.collider(p, size, o.rot)
    return this
  }

  /**
   * Four corners, anticlockwise seen from the front: bottom-left, bottom-right, top-right, top-left.
   * `uv` gives a [u, v] per corner; otherwise metres along the first edge and up from it.
   */
  quad(mat: MatKey, corners: readonly [P3, P3, P3, P3], o: { color?: THREE.ColorRepresentation; uv?: readonly (readonly [number, number])[] } = {}): this {
    const color = this.washed(mat, o.color)
    const b = this.buf(mat, color)
    const [A, B, C, D] = corners.map((p) => new THREE.Vector3(...p))
    const e1 = B.clone().sub(A), e2 = D.clone().sub(A)
    // From the diagonals, so a quad collapsed to a triangle still gets a normal.
    const nn = C.clone().sub(A).cross(D.clone().sub(B)).normalize().applyQuaternion(this.q)
    const eu = e1.clone().normalize(), ev = new THREE.Vector3().crossVectors(e1, e2).cross(e1).normalize()
    const base = b.pos.length / 3
    const id = matInfo(mat).uv === 'pane' ? this.panes++ : -1
    corners.forEach((p, i) => {
      v.set(...p)
      if (matInfo(mat).uv === 'hub') b.uv.push(this.m.elements[12], this.m.elements[14])
      else if (o.uv) b.uv.push(...o.uv[i])
      else if (id >= 0) b.uv.push(id + (CORNERS[i][0] > 0 ? 0.999 : 0.001), CORNERS[i][1] > 0 ? 1 : 0)
      else b.uv.push(v.dot(eu), v.dot(ev))
      v.applyMatrix4(this.m)
      b.pos.push(v.x, v.y, v.z)
      b.nor.push(nn.x, nn.y, nn.z)
    })
    this.list(b).push(base, base + 1, base + 2, base, base + 2, base + 3)
    this.tint(b, color, 4)
    return this
  }

  /** Upright flat panel facing local +z, by centre. Each one is a separate window for the glass material. */
  pane(mat: MatKey, p: P3, w: number, h: number, o: { color?: THREE.ColorRepresentation } = {}): this {
    const [x, y, z] = p, a = w / 2, b = h / 2
    return this.quad(mat, [[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z]], o)
  }

  /** Jali panel facing local +z, by centre: whole rosettes fitted to the size, a solid rim and a hint of depth. */
  jali(p: P3, w: number, h: number, o: { rim?: number; depth?: number; color?: THREE.ColorRepresentation } = {}): this {
    const { rim = 0.07, depth = 0.06, color } = o
    const [x, y, z] = p, iw = w - rim * 2, ih = h - rim * 2
    const nu = Math.max(1, Math.round((iw / JALI_TILE) * 2)) / 2, nv = Math.max(1, Math.round((ih / JALI_TILE) * 2)) / 2
    const U = nu * JALI_TILE, V = nv * JALI_TILE
    const uv = [[0, 0], [U, 0], [U, V], [0, V]] as const
    const face = (dz: number, tint?: THREE.ColorRepresentation) => this.quad('jali', [
      [x - iw / 2, y - ih / 2, z + dz], [x + iw / 2, y - ih / 2, z + dz], [x + iw / 2, y + ih / 2, z + dz], [x - iw / 2, y + ih / 2, z + dz],
    ], { uv, color: tint })
    face(0, color)
    if (depth > 0) face(-depth, new THREE.Color(color ?? '#ffffff').multiplyScalar(0.45))
    const solid = [JALI_SOLID[0] * JALI_TILE, JALI_SOLID[1] * JALI_TILE] as const
    const bar = (cx: number, cy: number, bw: number, bh: number, omit: string) => {
      const b = this.buf('jali', color), from = b.uv.length
      this.box('jali', [cx, cy, z - depth / 2 + 0.005], [bw, bh, depth + 0.02], { omit, color })
      for (let i = from; i < b.uv.length; i += 2) [b.uv[i], b.uv[i + 1]] = solid
    }
    if (rim > 0) {
      bar(x, y + h / 2 - rim / 2, w, rim, 'z')
      bar(x, y - h / 2 + rim / 2, w, rim, 'z')
      bar(x - w / 2 + rim / 2, y, rim, ih, 'zyY')
      bar(x + w / 2 - rim / 2, y, rim, ih, 'zyY')
    }
    return this
  }

  /** Round bar or pipe between two points. `r2` tapers the far end; `caps` closes the ends. */
  tube(mat: MatKey, a: P3, b: P3, r: number, o: { r2?: number; seg?: number; caps?: boolean; color?: THREE.ColorRepresentation } = {}): this {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length()
    if (len < 1e-6) return this
    const g = new THREE.CylinderGeometry(o.r2 ?? r, r, len, o.seg ?? 6, 1, !o.caps)
    const uv = g.getAttribute('uv')
    if (matInfo(mat).uv === 'metric') for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.PI * 2 * r, uv.getY(i) * len)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
    const mid = A.addScaledVector(d, len / 2)
    return this.geometry(mat, g, [mid.x, mid.y, mid.z], { color: o.color, uv: 'keep' })
  }

  /** Any BufferGeometry (indexed or not). The geometry is copied, so you may reuse or drop it. */
  geometry(mat: MatKey, geo: THREE.BufferGeometry, p: P3 = [0, 0, 0], o: GeoOpts = {}): this {
    const hub = matInfo(mat).uv === 'hub'
    const mode = o.uv ?? (matInfo(mat).uv === 'metric' ? 'metric' : 'keep')
    const g = mode === 'metric' && geo.index ? geo.toNonIndexed() : geo
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    const color = this.washed(mat, o.color)
    const b = this.buf(mat, color)
    const base = b.pos.length / 3
    const s = typeof o.scale === 'number' ? new THREE.Vector3(o.scale, o.scale, o.scale) : new THREE.Vector3(...(o.scale ?? [1, 1, 1]))
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...p), quat(o.rot ?? [0, 0, 0]), s)
    const full = this.m.clone().multiply(local)
    const nm = new THREE.Matrix3().getNormalMatrix(full), nl = new THREE.Matrix3().getNormalMatrix(local)
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal'), uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined
    const face = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize()
      b.nor.push(n.x, n.y, n.z)
      if (hub) b.uv.push(this.m.elements[12], this.m.elements[14])
      else if (mode === 'metric') {
        if (i % 3 === 0) {
          face.set(0, 0, 0)
          for (let k = i; k < i + 3 && k < pos.count; k++) face.add(n.fromBufferAttribute(nor, k))
          face.applyMatrix3(nl)
        }
        v.fromBufferAttribute(pos, i).applyMatrix4(local)
        const ax = Math.abs(face.x), ay = Math.abs(face.y), az = Math.abs(face.z)
        if (ay >= ax && ay >= az) b.uv.push(v.x, face.y > 0 ? -v.z : v.z)
        else if (ax > az) b.uv.push(face.x > 0 ? -v.z : v.z, v.y)
        else b.uv.push(face.z > 0 ? v.x : -v.x, v.y)
      } else b.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0)
      v.fromBufferAttribute(pos, i).applyMatrix4(full)
      b.pos.push(v.x, v.y, v.z)
    }
    const flip = full.determinant() < 0
    const count = g.index ? g.index.count : pos.count, out = this.list(b)
    for (let i = 0; i < count; i += 3) {
      const t = [i, i + 1, i + 2].map((k) => base + (g.index ? g.index.getX(k) : k))
      out.push(t[0], flip ? t[2] : t[1], flip ? t[1] : t[2])
    }
    this.tint(b, color, pos.count)
    return this
  }

  /** An invisible solid cuboid: centre and full size. */
  collider(p: P3, size: P3, rot?: P3): this {
    v.set(...p).applyMatrix4(this.m)
    const q = this.q.clone()
    if (rot) q.multiply(quat(rot))
    const out: BoxCollider = { p: [v.x, v.y, v.z], h: [size[0] / 2, size[1] / 2, size[2] / 2] }
    if (Math.abs(q.w) < 1 - 1e-9) out.q = [q.x, q.y, q.z, q.w]
    this.colliders.push(out)
    return this
  }

  /** Materials used so far; each costs one draw call. */
  get materials(): MatKey[] {
    return [...this.bufs.keys()]
  }

  /** Triangles gathered so far. */
  get triangles(): number {
    let t = 0
    for (const b of this.bufs.values()) t += (b.idx.length + b.quiet.length) / 3
    return t
  }

  /** Merged geometry for one material, or undefined if it was not used. What casts no shadow comes last, from `userData.casting` on. */
  toGeometry(key: MatKey): THREE.BufferGeometry | undefined {
    const b = this.bufs.get(key)
    if (!b || b.idx.length + b.quiet.length === 0) return undefined
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2))
    if (b.tinted) g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3))
    g.setIndex(b.quiet.length ? b.idx.concat(b.quiet) : b.idx)
    if (b.quiet.length) g.userData.casting = b.idx.length
    g.computeBoundingSphere()
    return g
  }

  /** One mesh per material with the right shared material and shadow flags. Dispose the geometries yourself. */
  toMeshes(): THREE.Mesh[] {
    return this.materials.flatMap((key) => {
      const g = this.toGeometry(key)
      if (!g) return []
      const mesh = new THREE.Mesh(g, getMaterial(key, g.hasAttribute('color')))
      const info = matInfo(key)
      mesh.name = key
      const casting: number | undefined = g.userData.casting
      mesh.castShadow = info.cast && casting !== 0
      if (casting) {
        mesh.onBeforeShadow = () => g.setDrawRange(0, casting)
        mesh.onAfterShadow = () => g.setDrawRange(0, g.userData.skip ? casting : Infinity)
      }
      mesh.receiveShadow = info.receive
      mesh.matrixAutoUpdate = false
      return [mesh]
    })
  }

  private washed(key: MatKey, color?: THREE.ColorRepresentation): THREE.ColorRepresentation | undefined {
    if (this.wash?.mat !== key) return color
    return color === undefined ? this.wash.color : new THREE.Color(color).multiply(this.wash.color)
  }

  private buf(key: MatKey, color?: THREE.ColorRepresentation): Buffers {
    let b = this.bufs.get(key)
    if (!b) this.bufs.set(key, (b = { pos: [], nor: [], uv: [], col: [], idx: [], quiet: [], tinted: false }))
    if (color !== undefined && !b.tinted) {
      b.tinted = true
      for (let i = 0; i < b.pos.length; i++) b.col.push(1)
    }
    return b
  }

  private list(b: Buffers): number[] {
    return this.hushed ? b.quiet : b.idx
  }

  private tint(b: Buffers, color: THREE.ColorRepresentation | undefined, count: number) {
    if (!b.tinted) return
    c.set(color ?? '#ffffff')
    for (let i = 0; i < count; i++) b.col.push(c.r, c.g, c.b)
  }
}

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const
const quat = (r: P3) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...r))

/** A box geometry whose UVs are in metres, for hand-made meshes that use kit materials. */
export function metricBox(w: number, h: number, d: number): THREE.BufferGeometry {
  return new Batch().box('plaster', [0, 0, 0], [w, h, d]).toGeometry('plaster')!
}
