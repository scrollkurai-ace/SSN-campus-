/**
 * React side of the kit: turning batches into meshes and colliders, instancing props,
 * and the few parts that move or carry text.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import * as THREE from 'three'
import type { P3 } from '../types'
import { Batch, type BoxCollider } from './batch'
import { getMaterial, kitUniforms, matInfo, type MatKey } from './materials'
import { FRAME, windowUnit } from './parts'
import { propBatch, propDef, type PropKind } from './props'
import { makeCanvas } from './textures'

/** Keeps wind, fans, water and the flag moving. Kit components that animate already call it; harmless to repeat. */
export function useKitClock(): void {
  useFrame((s) => {
    kitUniforms.uTime.value = s.clock.elapsedTime
  })
}

/** Put one of these in the scene if you use animated materials outside kit components. */
export function KitClock(): null {
  useKitClock()
  return null
}

/**
 * Many fixed cuboids on one rigid body, created directly in Rapier (no React node per collider).
 * Follows its parents' position and rotation at mount; parents must not be scaled or moved later.
 */
export function Colliders({ list, friction = 0.8 }: { list: readonly BoxCollider[]; friction?: number }) {
  const ref = useRef<THREE.Group>(null)
  const { world, rapier } = useRapier()
  useEffect(() => {
    if (!list.length) return
    const g = ref.current!
    g.updateWorldMatrix(true, false)
    const t = new THREE.Vector3(), q = new THREE.Quaternion()
    g.matrixWorld.decompose(t, q, new THREE.Vector3())
    const body = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(t.x, t.y, t.z).setRotation(q))
    for (const c of list) {
      const d = rapier.ColliderDesc.cuboid(...c.h).setTranslation(...c.p).setFriction(friction)
      if (c.q) d.setRotation({ x: c.q[0], y: c.q[1], z: c.q[2], w: c.q[3] })
      world.createCollider(d, body)
    }
    const { handle } = body
    return () => {
      const live = world.getRigidBody(handle)
      if (live) world.removeRigidBody(live)
    }
  }, [list, world, rapier, friction])
  return <group ref={ref} />
}

export interface PlacedProps {
  position?: P3
  /** A heading about y, or an Euler triple. */
  rotation?: number | P3
}
const euler = (r: number | P3 | undefined): P3 => (typeof r === 'number' ? [0, r, 0] : (r ?? [0, 0, 0]))

/** Shows a finished Batch: one mesh per material, plus its colliders. */
export function BatchMesh({ batch, collide = true, castShadow = true, position, rotation }: PlacedProps & {
  batch: Batch
  collide?: boolean
  /** Turn off for interiors: the shell already blocks the sun. */
  castShadow?: boolean
}) {
  const meshes = useMemo(() => batch.toMeshes(), [batch])
  useEffect(() => () => meshes.forEach((m) => m.geometry.dispose()), [meshes])
  useLayoutEffect(() => {
    for (const m of meshes) m.castShadow = castShadow && matInfo(m.name as MatKey).cast && m.geometry.userData.casting !== 0
  }, [meshes, castShadow])
  return (
    <group position={position} rotation={euler(rotation)} dispose={null}>
      {meshes.map((m) => <primitive key={m.uuid} object={m} />)}
      {collide && batch.colliders.length > 0 && <Colliders list={batch.colliders} />}
    </group>
  )
}

/**
 * Builds a batch once and shows it. `build` runs again only when something in `deps` changes.
 * @example <KitBatch build={(b) => { slab(b, {...}); wall(b, {...}) }} />
 */
export function KitBatch({ build, deps = [], ...rest }: PlacedProps & {
  build: (b: Batch) => void
  deps?: readonly unknown[]
  collide?: boolean
  castShadow?: boolean
}) {
  const batch = useMemo(() => {
    const b = new Batch()
    build(b)
    return b
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return <BatchMesh batch={batch} {...rest} />
}

export interface PropItem {
  /** Where its base stands (or its ceiling point, for hanging items). */
  p: P3
  /** Heading: 0 faces -z. */
  r?: number
  /** Uniform scale. Default 1. */
  s?: number
  /** Tint for the prop's coloured part. */
  color?: THREE.ColorRepresentation
}

/** Leaves out what was built with `Batch.quiet`, window bars mostly: under a pixel wide from a hundred metres. */
export function skipFine(root: THREE.Object3D, skip: boolean) {
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined, casting: number | undefined = g?.userData.casting
    if (!casting) return
    // Remembered, because drawing the shadows sets the range too.
    g!.userData.skip = skip
    g!.setDrawRange(0, skip ? casting : Infinity)
  })
}

/** Chairs and the like are drawn simply beyond this, metres; nobody can tell from there. */
const PLAIN_FROM = 9
const eye = new THREE.Vector3(), spot = new THREE.Vector3(), one = new THREE.Matrix4(), hue = new THREE.Color()

interface Kept { all: THREE.InstancedMesh; matrices: Float32Array; colors: Float32Array | null }
/** Moves the instances a test accepts into a mesh, from its full list. */
function sift({ all, matrices, colors }: Kept, count: number, keep: (i: number) => boolean) {
  let n = 0
  for (let i = 0; i < count; i++) if (keep(i)) {
    all.setMatrixAt(n, one.fromArray(matrices, i * 16))
    if (colors) all.setColorAt(n, hue.fromArray(colors, i * 3))
    n++
  }
  all.count = n
  all.visible = n > 0
  all.instanceMatrix.needsUpdate = true
  if (all.instanceColor) all.instanceColor.needsUpdate = true
}

/**
 * Any number of one prop in one to three draw calls.
 * Keep `items` stable (module constant or useMemo): a new array rebuilds the instances.
 * Trees and furniture are solid by default, loose chairs are not; override with `collide`.
 */
export function Props({ kind, items, collide, castShadow = true, position, rotation }: PlacedProps & {
  kind: PropKind
  items: readonly PropItem[]
  collide?: boolean
  castShadow?: boolean
}) {
  useKitClock()
  const root = useRef<THREE.Group>(null)
  const def = propDef(kind), solid = collide ?? def.solid
  const { meshes, close, plain } = useMemo(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0)
    const make = (simple: boolean) => propParts(kind, simple).map(({ key, geometry }): Kept => {
      const mesh = new THREE.InstancedMesh(geometry, getMaterial(key, geometry.hasAttribute('color')), items.length)
      items.forEach((it, i) => {
        const s = it.s ?? 1
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...it.p), q.setFromAxisAngle(up, it.r ?? 0), new THREE.Vector3(s, s, s)))
        if (key === def.tint) mesh.setColorAt(i, c.set(it.color ?? def.color ?? '#ffffff'))
      })
      mesh.computeBoundingSphere()
      mesh.name = key
      mesh.receiveShadow = matInfo(key).receive
      mesh.matrixAutoUpdate = false
      return { all: mesh, matrices: mesh.instanceMatrix.array.slice() as Float32Array, colors: (mesh.instanceColor?.array.slice() as Float32Array) ?? null }
    })
    const close = make(false), plain = def.plain && items.length > 12 ? make(true) : []
    return { close, plain, meshes: [...close, ...plain].map((k) => k.all) }
  }, [kind, items, def])
  useEffect(() => () => meshes.forEach((m) => m.dispose()), [meshes])
  useLayoutEffect(() => {
    for (const m of meshes) m.castShadow = castShadow && matInfo(m.name as MatKey).cast
  }, [meshes, castShadow])
  const last = useRef({ x: Infinity, y: 0, z: 0 }).current
  useEffect(() => { last.x = Infinity }, [plain, last])
  useFrame(({ camera }) => {
    if (!plain.length || !root.current) return
    eye.setFromMatrixPosition(camera.matrixWorld)
    root.current.worldToLocal(eye)
    // Again only after a few steps.
    if (Math.hypot(eye.x - last.x, eye.y - last.y, eye.z - last.z) < 1.2) return
    last.x = eye.x; last.y = eye.y; last.z = eye.z
    const near = (i: number) => spot.set(...items[i].p).distanceToSquared(eye) < PLAIN_FROM * PLAIN_FROM
    for (const k of close) sift(k, items.length, near)
    for (const k of plain) sift(k, items.length, (i) => !near(i))
  })
  const colliders = useMemo(() => (solid ? propColliders(kind, items) : []), [solid, kind, items])
  return (
    <group ref={root} position={position} rotation={euler(rotation)} dispose={null}>
      {meshes.map((m) => <primitive key={m.uuid} object={m} />)}
      {colliders.length > 0 && <Colliders list={colliders} />}
    </group>
  )
}

const parts = new Map<string, { key: MatKey; geometry: THREE.BufferGeometry }[]>()
/** Prototype geometries, shared by every <Props> of a kind for the life of the page. */
function propParts(kind: PropKind, simple: boolean) {
  const id = simple ? `${kind} plain` : kind
  let p = parts.get(id)
  if (!p) {
    const b = propBatch(kind, simple)
    p = b.materials.map((key) => ({ key, geometry: b.toGeometry(key)! }))
    parts.set(id, p)
  }
  return p
}

/** The colliders of a set of props, in their parent's frame. */
export function propColliders(kind: PropKind, items: readonly PropItem[]): BoxCollider[] {
  const up = new THREE.Vector3(0, 1, 0), own = propBatch(kind).colliders
  return items.flatMap(({ p, r = 0, s = 1 }) => {
    const q = new THREE.Quaternion().setFromAxisAngle(up, r)
    return own.map((c): BoxCollider => {
      const at = new THREE.Vector3(...c.p).multiplyScalar(s).applyQuaternion(q)
      const cq = c.q ? q.clone().multiply(new THREE.Quaternion(...c.q)) : q
      return { p: [at.x + p[0], at.y + p[1], at.z + p[2]], h: [c.h[0] * s, c.h[1] * s, c.h[2] * s], q: [cq.x, cq.y, cq.z, cq.w] }
    })
  })
}

// ---------------------------------------------------------------- door

export interface DoorProps {
  /** Middle of the doorway at floor level. */
  p: P3
  /** Heading of the wall's outer side, as returned by wall() and placeFacade(). */
  ry?: number
  /** Opening size. Defaults 1.2 x 2.2. Two leaves from 1.6 m wide. */
  width?: number
  height?: number
  /** 'slide' (default) or 'swing' (leaves turn inwards, away from the outer side). */
  motion?: 'slide' | 'swing'
  look?: 'glass' | 'wood' | 'steel'
  color?: THREE.ColorRepresentation
  /** Never opens, and is solid. */
  locked?: boolean
  /** How near a walker must be. Default 1.9 m from the door plane. */
  reach?: number
  onOpen?: () => void
}

/**
 * A door that opens for whoever walks up: any dynamic or kinematic body, or the camera itself.
 * Moving leaves have no collider, so nobody is ever trapped or shoved.
 */
export function Door({ p, ry = 0, width = 1.2, height = 2.2, motion = 'slide', look = 'glass', color, locked = false, reach = 1.9, onOpen }: DoorProps) {
  const { world, rapier } = useRapier()
  const leaves = width >= 1.6 ? 2 : 1, lw = width / leaves
  const refs = useRef<(THREE.Group | null)[]>([])
  const root = useRef<THREE.Group>(null)
  const state = useRef({ open: 0, want: false, wait: Math.random() * 0.15, ready: false })
  const probe = useMemo(() => ({
    pos: new THREE.Vector3(), q: new THREE.Quaternion(), inv: new THREE.Quaternion(), eye: new THREE.Vector3(),
    half: new THREE.Vector3(width / 2 + 0.35, 1, reach),
    shape: new rapier.Cuboid(width / 2 + 0.35, 1, reach),
    found: false,
    hit: (): boolean => false,
  }), [rapier, width, reach])
  const leaf = useMemo(() => {
    const b = new Batch(), h = height - 0.05
    if (look === 'glass') {
      windowUnit(b, [0, h / 2, 0], lw - 0.02, h, { cols: 1, clear: true, color: color ?? FRAME, frame: 0.07 })
      b.box('paint', [0, 0.12, 0], [lw - 0.16, 0.12, 0.07], { color: color ?? FRAME, omit: 'xX' })
    } else {
      b.box('paint', [0, h / 2, 0], [lw - 0.02, h, 0.05], { color: color ?? (look === 'wood' ? '#6b4a33' : '#59626a') })
      if (look === 'steel') b.box('paint', [0, h * 0.7, 0], [lw * 0.3, h * 0.2, 0.056], { color: '#8fb0b2', omit: 'xXyY' })
    }
    for (const s of [-1, 1]) b.box('chrome', [lw * 0.38, 1, s * 0.055], [0.03, 0.45, 0.04])
    return b
  }, [lw, height, look, color])

  useFrame(({ camera }, dt) => {
    const s = state.current, g = root.current
    if (locked || !g) return
    if (!s.ready) {
      g.updateWorldMatrix(true, false)
      g.matrixWorld.decompose(probe.pos, probe.q, probe.eye)
      probe.pos.y += 1.05
      probe.inv.copy(probe.q).invert()
      probe.hit = () => {
        probe.found = true
        return false
      }
      s.ready = true
    }
    if ((s.wait -= dt) <= 0) {
      s.wait = 0.12
      const e = probe.eye.copy(camera.position).sub(probe.pos)
      let near = false
      if (e.lengthSq() < 3600) {
        e.applyQuaternion(probe.inv)
        near = Math.abs(e.x) < probe.half.x && Math.abs(e.y) < 1.4 && Math.abs(e.z) < probe.half.z
        if (!near) {
          probe.found = false
          world.intersectionsWithShape(probe.pos, probe.q, probe.shape, probe.hit, rapier.QueryFilterFlags.EXCLUDE_FIXED | rapier.QueryFilterFlags.EXCLUDE_SENSORS)
          near = probe.found
        }
      }
      if (near && !s.want) onOpen?.()
      s.want = near
    }
    const goal = s.want ? 1 : 0
    if (s.open === goal) return
    const step = Math.min(dt, 0.1) * 2.6
    s.open = goal ? Math.min(1, s.open + step) : Math.max(0, s.open - step)
    const k = s.open * s.open * (3 - 2 * s.open)
    for (let i = 0; i < leaves; i++) {
      const l = refs.current[i]
      if (!l) continue
      // One leaf moves left; a pair parts from the middle.
      const side = i === 0 ? -1 : 1
      if (motion === 'slide') l.position.x = side * (((leaves - 1) * lw) / 2 + k * (lw - 0.06))
      else l.rotation.y = -side * k * 1.5
    }
  })

  const solid = useMemo<BoxCollider[]>(() => [{ p: [0, height / 2, 0], h: [width / 2, height / 2, 0.04] }], [width, height])
  return (
    <group ref={root} position={p} rotation={[0, ry, 0]}>
      {Array.from({ length: leaves }, (_, i) => {
        const side = i === 0 ? -1 : 1, x = ((leaves - 1) * lw * side) / 2, flip = i === 1 ? Math.PI : 0
        // Swinging leaves hang from the outer jamb: the group sits on the hinge.
        const hinge = motion === 'swing' ? x + (side * lw) / 2 : x
        return (
          <group key={i} ref={(g) => void (refs.current[i] = g)} position={[hinge, 0, motion === 'slide' ? -0.05 : 0]}>
            <group position={[x - hinge, 0, 0]} rotation={[0, flip, 0]}>
              <BatchMesh batch={leaf} collide={false} />
            </group>
          </group>
        )
      })}
      {locked && <Colliders list={solid} />}
    </group>
  )
}

// ---------------------------------------------------------------- flag

/** Flagpole with the waving national flag. `height` in metres; the flag is a third of it wide. */
export function Flagpole({ position, height = 18, rotation }: PlacedProps & { height?: number }) {
  useKitClock()
  const w = Math.min(6, height / 3), h = (w * 2) / 3
  const flag = useMemo(() => new THREE.PlaneGeometry(w, h, 28, 12).translate(w / 2, 0, 0), [w, h])
  useEffect(() => () => flag.dispose(), [flag])
  return (
    <group position={position} rotation={euler(rotation)}>
      <KitBatch
        deps={[height]}
        build={(b) => {
          b.box('granite', [0, 0.15, 0], [1.8, 0.3, 1.8], { omit: 'y', collide: true })
          b.box('granite', [0, 0.4, 0], [1.1, 0.2, 1.1], { omit: 'y', collide: true })
          b.tube('paint', [0, 0.5, 0], [0, height, 0], 0.11, { r2: 0.055, seg: 12, color: '#eceeef' })
          b.geometry('paint', new THREE.SphereGeometry(0.12, 12, 8), [0, height + 0.08, 0], { color: '#c9a24b' })
          b.collider([0, 1.5, 0], [0.22, 2.4, 0.22])
        }}
      />
      <mesh geometry={flag} material={getMaterial('flag')} position={[0.09, height - h / 2 - 0.25, 0]} castShadow />
    </group>
  )
}

// ---------------------------------------------------------------- text

export interface TextStyle {
  /** One string per line. Any script the browser has a font for, including Devanagari. */
  lines: readonly string[]
  /** Texture shape: panel width / height. */
  aspect: number
  color?: string
  /** CSS colour, or 'transparent'. */
  background?: string
  align?: 'left' | 'center'
  /** Later lines relative to the first. Default 0.55. */
  subScale?: number
  weight?: number
  /** Thin border in the text colour. */
  border?: boolean
  /** Draw an arrow after the text. */
  arrow?: 'left' | 'right' | 'up'
}

/** Draws text to a texture sized to fit. The caller disposes it. */
export function textTexture(o: TextStyle): THREE.CanvasTexture {
  const { lines, aspect, color = '#ffffff', background = '#c3202f', align = 'center', subScale = 0.55, weight = 700, border = false, arrow } = o
  const W = aspect >= 1 ? 1024 : Math.max(128, Math.round(1024 * aspect)), H = Math.max(64, Math.round(W / aspect))
  const [c, g] = makeCanvas(W, H)
  if (background !== 'transparent') {
    g.fillStyle = background
    g.fillRect(0, 0, W, H)
  }
  g.fillStyle = g.strokeStyle = color
  const pad = Math.min(W, H) * 0.12, side = arrow ? Math.min(W * 0.22, H * 0.5) : 0
  if (border) {
    g.lineWidth = Math.max(2, Math.min(W, H) * 0.015)
    g.strokeRect(pad * 0.4, pad * 0.4, W - pad * 0.8, H - pad * 0.8)
  }
  const font = (px: number) => `${weight} ${px}px "Segoe UI", "Helvetica Neue", "Noto Sans Devanagari", "Kohinoor Devanagari", Arial, sans-serif`
  const rel = lines.map((_, i) => (i ? subScale : 1)), sum = rel.reduce((a, k) => a + k * 1.25, 0)
  let px = (H - pad * 2) / sum
  lines.forEach((t, i) => {
    g.font = font(100 * rel[i])
    const w = g.measureText(t).width
    if (w > 0) px = Math.min(px, ((W - pad * 2 - side) / w) * 100)
  })
  g.textBaseline = 'middle'
  g.textAlign = align
  const left = arrow === 'left' ? side : 0
  let y = H / 2 - (px * sum) / 2
  lines.forEach((t, i) => {
    const lh = px * rel[i] * 1.25
    g.font = font(px * rel[i])
    g.fillText(t, align === 'left' ? pad + left : left + (W - side) / 2, y + lh / 2)
    y += lh
  })
  if (arrow) {
    const s = side * 0.32
    g.translate(arrow === 'left' ? pad + side * 0.35 : W - pad - side * 0.35, H / 2)
    g.rotate({ right: 0, left: Math.PI, up: -Math.PI / 2 }[arrow])
    g.lineWidth = s * 0.35
    g.lineCap = g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(-s, 0)
    g.lineTo(s, 0)
    g.moveTo(s * 0.25, -s * 0.7)
    g.lineTo(s, 0)
    g.lineTo(s * 0.25, s * 0.7)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

export interface SignboardProps extends PlacedProps, Omit<TextStyle, 'aspect'> {
  /** Panel size in metres. */
  width: number
  height: number
  /** 'wall' (default) hangs flat with its centre at `position`; 'posts' and 'totem' stand on the ground there. */
  mount?: 'wall' | 'posts' | 'totem' | 'hanging'
  /** Height of the panel's lower edge for 'posts'. Default 0.9. */
  lift?: number
  /** Glow, 0 to 1, for lit signs. Default 0. */
  glow?: number
  /** Repeat the text on the back. Default true for freestanding signs. */
  twoSided?: boolean
  children?: ReactNode
}

/** A sign with your own text on local +z. Use it for wayfinding only: never the official logo. */
export function Signboard({ position, rotation, width, height, mount = 'wall', lift = 0.9, glow = 0, twoSided = mount !== 'wall', lines, color, background = '#c3202f', align, subScale, weight, border, arrow, children }: SignboardProps) {
  const text = lines.join('\n'), clear = background === 'transparent'
  const material = useMemo(() => {
    const map = textTexture({ lines: text.split('\n'), aspect: width / height, color, background, align, subScale, weight, border, arrow })
    return new THREE.MeshStandardMaterial({
      map, roughness: 0.6, transparent: clear, alphaTest: clear ? 0.05 : 0,
      emissive: '#ffffff', emissiveMap: glow > 0 ? map : null, emissiveIntensity: glow,
    })
  }, [text, width, height, color, background, clear, align, subScale, weight, border, arrow, glow])
  useEffect(() => () => {
    material.map?.dispose()
    material.dispose()
  }, [material])
  const cy = mount === 'posts' ? lift + height / 2 : mount === 'totem' ? height / 2 : 0
  const depth = mount === 'totem' ? 0.18 : 0.04
  return (
    <group position={position} rotation={euler(rotation)}>
      {!(clear && mount === 'wall') && (
        <KitBatch
          deps={[width, height, mount, lift, background, depth, cy]}
          build={(b) => {
            const tint = clear ? '#dddddd' : background
            b.box('paint', [0, cy, 0], [width, height, depth], { color: tint, collide: mount === 'totem' })
            if (mount === 'posts') for (const s of [-1, 1]) b.box('paint', [s * (width / 2 - 0.08), (lift + height) / 2, -0.05], [0.06, lift + height, 0.06], { color: '#4a5056', collide: true })
            if (mount === 'hanging') for (const s of [-1, 1]) b.box('paint', [s * width * 0.4, height / 2 + 0.2, 0], [0.012, 0.4, 0.012], { color: '#4a5056' })
          }}
        />
      )}
      <mesh position={[0, cy, depth / 2 + 0.006]} material={material}>
        <planeGeometry args={[width * 0.985, height * 0.985]} />
      </mesh>
      {twoSided && (
        <mesh position={[0, cy, -depth / 2 - 0.006]} rotation={[0, Math.PI, 0]} material={material}>
          <planeGeometry args={[width * 0.985, height * 0.985]} />
        </mesh>
      )}
      {children}
    </group>
  )
}
