import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GANAPATHY_TEMPLE_ANCHOR } from '../../data/ssnMapLayout'
import { ringTempleBell } from '../../env/audio'
import { toast } from '../../game/session'
import { Batch, BatchMesh, Colliders, kitUniforms, rng, type BoxCollider } from '../../kit'
import { makeCanvas } from '../../kit/textures'
import { useInteractable } from '../../player'

const CREAM = '#efe5d3'
const SANDSTONE = '#d6be9a'
const TERRACOTTA = '#a44a38'
const SANCTUM_STONE = '#735c46'
const GOLD = '#d99b26'
const BRIGHT_GOLD = '#f2bf48'
const BRASS = '#c99322'
const IDOL_STONE = '#63584d'
const SAFFRON = '#df7914'
const IVORY = '#f3ebd8'
const KUMKUM = '#c81e1e'
const VIBHUTI = '#f6f2e9'
const MANGO_GREEN = '#2f6d2c'

const FLOOR_Y = 0.72

/** Procedural carved temple sandstone/granite block texture for the inner Garbhagriha walls. */
function makeSanctumWallTexture(): THREE.CanvasTexture {
  const [canvas, g] = makeCanvas(512, 512)
  g.fillStyle = SANCTUM_STONE
  g.fillRect(0, 0, 512, 512)
  const r = rng(4242)
  const rows = 8
  const rh = 512 / rows
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : 64
    for (let x = -64; x < 576; x += 128) {
      const shade = 0.88 + r() * 0.22
      const R = Math.round(115 * shade)
      const G = Math.round(92 * shade)
      const B = Math.round(70 * shade)
      g.fillStyle = `rgb(${R},${G},${B})`
      g.fillRect(x + offset + 2, row * rh + 2, 124, rh - 4)
      // Subtle chiselled stone speckles
      for (let s = 0; s < 18; s++) {
        g.fillStyle = r() > 0.5 ? 'rgba(255,232,196,0.08)' : 'rgba(42,30,18,0.12)'
        g.fillRect(x + offset + 4 + r() * 116, row * rh + 4 + r() * (rh - 8), 2 + r() * 4, 2 + r() * 3)
      }
    }
    // Mortar line
    g.fillStyle = 'rgba(54,40,28,0.55)'
    g.fillRect(0, row * rh, 512, 3)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2, 1.4)
  return tex
}

/** Soft radial glow texture for lamp flames, sanctum aura, and incense motes. */
function makeGlowTexture(inner: string, mid: string): THREE.CanvasTexture {
  const [canvas, g] = makeCanvas(128, 128)
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62)
  grad.addColorStop(0, inner)
  grad.addColorStop(0.32, mid)
  grad.addColorStop(0.7, 'rgba(255,168,54,0.14)')
  grad.addColorStop(1, 'rgba(255,150,40,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/** Tapered sculpted trunk curve built from smoothly interpolated overlapping spheres for organic shaping. */
function addSculptedTrunk(pushStone: (geo: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]) => void, b: Batch) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.86, -1.66),
    new THREE.Vector3(0.01, 2.66, -1.49),
    new THREE.Vector3(-0.02, 2.45, -1.46),
    new THREE.Vector3(-0.11, 2.31, -1.49),
    new THREE.Vector3(-0.20, 2.34, -1.53),
    new THREE.Vector3(-0.18, 2.43, -1.53),
  ])
  const steps = 16
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const p = curve.getPoint(t)
    const rad = THREE.MathUtils.lerp(0.135, 0.058, Math.pow(t, 0.8))
    pushStone(new THREE.SphereGeometry(rad, 10, 8), [p.x, p.y, p.z])
  }
  // Tiny golden modak nestled safely at the left-curved trunk tip.
  b.geometry('paint', new THREE.SphereGeometry(0.052, 8, 8).scale(1, 1.15, 1), [-0.15, 2.42, -1.48], { color: '#f6d479' })
}

/** Broad sculpted fan-shaped elephant ear. */
function makeEarGeometry(side: -1 | 1): THREE.ExtrudeGeometry {
  const s = new THREE.Shape()
  s.moveTo(0, 0.19)
  s.bezierCurveTo(side * 0.22, 0.31, side * 0.39, 0.18, side * 0.38, -0.02)
  s.bezierCurveTo(side * 0.37, -0.22, side * 0.20, -0.32, side * 0.04, -0.22)
  s.quadraticCurveTo(-side * 0.03, -0.04, 0, 0.19)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 })
  g.translate(0, 0, -0.028)
  g.computeVertexNormals()
  return g
}

/** Authentic traditional brass Kuthuvilakku lathe profile. */
function makeKuthuvilakkuGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.23, 0.04),
    new THREE.Vector2(0.16, 0.08),
    new THREE.Vector2(0.11, 0.13),
    new THREE.Vector2(0.052, 0.19),
    new THREE.Vector2(0.048, 0.36),
    new THREE.Vector2(0.075, 0.42),
    new THREE.Vector2(0.042, 0.48),
    new THREE.Vector2(0.040, 0.68),
    new THREE.Vector2(0.072, 0.74),
    new THREE.Vector2(0.040, 0.80),
    new THREE.Vector2(0.044, 0.94),
    new THREE.Vector2(0.18, 1.00), // wide 5-spout agal oil tray
    new THREE.Vector2(0.20, 1.04),
    new THREE.Vector2(0.15, 1.06),
    new THREE.Vector2(0.04, 1.03),
    new THREE.Vector2(0.05, 1.12), // peacock annam finial base
    new THREE.Vector2(0.022, 1.24),
    new THREE.Vector2(0.001, 1.30),
  ]
  const g = new THREE.LatheGeometry(pts, 16)
  g.computeVertexNormals()
  return g
}

/**
 * Serene South Indian Sri Ganapathy Temple (`[422, -45]`), facing south (`+Z`):
 * - Grounded stepped sandstone plinth (`y = -0.20..0.72 m`) with exact Rapier colliders on every
 *   `0.18 m` riser tier and 4-step entrance staircase (zero sinking, smooth autostep walking!).
 * - Sculpted seated Lord Ganapathy (Vinayagar) in Lalitasana on a carved lotus Padma Peetham:
 *   warm carved temple stone (`#5c5249`), left-curving tapered trunk, broad ears, ivory tusks,
 *   Vibhuti & Kumkum tilak, saffron silk dhoti, Yagnopaveetham, 4 arms (Pasha/Ankusha/Abhaya/Modak),
 *   tiered golden Kireedam, fresh marigold & jasmine garland, and ornate flamed Prabhavali arch.
 * - Warm chiselled Garbhagriha sandstone walls (zero pitch-black wall!), mango-leaf & marigold toranams,
 *   two tiered brass Kuthuvilakku lamps with flickering golden flames, rising golden incense motes,
 *   and a resonant swinging brass bell that pulses a warm blessing aura on `E`.
 */
export function GanapathyTemple() {
  const bellPivotRef = useRef<THREE.Group>(null)
  const bellState = useRef({ angle: 0, vel: 0 })
  const blessPulseRef = useRef(0)
  const lampLightRef = useRef<THREE.PointLight>(null)
  const auraSpriteRef = useRef<THREE.Sprite>(null)
  const blessRingRef = useRef<THREE.Mesh>(null)
  const flameRefs = useRef<(THREE.Sprite | null)[]>([])
  const motesRef = useRef<THREE.Points>(null)

  const [cx, cz] = GANAPATHY_TEMPLE_ANCHOR.center // [422, -45]

  useInteractable({
    id: 'ganapathy-temple',
    position: [cx, 1.8, cz + 2.4],
    radius: 5.8,
    label: 'Ring the bell & pray',
    onInteract: () => {
      bellState.current.vel = 6.2
      blessPulseRef.current = 1.0
      ringTempleBell()
      toast({
        kind: 'note',
        title: 'Sri Ganapathy Temple',
        text: 'Quick prayer before internal exams. Everything will be alright.',
      })
    },
  })

  const data = useMemo(() => {
    const b = new Batch()
    const colliders: BoxCollider[] = []
    const r = rng(1080)
    const disposables: { dispose: () => void }[] = []

    interface Part { geo: THREE.BufferGeometry; pos: [number, number, number]; rot?: [number, number, number] }
    const idolParts: Part[] = []
    const brassParts: Part[] = []
    const pushStone = (geo: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]) => {
      disposables.push(geo)
      idolParts.push({ geo, pos, rot })
    }
    const pushBrass = (geo: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]) => {
      disposables.push(geo)
      brassParts.push({ geo, pos, rot })
    }

    const idolStoneMat = new THREE.MeshStandardMaterial({
      color: IDOL_STONE,
      roughness: 0.55,
      metalness: 0.08,
    })
    const idolBrassMat = new THREE.MeshStandardMaterial({
      color: BRIGHT_GOLD,
      roughness: 0.30,
      metalness: 0.72,
    })
    const sanctumTex = makeSanctumWallTexture()
    const sanctumMat = new THREE.MeshStandardMaterial({
      map: sanctumTex,
      roughness: 0.78,
      metalness: 0.04,
      color: '#e5d4be',
    })
    const recessMat = new THREE.MeshStandardMaterial({
      map: sanctumTex,
      roughness: 0.82,
      metalness: 0.03,
      color: '#b89878',
    })
    const flameTex = makeGlowTexture('rgba(255,250,210,1)', 'rgba(255,196,72,0.82)')
    const auraTex = makeGlowTexture('rgba(255,220,120,0.65)', 'rgba(255,175,58,0.28)')
    const lampGeom = makeKuthuvilakkuGeometry()
    const flameMat = new THREE.SpriteMaterial({
      map: flameTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    })
    const auraMat = new THREE.SpriteMaterial({
      map: auraTex,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.42,
    })
    disposables.push(idolStoneMat, idolBrassMat, sanctumTex, sanctumMat, recessMat, flameTex, auraTex, lampGeom, flameMat, auraMat)

    // 1. Stone approach walkway from Step 1 (`local z = 6.96`, world `z = -38.04`) south to `z = -29`.
    b.quad('approach', [[cx - 2.0, 0.058, -29.0], [cx + 2.0, 0.058, -29.0], [cx + 2.0, 0.058, -38.04], [cx - 2.0, 0.058, -38.04]], { color: '#dfd3bf' })
    b.box('concrete', [cx - 2.08, 0.062, -33.52], [0.16, 0.02, 9.04], { color: '#b89f82' })
    b.box('concrete', [cx + 2.08, 0.062, -33.52], [0.16, 0.02, 9.04], { color: '#b89f82' })

    b.at([cx, 0, cz], 0, () => {
      // 2. Concentric stepped plinth — exact 0.18 m risers (`0.18 -> 0.36 -> 0.54 -> 0.72`) with matching solid colliders!
      const plinthTiers = [
        { w: 11.8, y0: -0.20, y1: 0.18, c: SANDSTONE },
        { w: 10.4, y0: 0.18, y1: 0.36, c: '#cfb692' },
        { w: 9.6, y0: 0.36, y1: 0.54, c: '#d9c3a2' },
        { w: 9.2, y0: 0.54, y1: FLOOR_Y, c: CREAM },
      ]
      for (const t of plinthTiers) {
        const h = t.y1 - t.y0
        const cy = (t.y0 + t.y1) / 2
        b.box('stone', [0, cy, 0], [t.w, h, t.w], { color: t.c })
        colliders.push({ p: [cx, cy, cz], h: [t.w / 2, h / 2, t.w / 2] })
      }
      // Subtle inlaid stone carpet down the center of the Mandapam (0.004 m above floor — zero z-fighting!).
      b.box('stone', [0, FLOOR_Y + 0.004, 1.5], [2.4, 0.008, 5.8], { color: '#e5d4b7' })
      b.box('paint', [0, FLOOR_Y + 0.008, 1.5], [2.52, 0.006, 5.92], { color: '#b97b45' })

      // Traditional terracotta-and-white temple plinth striping (`namam` border around outer plinth).
      for (let i = -4; i <= 4; i++) {
        if (Math.abs(i) <= 1) continue // keep front step opening clean on south side
        b.box('paint', [i * 1.15, 0.09, 5.915], [0.36, 0.18, 0.03], { color: i % 2 === 0 ? TERRACOTTA : CREAM })
      }
      for (let i = -4; i <= 4; i++) {
        b.box('paint', [i * 1.15, 0.09, -5.915], [0.36, 0.18, 0.03], { color: i % 2 === 0 ? TERRACOTTA : CREAM })
        b.box('paint', [5.915, 0.09, i * 1.15], [0.03, 0.18, 0.36], { color: i % 2 === 0 ? TERRACOTTA : CREAM })
        b.box('paint', [-5.915, 0.09, i * 1.15], [0.03, 0.18, 0.36], { color: i % 2 === 0 ? TERRACOTTA : CREAM })
      }

      // Smooth 4-riser South entrance stone staircase (`y = 0.18, 0.36, 0.54, 0.72` — every step <= 0.18 m < 0.26 m autostep!).
      const steps = [
        { z0: 5.90, z1: 6.96, y0: -0.20, y1: 0.18, c: SANDSTONE },
        { z0: 5.20, z1: 6.44, y0: 0.18, y1: 0.36, c: '#d0b996' },
        { z0: 4.80, z1: 5.92, y0: 0.36, y1: 0.54, c: '#dcc7a6' },
        { z0: 4.60, z1: 5.40, y0: 0.54, y1: FLOOR_Y, c: CREAM },
      ]
      for (const s of steps) {
        const d = s.z1 - s.z0
        const h = s.y1 - s.y0
        const sz = (s.z0 + s.z1) / 2
        const sy = (s.y0 + s.y1) / 2
        b.box('stone', [0, sy, sz], [3.9, h, d], { color: s.c })
        colliders.push({ p: [cx, sy, cz + sz], h: [1.95, h / 2, d / 2] })
      }
      // Low carved stone cheek-walls flanking the front staircase.
      for (const sx of [-2.1, 2.1]) {
        b.box('stone', [sx, 0.34, 6.2], [0.3, 0.68, 1.5], { color: '#c9af8a' })
        b.box('paint', [sx, 0.70, 6.2], [0.34, 0.08, 1.54], { color: TERRACOTTA })
        colliders.push({ p: [cx + sx, 0.36, cz + 6.2], h: [0.17, 0.36, 0.77] })
      }

      // 3. Six carved cream granite mandapam pillars seated flush on FLOOR_Y (`0.72`).
      for (const [px, pz] of [
        [-3.4, 3.6], [3.4, 3.6],
        [-3.4, 0.2], [3.4, 0.2],
        [-3.4, -3.2], [3.4, -3.2],
      ] as const) {
        b.box('stone', [px, FLOOR_Y + 0.20, pz], [0.84, 0.40, 0.84], { color: SANDSTONE })
        b.box('stone', [px, FLOOR_Y + 1.66, pz], [0.56, 2.52, 0.56], { color: CREAM })
        b.box('paint', [px, FLOOR_Y + 2.96, pz], [0.84, 0.22, 0.84], { color: TERRACOTTA })
        b.box('stone', [px, FLOOR_Y + 3.14, pz], [1.04, 0.16, 1.04], { color: SANDSTONE })
        colliders.push({ p: [cx + px, 2.1, cz + pz], h: [0.46, 1.4, 0.46] })
      }

      // 4. Outer Garbhagriha (Sanctum) structural walls + warm carved sandstone pilasters (no pitch-black wall!).
      b.box('stone', [0, 2.36, -3.55], [6.8, 3.28, 0.44], { color: CREAM })
      b.box('stone', [-3.18, 2.36, -2.0], [0.42, 3.28, 3.25], { color: CREAM })
      b.box('stone', [3.18, 2.36, -2.0], [0.42, 3.28, 3.25], { color: CREAM })
      // Decorative stone dado molding & recessed pilasters framing the sanctum alcove
      for (const px of [-2.35, -1.48, 1.48, 2.35]) {
        b.box('stone', [px, 2.36, -3.14], [0.22, 3.16, 0.14], { color: '#9a7c5c' })
        b.box('paint', [px, 3.82, -3.12], [0.30, 0.12, 0.18], { color: GOLD })
      }
      b.box('stone', [0, 1.02, -3.14], [5.85, 0.60, 0.12], { color: '#8f7254' })
      b.box('paint', [0, 1.34, -3.10], [5.9, 0.06, 0.16], { color: GOLD })
      b.box('paint', [0, 3.88, -3.08], [5.9, 0.14, 0.22], { color: '#9b7b59' })
      colliders.push(
        { p: [cx, 2.36, cz - 3.55], h: [3.4, 1.64, 0.25] },
        { p: [cx - 3.18, 2.36, cz - 2.0], h: [0.24, 1.64, 1.62] },
        { p: [cx + 3.18, 2.36, cz - 2.0], h: [0.24, 1.64, 1.62] },
      )

      // 5. Ornate Stone Altar (Peetham) + Carved Lotus Pedestal (Padma Peetham).
      b.box('stone', [0, FLOOR_Y + 0.10, -2.0], [2.44, 0.20, 1.66], { color: '#c4a682' })
      b.box('stone', [0, FLOOR_Y + 0.42, -2.0], [2.16, 0.46, 1.42], { color: '#d8be9a' })
      b.box('paint', [0, FLOOR_Y + 0.42, -1.28], [2.18, 0.08, 0.04], { color: GOLD })
      b.box('stone', [0, FLOOR_Y + 0.74, -2.0], [2.36, 0.18, 1.60], { color: '#b89773' })
      b.box('paint', [0, FLOOR_Y + 0.84, -2.0], [2.40, 0.05, 1.64], { color: BRIGHT_GOLD })
      // Solid altar collider so visitors stand respectfully at the threshold.
      colliders.push({ p: [cx, 1.5, cz - 2.0], h: [1.28, 0.82, 0.90] })

      // Padma Peetham (carved double-ring lotus pedestal on altar top `y = 1.58`)
      const lotusY = 1.58
      b.geometry('stone', new THREE.CylinderGeometry(0.76, 0.86, 0.14, 24), [0, lotusY + 0.07, -1.96], { color: '#8f6250' })
      b.geometry('stone', new THREE.CylinderGeometry(0.68, 0.76, 0.10, 24), [0, lotusY + 0.18, -1.96], { color: '#b97b62' })
      b.geometry('paint', new THREE.TorusGeometry(0.71, 0.025, 6, 28).rotateX(Math.PI / 2), [0, lotusY + 0.22, -1.96], { color: BRIGHT_GOLD })
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2
        const px = Math.cos(a) * 0.75
        const pz = -1.96 + Math.sin(a) * 0.75
        b.geometry('paint', new THREE.SphereGeometry(0.11, 8, 6).scale(1.0, 1.35, 0.45), [px, lotusY + 0.12, pz], {
          rot: [Math.sin(a) * 0.35, -a + Math.PI / 2, 0],
          color: i % 2 === 0 ? '#d98a6c' : '#e7a97e',
        })
      }

      // 6. Sculpted Seated Lord Ganapathy (Vinayagar) Idol in Lalitasana (`y = 1.80..3.74`)
      const seatY = 1.82
      // Saffron & gold silk dhoti draped over seated legs
      b.geometry('fabric', new THREE.SphereGeometry(0.46, 14, 10).scale(1.18, 0.42, 0.90), [0, seatY + 0.14, -1.94], { color: SAFFRON })
      pushBrass(new THREE.TorusGeometry(0.42, 0.028, 6, 24).rotateX(Math.PI / 2), [0, seatY + 0.29, -1.94])
      // Folded left leg (horizontal across lotus seat)
      b.geometry('fabric', new THREE.CapsuleGeometry(0.16, 0.46, 6, 10).rotateZ(Math.PI / 2), [-0.20, seatY + 0.13, -1.72], { color: SAFFRON })
      pushStone(new THREE.SphereGeometry(0.10, 10, 8).scale(1.1, 0.72, 1.3), [0.16, seatY + 0.09, -1.68])
      // Right leg gracefully bent (Lalitasana resting knee)
      b.geometry('fabric', new THREE.CapsuleGeometry(0.16, 0.36, 6, 10).rotateX(0.55), [0.30, seatY + 0.24, -1.76], { color: SAFFRON })
      pushStone(new THREE.CapsuleGeometry(0.115, 0.28, 6, 10), [0.34, seatY + 0.18, -1.56])
      pushStone(new THREE.SphereGeometry(0.10, 10, 8).scale(1.0, 0.65, 1.4), [0.34, seatY + 0.05, -1.48])
      pushBrass(new THREE.TorusGeometry(0.085, 0.018, 6, 16).rotateX(Math.PI / 2), [0.34, seatY + 0.11, -1.55])
      // Center silk dhoti pleat drape
      b.box('fabric', [0, seatY + 0.08, -1.54], [0.16, 0.24, 0.06], { color: '#cf6610' })
      b.box('paint', [0, seatY - 0.02, -1.52], [0.18, 0.04, 0.07], { color: BRIGHT_GOLD })

      // Broad serene belly (Lambodara), chest & shoulders in warm carved temple stone (roughness 0.55!)
      pushStone(new THREE.SphereGeometry(0.42, 16, 12).scale(1.06, 0.96, 0.86), [0, 2.26, -1.94])
      pushStone(new THREE.SphereGeometry(0.35, 14, 10).scale(1.18, 0.82, 0.72), [0, 2.55, -1.96])
      // Golden Yagnopaveetham (sacred thread) diagonally across chest
      const threadCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.24, 2.74, -1.78),
        new THREE.Vector3(-0.08, 2.52, -1.60),
        new THREE.Vector3(0.16, 2.26, -1.56),
        new THREE.Vector3(0.32, 2.08, -1.70),
      ])
      pushBrass(new THREE.TubeGeometry(threadCurve, 12, 0.016, 6, false), [0, 0, 0])

      // Four graceful arms
      // Upper left & upper right raised holding Pasha (gold noose) & Ankusha (gold goad)
      pushStone(new THREE.CapsuleGeometry(0.085, 0.34, 6, 8), [-0.47, 2.66, -1.94], [0, 0, 0.52])
      pushStone(new THREE.CapsuleGeometry(0.075, 0.28, 6, 8), [-0.62, 2.92, -1.88], [0, 0, 0.14])
      pushBrass(new THREE.TorusGeometry(0.11, 0.022, 6, 16), [-0.65, 3.16, -1.84]) // Pasha
      pushStone(new THREE.CapsuleGeometry(0.085, 0.34, 6, 8), [0.47, 2.66, -1.94], [0, 0, -0.52])
      pushStone(new THREE.CapsuleGeometry(0.075, 0.28, 6, 8), [0.62, 2.92, -1.88], [0, 0, -0.14])
      pushBrass(new THREE.CylinderGeometry(0.012, 0.018, 0.32, 6), [0.65, 3.12, -1.84]) // Ankusha shaft
      pushBrass(new THREE.TorusGeometry(0.065, 0.015, 6, 10, Math.PI), [0.60, 3.24, -1.84], [0, 0, Math.PI * 0.5])

      // Lower right arm in Abhaya Mudra (gentle forward blessing palm)
      pushStone(new THREE.CapsuleGeometry(0.088, 0.28, 6, 8), [0.44, 2.38, -1.84], [-0.35, 0, -0.25])
      pushStone(new THREE.CapsuleGeometry(0.076, 0.22, 6, 8), [0.48, 2.26, -1.66], [1.1, 0, 0])
      pushStone(new THREE.BoxGeometry(0.11, 0.14, 0.045), [0.48, 2.32, -1.52])
      b.geometry('paint', new THREE.SphereGeometry(0.026, 6, 6), [0.48, 2.32, -1.49], { color: KUMKUM }) // blessing palm kumkum

      // Lower left arm cradling Modak bowl
      pushStone(new THREE.CapsuleGeometry(0.088, 0.28, 6, 8), [-0.44, 2.38, -1.84], [-0.35, 0, 0.25])
      pushStone(new THREE.CapsuleGeometry(0.076, 0.24, 6, 8), [-0.38, 2.22, -1.66], [0.25, 0, -0.58])
      pushBrass(new THREE.CylinderGeometry(0.13, 0.07, 0.09, 12), [-0.28, 2.18, -1.56])
      for (const [mx, mz] of [[-0.31, -1.54], [-0.24, -1.55], [-0.28, -1.60]] as const) {
        b.geometry('paint', new THREE.SphereGeometry(0.042, 8, 8).scale(1, 1.2, 1), [mx, 2.25, mz], { color: '#f7efd6' })
      }
      // Subtle golden armlets & wristbands
      for (const sx of [-1, 1]) {
        pushBrass(new THREE.TorusGeometry(0.092, 0.018, 6, 14).rotateX(Math.PI / 2), [sx * 0.45, 2.48, -1.90])
      }

      // Sculpted Elephant Head (`y = 2.94`)
      pushStone(new THREE.SphereGeometry(0.32, 16, 14).scale(1.02, 1.06, 0.98), [0, 2.94, -1.92])
      pushStone(new THREE.SphereGeometry(0.22, 12, 10), [0, 2.86, -1.72])
      // Broad sculpted ears + gold ear studs
      const leftEar = makeEarGeometry(-1)
      const rightEar = makeEarGeometry(1)
      pushStone(leftEar, [-0.25, 2.92, -1.94], [0, 0.24, 0])
      pushStone(rightEar, [0.25, 2.92, -1.94], [0, -0.24, 0])
      pushBrass(new THREE.SphereGeometry(0.036, 8, 8), [-0.34, 2.74, -1.88])
      pushBrass(new THREE.SphereGeometry(0.036, 8, 8), [0.34, 2.74, -1.88])

      // Softly left-curving sculpted trunk holding a modak
      addSculptedTrunk(pushStone, b)

      // Small ivory tusks (Ekadanta — subtle natural asymmetry)
      b.geometry('stone', new THREE.ConeGeometry(0.032, 0.16, 8), [-0.14, 2.74, -1.60], { rot: [1.35, -0.22, 0], color: IVORY })
      b.geometry('stone', new THREE.ConeGeometry(0.032, 0.10, 8), [0.14, 2.74, -1.62], { rot: [1.35, 0.22, 0], color: IVORY })

      // Calm kind eyes
      for (const sx of [-1, 1]) {
        b.geometry('paint', new THREE.SphereGeometry(0.030, 8, 8).scale(1.3, 0.65, 0.7), [sx * 0.125, 2.98, -1.635], { color: '#241c16' })
        b.geometry('paint', new THREE.SphereGeometry(0.012, 6, 6), [sx * 0.125 + 0.008, 2.988, -1.616], { color: '#fff2cc' })
      }

      // Sacred Forehead Markings — 3 horizontal Vibhuti (holy ash) lines + red Kumkum tilak
      for (const [dy, w] of [[0.09, 0.22], [0.055, 0.25], [0.02, 0.20]] as const) {
        b.box('paint', [0, 3.04 + dy, -1.615], [w, 0.016, 0.022], { color: VIBHUTI })
      }
      b.geometry('paint', new THREE.SphereGeometry(0.032, 8, 8).scale(0.85, 1.15, 0.5), [0, 3.095, -1.602], { color: KUMKUM })
      b.geometry('paint', new THREE.SphereGeometry(0.016, 8, 8), [0, 3.05, -1.598], { color: '#e6c16c' })

      // Detailed Tiered Golden Crown (Kireedam)
      const crownTiers = [
        { r0: 0.255, r1: 0.23, h: 0.14, y: 3.24 },
        { r0: 0.215, r1: 0.18, h: 0.15, y: 3.38 },
        { r0: 0.165, r1: 0.11, h: 0.15, y: 3.52 },
        { r0: 0.095, r1: 0.02, h: 0.16, y: 3.67 },
      ]
      for (const ct of crownTiers) {
        pushBrass(new THREE.CylinderGeometry(ct.r1, ct.r0, ct.h, 14), [0, ct.y, -1.92])
        pushBrass(new THREE.TorusGeometry(ct.r0, 0.016, 6, 18).rotateX(Math.PI / 2), [0, ct.y - ct.h / 2 + 0.01, -1.92])
      }
      // Ruby crown crest jewel
      b.geometry('paint', new THREE.SphereGeometry(0.038, 8, 8).scale(0.85, 1.1, 0.5), [0, 3.26, -1.68], { color: KUMKUM })

      // Fresh Marigold & Jasmine Garland draped cleanly over shoulders onto belly
      const malaCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.24, 2.72, -1.80),
        new THREE.Vector3(-0.28, 2.42, -1.60),
        new THREE.Vector3(-0.18, 2.12, -1.52),
        new THREE.Vector3(0.0, 2.02, -1.50),
        new THREE.Vector3(0.18, 2.12, -1.52),
        new THREE.Vector3(0.28, 2.42, -1.60),
        new THREE.Vector3(0.24, 2.72, -1.80),
      ])
      const malaPalette = ['#f59e0b', '#fbbf24', '#fffdf5', '#ea580c', '#dc2626', '#fffdf5']
      for (let i = 0; i <= 26; i++) {
        const pt = malaCurve.getPoint(i / 26)
        b.geometry('paint', new THREE.SphereGeometry(0.056, 7, 6), [pt.x, pt.y, pt.z], { color: malaPalette[i % malaPalette.length] })
      }

      // 7. Ornate Golden-Brass Prabhavali (Sculpted Arch with Flames & Kirtimukha Crest)
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.14, 1.62, -2.42),
        new THREE.Vector3(-1.24, 2.38, -2.42),
        new THREE.Vector3(-1.08, 3.22, -2.42),
        new THREE.Vector3(-0.56, 3.76, -2.42),
        new THREE.Vector3(0.0, 3.96, -2.42),
        new THREE.Vector3(0.56, 3.76, -2.42),
        new THREE.Vector3(1.08, 3.22, -2.42),
        new THREE.Vector3(1.24, 2.38, -2.42),
        new THREE.Vector3(1.14, 1.62, -2.42),
      ])
      const innerArchCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.00, 1.62, -2.40),
        new THREE.Vector3(-1.08, 2.36, -2.40),
        new THREE.Vector3(-0.92, 3.12, -2.40),
        new THREE.Vector3(-0.48, 3.60, -2.40),
        new THREE.Vector3(0.0, 3.78, -2.40),
        new THREE.Vector3(0.48, 3.60, -2.40),
        new THREE.Vector3(0.92, 3.12, -2.40),
        new THREE.Vector3(1.08, 2.36, -2.40),
        new THREE.Vector3(1.00, 1.62, -2.40),
      ])
      pushBrass(new THREE.TubeGeometry(archCurve, 36, 0.085, 8, false), [0, 0, 0])
      pushBrass(new THREE.TubeGeometry(innerArchCurve, 32, 0.036, 6, false), [0, 0, 0])
      // Base pedestals for Prabhavali pillars
      for (const sx of [-1.14, 1.14]) {
        pushBrass(new THREE.BoxGeometry(0.28, 0.16, 0.24), [sx, 1.68, -2.42])
      }
      // 15 radiant brass flame motifs around the outer arch
      for (let i = 0; i < 15; i++) {
        const t = 0.06 + (i / 14) * 0.88
        const pt = archCurve.getPoint(t)
        const tan = archCurve.getTangent(t)
        const nx = -tan.y
        const ny = tan.x
        const len = Math.hypot(nx, ny) || 1
        const ux = nx / len, uy = ny / len
        const ang = Math.atan2(uy, ux) - Math.PI / 2
        pushBrass(new THREE.ConeGeometry(0.055, 0.22, 6), [pt.x + ux * 0.15, pt.y + uy * 0.15, -2.42], [0, 0, ang])
      }
      // Kirtimukha ornate crest medallion at arch apex
      pushBrass(new THREE.SphereGeometry(0.18, 12, 10).scale(1.25, 0.9, 0.45), [0, 4.02, -2.38])
      b.geometry('paint', new THREE.SphereGeometry(0.06, 8, 8), [0, 4.02, -2.30], { color: KUMKUM })

      // Subtle small dark-stone Mooshika (Ganapathy's mouse vahana) sitting respectfully in front-left of altar
      pushStone(new THREE.SphereGeometry(0.095, 10, 8).scale(1.3, 0.78, 0.9), [-0.72, FLOOR_Y + 0.075, -0.95], [0, 0.45, 0])
      pushStone(new THREE.SphereGeometry(0.055, 8, 6), [-0.61, FLOOR_Y + 0.10, -0.90])

      // Colliders for the two tiered brass Kuthuvilakku lamps flanking the sanctum threshold
      for (const sx of [-1.72, 1.72]) {
        colliders.push({ p: [cx + sx, FLOOR_Y + 0.65, cz + 0.35], h: [0.24, 0.65, 0.24] })
      }

      // 8. Tiered traditional South Indian Mandapam + Gopuram roof + gold kalasam finial
      b.box('stone', [0, 4.18, 0.15], [9.6, 0.48, 9.6], { color: CREAM })
      b.box('paint', [0, 4.46, 0.15], [9.9, 0.14, 9.9], { color: TERRACOTTA })
      const tiers = [
        { w: 6.4, d: 5.4, h: 1.05, y: 5.05, c: CREAM, band: TERRACOTTA },
        { w: 4.8, d: 4.0, h: 0.96, y: 6.08, c: '#f2e1c4', band: GOLD },
        { w: 3.2, d: 2.7, h: 0.85, y: 7.0, c: CREAM, band: TERRACOTTA },
        { w: 1.8, d: 1.6, h: 0.65, y: 7.75, c: '#f5d48a', band: GOLD },
      ]
      for (const t of tiers) {
        b.box('stone', [0, t.y, -1.6], [t.w, t.h, t.d], { color: t.c })
        b.box('paint', [0, t.y + t.h / 2 + 0.05, -1.6], [t.w + 0.34, 0.16, t.d + 0.34], { color: t.band })
      }
      b.geometry('paint', new THREE.SphereGeometry(0.88, 16, 12).scale(1.15, 0.72, 0.9), [0, 8.38, -1.6], { color: GOLD })
      b.tube('paint', [0, 8.85, -1.6], [0, 9.55, -1.6], 0.11, { r2: 0.02, seg: 10, caps: true, color: '#ffcf54' })
      for (const sx of [-1, 1]) {
        b.tube('paint', [sx * 2.2, 4.54, 4.2], [sx * 2.2, 5.05, 4.2], 0.09, { r2: 0.02, seg: 8, caps: true, color: GOLD })
      }

      // Warm night glow pool over temple porch
      b.quad('lampPool', [[-6.5, 0.078, 7.2], [6.5, 0.078, 7.2], [6.5, 0.078, -6.5], [-6.5, 0.078, -6.5]], {
        uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
        color: '#ffcf70',
      })

      // Bell crossbar
      b.box('steel', [0, 3.85, 2.2], [2.4, 0.08, 0.08], { color: '#4d3a24' })
    })

    // 9. Instanced marigold garlands + green mango-leaf toranams across Mandapam lintels & inner beam
    const garlandGeo = new THREE.IcosahedronGeometry(0.135, 0)
    const garlandMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.0 })
    const gItems: [number, number, number, string, number][] = []
    const gColors = ['#f59e0b', '#fbbf24', '#ea580c', '#f97316', '#fde047', '#dc2626']
    // 3 scalloped front archway swags
    for (const [x0, x1] of [[-3.4, -1.15], [-1.15, 1.15], [1.15, 3.4]] as const) {
      for (let i = 0; i <= 14; i++) {
        const t = i / 14
        const x = x0 + (x1 - x0) * t
        const y = 3.62 - Math.sin(t * Math.PI) * 0.50
        gItems.push([cx + x, y, cz + 3.88, gColors[i % gColors.length], 0.88 + r() * 0.25])
      }
    }
    // Inner Mandapam beam marigold + mango-leaf toranam (`z = 0.05` and `z = 3.55`)
    for (let x = -3.0; x <= 3.01; x += 0.28) {
      gItems.push([cx + x, 3.80, cz + 0.25, MANGO_GREEN, 0.72])
      gItems.push([cx + x, 3.62, cz + 0.25, x % 0.56 === 0 ? '#f59e0b' : '#fbbf24', 0.65])
      gItems.push([cx + x, 3.86, cz + 3.75, MANGO_GREEN, 0.78])
    }
    // Vertical marigold drops on front pillars
    for (const px of [-3.4, 3.4]) {
      for (let k = 0; k < 12; k++) {
        gItems.push([cx + px, 1.5 + k * 0.19, cz + 3.92, gColors[(k + 2) % gColors.length], 0.85 + r() * 0.22])
      }
    }
    const garlands = new THREE.InstancedMesh(garlandGeo, garlandMat, gItems.length)
    garlands.name = 'temple-marigold-garlands'
    const dummy = new THREE.Object3D()
    const col = new THREE.Color()
    gItems.forEach(([x, y, z, hex, s], idx) => {
      dummy.position.set(x, y, z)
      dummy.scale.set(s, hex === MANGO_GREEN ? s * 1.45 : s, s * 0.9)
      dummy.updateMatrix()
      garlands.setMatrixAt(idx, dummy.matrix)
      col.set(hex)
      garlands.setColorAt(idx, col)
    })
    garlands.instanceMatrix.needsUpdate = true
    if (garlands.instanceColor) garlands.instanceColor.needsUpdate = true
    disposables.push(garlandGeo, garlandMat)

    // 10. Subtle rising golden dust / incense motes inside the sanctum
    const MOTE_COUNT = 48
    const motePositions = new Float32Array(MOTE_COUNT * 3)
    const moteSeeds = new Float32Array(MOTE_COUNT)
    for (let i = 0; i < MOTE_COUNT; i++) {
      motePositions[i * 3] = cx + (r() - 0.5) * 4.4
      motePositions[i * 3 + 1] = FLOOR_Y + 0.35 + r() * 3.1
      motePositions[i * 3 + 2] = cz - 2.6 + r() * 3.2
      moteSeeds[i] = r() * Math.PI * 2
    }
    const moteGeo = new THREE.BufferGeometry()
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3))
    const moteMat = new THREE.PointsMaterial({
      color: '#ffd98a',
      size: 0.14,
      map: auraTex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
    disposables.push(moteGeo, moteMat)

    // Lamp flame world positions (2 Kuthuvilakku × 5 oil spouts each = 10 soft flickering flames)
    const flames: [number, number, number][] = []
    for (const sx of [-1.72, 1.72]) {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.3
        flames.push([cx + sx + Math.cos(a) * 0.18, FLOOR_Y + 1.11, cz + 0.35 + Math.sin(a) * 0.18])
      }
    }

    return {
      b, colliders, garlands, idolParts, brassParts, idolStoneMat, idolBrassMat, sanctumMat, recessMat, lampGeom, flameMat, auraMat, flames, moteGeo, moteMat, moteSeeds, disposables,
    }
  }, [cx, cz])

  useFrame(({ clock }, dt) => {
    const step = Math.min(dt, 0.05)
    const t = clock.getElapsedTime()

    // Damped harmonic swing on the brass bell
    const bs = bellState.current
    bs.vel += (-22 * bs.angle - 1.9 * bs.vel) * step
    bs.angle += bs.vel * step
    if (bellPivotRef.current) bellPivotRef.current.rotation.x = bs.angle

    // Soft blessing pulse decaying smoothly over ~2.2 s after ringing bell
    if (blessPulseRef.current > 0) {
      blessPulseRef.current = Math.max(0, blessPulseRef.current - step * 0.45)
    }
    const pulse = blessPulseRef.current

    // Warm golden sanctum PointLight clearly illuminating idol in Morning, Golden Hour & Night
    if (lampLightRef.current) {
      const n = kitUniforms.uNight.value
      const flicker = 0.94 + Math.sin(t * 7.6) * 0.04 + Math.sin(t * 13.4) * 0.02
      lampLightRef.current.intensity = (6.8 + n * 7.5 + pulse * 14.0) * flicker
    }
    if (auraSpriteRef.current) {
      const baseOp = 0.28 + kitUniforms.uNight.value * 0.22 + pulse * 0.38
      auraSpriteRef.current.material.opacity = baseOp * (0.94 + Math.sin(t * 2.2) * 0.06)
      const s = 3.1 + pulse * 0.9
      auraSpriteRef.current.scale.set(s, s, 1)
    }
    if (blessRingRef.current) {
      blessRingRef.current.visible = pulse > 0.02
      const s = 0.8 + (1 - pulse) * 3.8
      blessRingRef.current.scale.set(s, s, 1)
      ;(blessRingRef.current.material as THREE.MeshBasicMaterial).opacity = pulse * 0.55
    }

    // Gentle flickering flame scale on all 10 Kuthuvilakku oil spouts
    flameRefs.current.forEach((sp, i) => {
      if (!sp) return
      const f = 0.88 + Math.sin(t * 9.5 + i * 1.7) * 0.14 + Math.sin(t * 15.2 + i) * 0.08
      sp.scale.set(0.14 * f, 0.21 * f, 1)
    })

    // Slow-rising golden incense / dust motes
    if (motesRef.current) {
      const attr = motesRef.current.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < data.moteSeeds.length; i++) {
        let y = arr[i * 3 + 1] + step * (0.16 + (i % 3) * 0.04)
        if (y > 4.0) y = FLOOR_Y + 0.35
        arr[i * 3 + 1] = y
        arr[i * 3] += Math.sin(t * 0.6 + data.moteSeeds[i]) * step * 0.06
      }
      attr.needsUpdate = true
    }
  })

  useEffect(() => () => {
    data.disposables.forEach((d) => d.dispose())
  }, [data])

  return (
    <group name="sri-ganapathy-temple" dispose={null}>
      <BatchMesh batch={data.b} />
      <primitive object={data.garlands} dispose={null} />

      {/* Sculpted Lord Ganapathy carved temple stone (roughness 0.55) & gleaming brass crown/Prabhavali */}
      <group position={[cx, 0, cz]}>
        {data.idolParts.map((p, idx) => (
          <mesh key={`is-${idx}`} geometry={p.geo} material={data.idolStoneMat} position={p.pos} rotation={p.rot} castShadow receiveShadow />
        ))}
        {data.brassParts.map((p, idx) => (
          <mesh key={`ib-${idx}`} geometry={p.geo} material={data.idolBrassMat} position={p.pos} rotation={p.rot} castShadow receiveShadow />
        ))}
      </group>

      {/* Warm chiselled Garbhagriha inner stonework (replaces pitch-black void!) */}
      <mesh position={[cx, 2.36, cz - 3.27]} material={data.sanctumMat} receiveShadow>
        <boxGeometry args={[6.1, 3.24, 0.14]} />
      </mesh>
      <mesh position={[cx, 2.48, cz - 2.95]} material={data.recessMat} receiveShadow>
        <boxGeometry args={[2.70, 2.95, 0.10]} />
      </mesh>
      <mesh position={[cx - 2.92, 2.36, cz - 1.98]} material={data.sanctumMat} receiveShadow>
        <boxGeometry args={[0.12, 3.24, 2.98]} />
      </mesh>
      <mesh position={[cx + 2.92, 2.36, cz - 1.98]} material={data.sanctumMat} receiveShadow>
        <boxGeometry args={[0.12, 3.24, 2.98]} />
      </mesh>

      {/* Two traditional tiered brass Kuthuvilakku standing lamps flanking the sanctum threshold */}
      {([-1.72, 1.72] as const).map((sx) => (
        <mesh
          key={sx}
          position={[cx + sx, FLOOR_Y, cz + 0.35]}
          geometry={data.lampGeom}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={BRASS} metalness={0.78} roughness={0.28} />
        </mesh>
      ))}
      {data.flames.map(([fx, fy, fz], i) => (
        <sprite
          key={i}
          ref={(el) => { flameRefs.current[i] = el }}
          position={[fx, fy, fz]}
          material={data.flameMat}
          scale={[0.14, 0.21, 1]}
        />
      ))}

      {/* Soft divine golden glow halo behind the Prabhavali */}
      <sprite ref={auraSpriteRef} position={[cx, 2.75, cz - 2.55]} material={data.auraMat} scale={[3.1, 3.1, 1]} />

      {/* Expanding golden blessing pulse ring triggered by ringing the bell (E) */}
      <mesh ref={blessRingRef} position={[cx, 2.55, cz - 1.8]} visible={false}>
        <ringGeometry args={[0.82, 0.96, 36]} />
        <meshBasicMaterial color="#ffd970" transparent opacity={0} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>

      {/* Slow-rising golden dust / incense motes inside sanctum light */}
      <points ref={motesRef} geometry={data.moteGeo} material={data.moteMat} />

      {/* Hanging brass bell mounted at porch center */}
      <group ref={bellPivotRef} position={[cx, 3.82, cz + 2.2]}>
        <mesh position={[0, -0.55, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 1.1, 6]} />
          <meshStandardMaterial color="#3c2f1f" metalness={0.6} roughness={0.45} />
        </mesh>
        <mesh position={[0, -1.16, 0]} castShadow>
          <cylinderGeometry args={[0.08, 0.24, 0.34, 14]} />
          <meshStandardMaterial color="#d4a026" metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0, -1.36, 0]}>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshStandardMaterial color="#a67610" metalness={0.82} roughness={0.24} />
        </mesh>
      </group>

      {/* Warm golden PointLight illuminating the idol, garlands & Prabhavali in all 3 times of day */}
      <pointLight ref={lampLightRef} position={[cx, 2.85, cz - 1.0]} color="#ffb84d" distance={15} decay={1.6} intensity={6.8} />
      <Colliders list={data.colliders} />
    </group>
  )
}
