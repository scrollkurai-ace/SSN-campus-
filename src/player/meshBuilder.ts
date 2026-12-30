import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three'

/** One horizontal cross-section. `bone2`/`mix` blend toward a second bone for smooth joints. */
export interface Ring {
  y: number
  rx: number
  rz: number
  x?: number
  z?: number
  slot?: number
  bone?: number
  bone2?: number
  mix?: number
}

interface LoftOptions {
  segments: number
  /** 2 is an ellipse; higher is boxier. */
  power?: number
  matrix?: Matrix4
}

const v = new Vector3()
const a = new Vector3()
const b = new Vector3()

/** Collects simple parts into one indexed geometry with a colour slot per vertex. */
export class MeshBuilder {
  private position: number[] = []
  private index: number[] = []
  private bones: number[] = []
  private weights: number[] = []
  private slots: number[] = []

  private vertex(r: Ring, x: number, z: number, matrix?: Matrix4) {
    v.set((r.x ?? 0) + x, r.y, (r.z ?? 0) + z)
    if (matrix) v.applyMatrix4(matrix)
    this.position.push(v.x, v.y, v.z)
    this.slots.push(r.slot ?? 0)
    this.bones.push(r.bone ?? 0, r.bone2 ?? 0, 0, 0)
    this.weights.push(1 - (r.mix ?? 0), r.mix ?? 0, 0, 0)
    return this.slots.length - 1
  }

  /** Skins a closed shape over rings listed from bottom to top. */
  loft(rings: Ring[], { segments, power = 2, matrix }: LoftOptions) {
    const start = this.slots.length
    for (const r of rings) {
      for (let i = 0; i < segments; i++) {
        const t = (i / segments) * Math.PI * 2
        const c = Math.cos(t)
        const s = Math.sin(t)
        const e = 2 / power
        this.vertex(r, Math.sign(c) * Math.abs(c) ** e * r.rx, Math.sign(s) * Math.abs(s) ** e * r.rz, matrix)
      }
    }
    for (let k = 0; k < rings.length - 1; k++) {
      for (let i = 0; i < segments; i++) {
        const j = (i + 1) % segments
        const p = start + k * segments
        const q = p + segments
        this.index.push(p + i, q + i, p + j, p + j, q + i, q + j)
      }
    }
    const last = start + (rings.length - 1) * segments
    const low = this.vertex(rings[0], 0, 0, matrix)
    const high = this.vertex(rings[rings.length - 1], 0, 0, matrix)
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % segments
      this.index.push(low, start + i, start + j, high, last + j, last + i)
    }
    return this
  }

  /** An ellipsoid, or its top part when `from` is above -1. */
  ellipsoid(
    centre: [number, number, number], radius: [number, number, number], part: Omit<Ring, 'y' | 'rx' | 'rz' | 'x' | 'z'>,
    options: LoftOptions & { rows: number; from?: number },
  ) {
    const rings: Ring[] = []
    const lowest = Math.asin(options.from ?? -1)
    for (let i = 0; i <= options.rows; i++) {
      const t = lowest + (i / options.rows) * (Math.PI / 2 - lowest)
      const flat = Math.max(Math.cos(t), 0.02)
      rings.push({
        ...part, x: centre[0], z: centre[2], y: centre[1] + Math.sin(t) * radius[1], rx: flat * radius[0], rz: flat * radius[2],
      })
    }
    return this.loft(rings, options)
  }

  /** A straight round tube between two points. */
  tube(from: [number, number, number], to: [number, number, number], radius: number, slot: number, segments = 7) {
    a.set(...from)
    b.set(...to)
    const length = a.distanceTo(b)
    const matrix = new Matrix4()
    const dir = b.clone().sub(a).normalize()
    const side = Math.abs(dir.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0).cross(dir).normalize()
    matrix.makeBasis(side, dir, side.clone().cross(dir)).setPosition(a)
    return this.loft([{ y: 0, rx: radius, rz: radius, slot }, { y: length, rx: radius, rz: radius, slot }], { segments, matrix })
  }

  /** A ring standing upright with its axle along x. */
  wheel(centre: [number, number, number], radius: number, thickness: number, slot: number, segments: number, sides = 6) {
    const start = this.slots.length
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) * Math.PI * 2
      for (let k = 0; k < sides; k++) {
        const u = (k / sides) * Math.PI * 2
        const r = radius + Math.cos(u) * thickness
        this.vertex({ y: centre[1] + Math.cos(t) * r, rx: 0, rz: 0, slot }, centre[0] + Math.sin(u) * thickness, centre[2] + Math.sin(t) * r)
      }
    }
    for (let i = 0; i < segments; i++) {
      const p = start + i * sides
      const q = start + ((i + 1) % segments) * sides
      for (let k = 0; k < sides; k++) {
        const j = (k + 1) % sides
        this.index.push(p + k, q + k, p + j, p + j, q + k, q + j)
      }
    }
    return this
  }

  build(skinned: boolean): { geometry: BufferGeometry; slots: Uint8Array } {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3))
    geometry.setIndex(this.index)
    geometry.computeVertexNormals()
    if (skinned) {
      geometry.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(this.bones), 4))
      geometry.setAttribute('skinWeight', new BufferAttribute(new Float32Array(this.weights), 4))
    }
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(this.position.length), 3))
    return { geometry, slots: new Uint8Array(this.slots) }
  }
}
