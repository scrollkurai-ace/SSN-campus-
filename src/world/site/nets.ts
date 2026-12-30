import * as THREE from 'three'
import { makeCanvas } from '../../kit/textures'
import type { P3 } from '../../types'

/** All wire and string mesh on the site (court fences, goals, cricket nets) in one draw call. */
export class Nets {
  private pos: number[] = []
  private uv: number[] = []
  private col: number[] = []
  private idx: number[] = []
  private c = new THREE.Color()

  /** A flat panel: corners round the edge. `mesh` is the opening size in metres. */
  panel(corners: readonly [P3, P3, P3, P3], color: string, mesh = 0.1): this {
    const [a, b, , d] = corners, base = this.pos.length / 3, k = 1 / (mesh * CELLS)
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * k, h = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) * k
    this.c.set(color)
    corners.forEach((p, i) => {
      this.pos.push(...p)
      this.uv.push(i === 1 || i === 2 ? w : 0, i > 1 ? h : 0)
      this.col.push(this.c.r, this.c.g, this.c.b)
    })
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    return this
  }
  /** Upright panel between two ground points. */
  fence(a: readonly [number, number], b: readonly [number, number], y0: number, y1: number, color: string, mesh?: number): this {
    return this.panel([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], color, mesh)
  }
  get triangles() { return this.idx.length / 3 }
  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    // Lit as if facing up, so both sides of a net look the same.
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setIndex(this.idx)
    g.computeBoundingSphere()
    return g
  }
}

const CELLS = 8
export function netMaterial(): THREE.Material {
  const S = 256, [, g] = makeCanvas(S, S), step = S / CELLS
  g.clearRect(0, 0, S, S)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 3
  for (let i = 0; i < CELLS; i++) {
    const p = (i + 0.5) * step
    g.beginPath()
    g.moveTo(p, 0)
    g.lineTo(p, S)
    g.moveTo(0, p)
    g.lineTo(S, p)
    g.stroke()
  }
  // Colour without alpha would bleed dark into the smaller mip levels, so paint white under the clear parts.
  const image = g.getImageData(0, 0, S, S)
  for (let i = 0; i < image.data.length; i += 4) image.data[i] = image.data[i + 1] = image.data[i + 2] = 255
  const map = new THREE.DataTexture(image.data, S, S)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.magFilter = THREE.LinearFilter
  map.anisotropy = 4
  map.colorSpace = THREE.SRGBColorSpace
  map.needsUpdate = true
  return new THREE.MeshLambertMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })
}
