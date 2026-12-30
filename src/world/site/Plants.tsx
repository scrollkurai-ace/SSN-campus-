import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Colliders, getMaterial, matInfo, propBatch, propColliders, propDef, useKitClock, type MatKey, type PropItem, type PropKind } from '../../kit'
import type { Items } from './planting'

interface Source { key: MatKey; g: THREE.BufferGeometry; tint: boolean }
const sources = new Map<string, Source[]>()
function sourceOf(kind: PropKind, plain: boolean): Source[] {
  const id = plain ? `${kind} plain` : kind
  let s = sources.get(id)
  if (!s) {
    const b = propBatch(kind, plain)
    s = b.materials.map((key) => {
      const g = b.toGeometry(key)!, index = g.index!
      // Blossom is hundreds of tiny cubes; from standing height two in five look the same.
      if (key === 'paint') g.setIndex(Array.from(index.array).slice(0, Math.floor((index.count * 0.4) / 30) * 30))
      return { key, g, tint: propDef(kind).tint === key }
    })
    sources.set(id, s)
  }
  return s
}

/** Too low for their shadow to be worth a second drawing. */
const LOW: ReadonlySet<PropKind> = new Set<PropKind>(['bush', 'bushYellow', 'bushWhite', 'shrubPalm'])

interface Baked { key: MatKey; g: THREE.BufferGeometry; tall: number; all: number }
/** One baked geometry per material from a mixed set of props, around `origin`. */
function bake(list: readonly [PropKind, PropItem][], origin: readonly [number, number], plain: boolean): Baked[] {
  const jobs = new Map<MatKey, { src: Source; item: PropItem; kind: PropKind }[]>()
  for (const [kind, item] of list) for (const src of sourceOf(kind, plain)) {
    const j = jobs.get(src.key)
    if (j) j.push({ src, item, kind })
    else jobs.set(src.key, [{ src, item, kind }])
  }
  const c = new THREE.Color()
  return [...jobs].map(([key, parts]) => {
    // Trees first, so the shadow pass can stop where the shrubs begin.
    parts.sort((a, b) => Number(LOW.has(a.kind)) - Number(LOW.has(b.kind)))
    const tall = parts.reduce((t, { kind, src }) => t + (LOW.has(kind) ? 0 : src.g.index!.count), 0)
    let nv = 0, ni = 0
    for (const { src } of parts) {
      nv += src.g.getAttribute('position').count
      ni += src.g.index!.count
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), idx = new Uint32Array(ni)
    let at = 0, ai = 0
    for (const { src: { g, tint }, item, kind } of parts) {
      const P = g.getAttribute('position'), N = g.getAttribute('normal'), U = g.getAttribute('uv'), C = g.getAttribute('color'), I = g.index!, s = item.s ?? 1
      c.set(tint ? (item.color ?? propDef(kind).color ?? '#ffffff') : '#ffffff')
      // Plain arrays and a turn about the upright axis: this runs for every leaf on campus.
      const p = P.array, n = N.array, u = U.array, w = C?.array, cos = Math.cos(item.r ?? 0), sin = Math.sin(item.r ?? 0), ox = item.p[0] - origin[0], oz = item.p[2] - origin[1]
      for (let i = 0; i < P.count; i++) {
        const k = (at + i) * 3, j = i * 3, x = p[j] * s, z = p[j + 2] * s, nx = n[j], nz = n[j + 2]
        pos[k] = x * cos + z * sin + ox
        pos[k + 1] = p[j + 1] * s + item.p[1]
        pos[k + 2] = z * cos - x * sin + oz
        nor[k] = nx * cos + nz * sin
        nor[k + 1] = n[j + 1]
        nor[k + 2] = nz * cos - nx * sin
        uv[(at + i) * 2] = u[i * 2]
        uv[(at + i) * 2 + 1] = u[i * 2 + 1]
        col[k] = c.r * (w ? w[j] : 1)
        col[k + 1] = c.g * (w ? w[j + 1] : 1)
        col[k + 2] = c.b * (w ? w[j + 2] : 1)
      }
      const from = I.array
      for (let i = 0; i < I.count; i++) idx[ai + i] = from[i] + at
      at += P.count
      ai += I.count
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(new THREE.BufferAttribute(idx, 1))
    g.computeBoundingSphere()
    return { key, g, tall, all: ni }
  })
}

interface Cell { origin: [number, number]; list: [PropKind, PropItem][]; lo: [number, number]; hi: [number, number] }
/** The plants of one area, close up and from a distance. */
interface Patch { mesh: THREE.Mesh; full: Baked | null; plain: Baked; cell: Cell }

/** Leaves thin out beyond this many metres from an area, and fill in again a little nearer. */
const PLAIN_FROM = 24, SLACK = 5

function patches(cell: Cell, shadows: boolean, always: boolean): Patch[] {
  const full = always ? [] : bake(cell.list, cell.origin, false)
  return bake(cell.list, cell.origin, true).map((plain) => {
    const own = full.find((f) => f.key === plain.key) ?? null, mesh = new THREE.Mesh(plain.g, getMaterial(plain.key, true))
    mesh.name = `plants ${plain.key}`
    // Blossom is too small for its shadow to be missed.
    mesh.castShadow = shadows && plain.key === 'foliage' && plain.tall > 0
    const now = () => (mesh.geometry === own?.g ? own : plain)
    if (plain.tall < plain.all) {
      mesh.onBeforeShadow = () => mesh.geometry.setDrawRange(0, now().tall)
      mesh.onAfterShadow = () => mesh.geometry.setDrawRange(0, Infinity)
    }
    mesh.receiveShadow = matInfo(plain.key).receive
    mesh.position.set(cell.origin[0], 0, cell.origin[1])
    mesh.updateMatrix()
    mesh.matrixAutoUpdate = false
    return { mesh, full: own, plain, cell }
  })
}

/**
 * Trees and shrubs of every kind, baked by area: one draw call for all leaves of an area, dropped as soon as the
 * area is out of view. Far fewer calls than one instanced mesh per kind.
 */
export function Plants({ items, cell = [100, 100], shadows = true, collide = true, distant = false }: {
  items: Items
  cell?: [number, number]
  shadows?: boolean
  collide?: boolean
  /** Only ever seen from far off. */
  distant?: boolean
}) {
  useKitClock()
  const { all, colliders } = useMemo(() => {
    const cells = new Map<string, Cell>(), kinds = Object.entries(items) as [PropKind, PropItem[]][]
    for (const [kind, list] of kinds) for (const item of list) {
      const [x, , z] = item.p, i = Math.floor(x / cell[0]), j = Math.floor(z / cell[1]), key = `${i},${j}`
      let c = cells.get(key)
      if (!c) cells.set(key, (c = { origin: [(i + 0.5) * cell[0], (j + 0.5) * cell[1]], list: [], lo: [x, z], hi: [x, z] }))
      c.list.push([kind, item])
      c.lo[0] = Math.min(c.lo[0], x); c.lo[1] = Math.min(c.lo[1], z)
      c.hi[0] = Math.max(c.hi[0], x); c.hi[1] = Math.max(c.hi[1], z)
    }
    return {
      all: [...cells.values()].flatMap((c) => patches(c, shadows, distant)),
      colliders: collide ? kinds.flatMap(([kind, list]) => (propDef(kind).solid ? propColliders(kind, list) : [])) : [],
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])
  useEffect(() => () => all.forEach((p) => {
    p.full?.g.dispose()
    p.plain.g.dispose()
  }), [all])
  useFrame(({ camera }) => {
    const x = camera.matrixWorld.elements[12], z = camera.matrixWorld.elements[14]
    for (let i = 0; i < all.length; i++) {
      const { mesh, full, plain, cell: { lo, hi } } = all[i]
      if (!full) continue
      const d = Math.hypot(Math.max(lo[0] - x, 0, x - hi[0]), Math.max(lo[1] - z, 0, z - hi[1])), was = mesh.geometry === full.g
      if (was ? d > PLAIN_FROM + SLACK : d < PLAIN_FROM) mesh.geometry = was ? plain.g : full.g
    }
  })
  return (
    <group dispose={null}>
      {all.map(({ mesh }) => <primitive key={mesh.uuid} object={mesh} />)}
      <Colliders list={colliders} />
    </group>
  )
}
