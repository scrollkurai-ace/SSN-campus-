import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { kitUniforms, type Batch } from '../../kit'
import { makeCanvas } from '../../kit/textures'
import { CLOCK_TOWER } from '../ssnLandmarks'

/** Real SSN Kalavakkam Clock Tower palette (matching reference photo). */
const PLAZA_PINK = '#d39a91'
const PLAZA_PINK_EDGE = '#c08278'
const STEP_LIGHT = '#e3e4e2'
const STEP_RISER = '#9ca2a8'
const CONCRETE_LIGHT = '#bfc4c8'
const CONCRETE_MID = '#9ca3a9'
const CONCRETE_DARK = '#3a4148'
const SLIT_CORE = '#20262c'
const HEDGE_DARK = '#3c5b2e'
const HEDGE_MID = '#54783e'
const SOIL = '#684e3c'

/** Adds a walkable concentric octagonal tier collider (2 rotated boxes = 360° smooth climb). */
function octagonalCollider(b: Batch, radius: number, yBottom: number, yTop: number): void {
  const h = yTop - yBottom
  const y = yBottom + h / 2
  const side = radius * 1.847759 // inscribed octagon flat-to-flat ~ 2 * r * cos(pi/8)
  b.collider([0, y, 0], [side, h, side])
  b.collider([0, y, 0], [side, h, side], [0, Math.PI / 4, 0])
}

/** Builds one sweeping curved triangular buttress leg via ExtrudeGeometry along +X in XY, then centered on Z. */
function makeButtressGeo(halfThick: number, baseR: number, topR: number, height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(topR - 0.35, 0)
  shape.lineTo(baseR, 0)
  // Smooth concave sweeping curve up into the vertical monolith shaft.
  shape.bezierCurveTo(baseR * 0.62, height * 0.14, topR * 1.24, height * 0.42, topR, height)
  shape.lineTo(topR - 0.35, height)
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: halfThick * 2, bevelEnabled: false, curveSegments: 14 })
  g.translate(0, 0, -halfThick)
  g.computeVertexNormals()
  return g
}

/** Builds a curved arc planter wall/strip between angles `a0..a1` and radii `rIn..rOut`. */
function addArcBand(
  b: Batch,
  mat: Parameters<Batch['geometry']>[0],
  rIn: number,
  rOut: number,
  yBottom: number,
  yTop: number,
  a0: number,
  a1: number,
  color: string,
  segments = 10,
): void {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, rOut, a0, a1, false)
  shape.absarc(0, 0, rIn, a1, a0, true)
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: yTop - yBottom, bevelEnabled: false, curveSegments: segments })
  // Extrude is in XY (+Z depth); rotateX(-PI/2) puts X->X, Y->-Z, Z->Y.
  g.rotateX(-Math.PI / 2)
  g.translate(0, yBottom, 0)
  g.computeVertexNormals()
  b.geometry(mat, g, [0, 0, 0], { color })
}

/**
 * Iconic modern SSN College of Engineering Clock Tower monument at [38.9, -65.4] (exact old circular
 * Central Library rotunda inside OSM footway 765659606):
 * - Full circular salmon-terracotta outer promenade apron (r = 14.4 m) with manicured rim planters
 * - 7 concentric white/pale-stone stepped circular amphitheatre tiers (step 0 rises 0.07 -> 0.15, DECK_Y = 1.05 m)
 * - 4 curved stepped green terraced planter arcs flanking the 4 grand stepped approaches
 * - Calm sleek dark architectural reflecting basin (star water fountain lives at [0, 0] south!)
 * - 4 sweeping concave flaring buttress legs hugging a tall 26 m slotted light-grey concrete monolith
 * - Flat chamfered architectural crown with sleek minimalist top clock dials (clockY = 22.6, no dome or spire)
 */
export function buildClockTower(b: Batch): void {
  const [cx, cz] = CLOCK_TOWER.center
  const OUTER_R = 14.4
  const STEPS = 7
  const STEP_RISE = 0.15
  const STEP_OUTER_R = 11.4
  const STEP_TREAD = 0.56
  const DECK_R = STEP_OUTER_R - STEPS * STEP_TREAD // 7.48 m
  const DECK_Y = STEPS * STEP_RISE // 1.05 m

  b.at([cx, 0, cz], 0, () => {
    // 1. Outer salmon-terracotta circular promenade ring & pale outer curb (lifted above roads/walkways).
    b.geometry('concrete', new THREE.CircleGeometry(OUTER_R + 0.3, 48).rotateX(-Math.PI / 2), [0, 0.066, 0], { color: '#dcdcd8' })
    b.geometry('approach', new THREE.CircleGeometry(OUTER_R, 48).rotateX(-Math.PI / 2), [0, 0.07, 0], { color: PLAZA_PINK })
    // Subtle decorative edge trim band just inside outer circle.
    b.geometry('concrete', new THREE.RingGeometry(OUTER_R - 0.34, OUTER_R, 48).rotateX(-Math.PI / 2), [0, 0.074, 0], { color: PLAZA_PINK_EDGE })

    // 4 subtle cardinal radial pale-stone walkway strips leading straight up to the steps.
    for (let k = 0; k < 4; k++) {
      b.at([0, 0, 0], (k * Math.PI) / 2, () => {
        b.box('concrete', [0, 0.08, STEP_OUTER_R + 1.55], [3.6, 0.016, 3.3], { color: STEP_LIGHT })
      })
    }

    // 4 manicured oval shrub planters on the outer terracotta apron with bright SSN floral clusters.
    const bedColors = ['#e03a82', '#f2c521', '#f05c2b', '#f7f4ec']
    for (const [pi, deg] of [65, 115, 245, 295].entries()) {
      const a = (deg * Math.PI) / 180
      const px = Math.cos(a) * 13.4, pz = Math.sin(a) * 13.4
      b.at([px, 0, pz], -a, () => {
        b.box('concrete', [0, 0.14, 0], [1.1, 0.28, 2.55], { color: '#d8dad7' })
        b.box('earth', [0, 0.27, 0], [0.88, 0.06, 2.28], { color: SOIL })
        b.box('hedge', [0, 0.42, 0], [0.78, 0.3, 2.02], { color: HEDGE_MID })
        b.box('hedge', [0, 0.56, -0.46], [0.56, 0.22, 0.74], { color: HEDGE_DARK })
        b.box('hedge', [0, 0.54, 0.48], [0.54, 0.2, 0.72], { color: HEDGE_DARK })
        for (let fi = -3; fi <= 3; fi++) {
          const fc = bedColors[(fi + 4 + pi) % bedColors.length]
          b.box('paint', [((fi % 2) * 2 - 1) * 0.16, 0.62 + (Math.abs(fi) % 2) * 0.05, fi * 0.28], [0.15, 0.1, 0.15], { color: fc })
        }
      })
    }

    // 2. Seven concentric stepped circular white/light-grey amphitheatre tiers (step 0 rises 0.07 -> 0.15).
    for (let i = 0; i < STEPS; i++) {
      const r = STEP_OUTER_R - i * STEP_TREAD
      const yBot = i === 0 ? 0.07 : i * STEP_RISE
      const yTop = (i + 1) * STEP_RISE
      const h = yTop - yBot
      b.geometry('concrete', new THREE.CylinderGeometry(r, r, h, 48, 1, true), [0, yBot + h / 2, 0], { color: STEP_RISER })
      b.geometry('concrete', new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), [0, yTop, 0], { color: i % 2 === 0 ? STEP_LIGHT : '#d7dad8' })
      octagonalCollider(b, r, yBot, yTop)
    }

    // 3. Curved stepped terraced planter walls on the 4 diagonal quadrants (open N/S/E/W stepped approaches!).
    const Q = Math.PI / 180
    for (let k = 0; k < 4; k++) {
      const mid = (k * 90 + 45) * Q
      const tiers: [number, number, number, number][] = [
        [10.2, 11.15, 0.15, 0.82],
        [9.05, 10.0, 0.45, 1.18],
        [7.95, 8.85, 0.75, 1.48],
      ]
      tiers.forEach(([rIn, rOut, yB, yT], ti) => {
        const half = (20 - ti * 1.5) * Q
        addArcBand(b, 'concrete', rIn, rOut, yB, yT, mid - half, mid + half, ti % 2 === 0 ? '#d8dad8' : '#cccfcd', 8)
        addArcBand(b, 'hedge', rIn + 0.12, rOut - 0.12, yT - 0.04, yT + 0.24, mid - half + 0.02, mid + half - 0.02, ti === 1 ? HEDGE_DARK : HEDGE_MID, 8)
        for (let fi = -2; fi <= 2; fi++) {
          const fa = mid + (fi * half) / 2.8
          const fr = (rIn + rOut) / 2 + (fi % 2 === 0 ? 0.1 : -0.08)
          b.box('paint', [Math.cos(fa) * fr, yT + 0.27, -Math.sin(fa) * fr], [0.18, 0.1, 0.18], {
            color: ['#e03a82', '#f2c521', '#f05c2b', '#f7f4ec', '#a855f7'][(fi + 3 + ti + k) % 5],
          })
        }
        const rMid = (rIn + rOut) / 2
        const chord = 2 * rMid * Math.sin(half)
        b.collider(
          [Math.cos(mid) * rMid, (yB + yT) / 2, -Math.sin(mid) * rMid],
          [rOut - rIn + 0.14, yT - yB + 0.25, chord * 1.04],
          [0, mid, 0],
        )
      })
    }

    // 4. Upper circular terrace deck & calm sleek dark architectural reflecting basin (no jets).
    b.geometry('concrete', new THREE.CircleGeometry(DECK_R, 48).rotateX(-Math.PI / 2), [0, DECK_Y + 0.005, 0], { color: '#e6e7e5' })
    const POOL_R = 4.35
    b.geometry('granite', new THREE.TorusGeometry(POOL_R, 0.24, 8, 40).rotateX(Math.PI / 2), [0, DECK_Y + 0.16, 0], { color: CONCRETE_DARK })
    b.geometry('concrete', new THREE.TorusGeometry(POOL_R + 0.17, 0.11, 6, 40).rotateX(Math.PI / 2), [0, DECK_Y + 0.08, 0], { color: '#dfe3e6' })
    b.geometry('granite', new THREE.CircleGeometry(POOL_R - 0.08, 40).rotateX(-Math.PI / 2), [0, DECK_Y + 0.02, 0], { color: '#142430' })
    b.geometry('water', new THREE.CircleGeometry(POOL_R - 0.1, 40).rotateX(-Math.PI / 2), [0, DECK_Y + 0.14, 0], { color: '#1e5268' })
    b.box('granite', [0, DECK_Y + 0.22, 0], [3.2, 0.44, 3.2], { color: CONCRETE_DARK, collide: true })
    // Subtle warm golden architectural uplights flanking the 4 cardinal monolith faces.
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2
      b.box('lampGlow', [Math.cos(a) * 2.6, DECK_Y + 0.16, Math.sin(a) * 2.6], [0.28, 0.06, 0.28], { color: '#ffe4a8' })
    }

    // 5. Iconic 26 m monolithic concrete tower: 4 tall corner blades + dark vertical recessed core slits.
    const SHAFT_TOP = 25.4
    const SHAFT_H = SHAFT_TOP - DECK_Y
    const SHAFT_CY = DECK_Y + SHAFT_H / 2
    b.box('concrete', [0, SHAFT_CY, 0], [1.62, SHAFT_H, 1.62], { color: SLIT_CORE, collide: true })
    for (let k = 0; k < 4; k++) {
      b.at([0, 0, 0], (k * Math.PI) / 2, () => {
        b.box('lampGlow', [0, 14.5, 0.84], [0.1, 14.5, 0.04], { color: '#ffdfa4' })
      })
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        b.box('concrete', [sx * 0.86, SHAFT_CY, sz * 0.86], [0.88, SHAFT_H, 0.88], { color: CONCRETE_LIGHT })
        b.box('concrete', [sx * 1.24, SHAFT_CY, sz * 1.24], [0.16, SHAFT_H, 0.16], { color: CONCRETE_MID })
      }
    }

    // 6. Four sweeping flaring curved buttress fins radiating from the 4 diagonal corners into the pool plinth.
    const finOuterGeo = makeButtressGeo(0.24, 3.85, 1.48, 6.7)
    const finSideGeo = makeButtressGeo(0.45, 3.4, 1.22, 5.2)
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 2 + Math.PI / 4
      b.at([0, DECK_Y, 0], ang, () => {
        b.geometry('concrete', finSideGeo, [0, 0, 0], { color: CONCRETE_MID })
        b.geometry('granite', finOuterGeo, [0, 0, 0], { color: CONCRETE_DARK })
        b.collider([2.25, 1.6, 0], [2.2, 3.2, 0.9])
      })
    }

    // 7. Flat monolithic squared architectural crown cap (NO dome, NO spire).
    b.box('concrete', [0, SHAFT_TOP + 0.3, 0], [2.78, 0.6, 2.78], { color: CONCRETE_LIGHT })
    b.box('concrete', [0, SHAFT_TOP + 0.04, 0], [2.88, 0.12, 2.88], { color: CONCRETE_DARK })
    b.box('concrete', [0, SHAFT_TOP + 0.64, 0], [2.2, 0.1, 2.2], { color: CONCRETE_MID })

    const dialY = CLOCK_TOWER.clockY
    for (let k = 0; k < 4; k++) {
      b.at([0, dialY, 0], (k * Math.PI) / 2, () => {
        b.box('granite', [0, 0, 1.28], [1.96, 2.08, 0.1], { color: CONCRETE_DARK })
      })
    }

    // Warm subtle night pool across the stepped amphitheatre plaza & outer terracotta apron.
    b.quad('lampPool', [[-15.5, 0.078, 15.5], [15.5, 0.078, 15.5], [15.5, 0.078, -15.5], [-15.5, 0.078, -15.5]], {
      uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
      color: '#ffe8be',
    })
  })
}

/** Minimalist dark architectural clock dial matching the real SSN Clock Tower monolith. */
function paintClockDial(): THREE.CanvasTexture {
  const S = 512, [canvas, g] = makeCanvas(S, S)
  const c = S / 2, r = S * 0.45
  g.fillStyle = '#252b31'
  g.fillRect(0, 0, S, S)
  g.strokeStyle = '#cfd4d8'
  g.lineWidth = 10
  g.beginPath()
  g.arc(c, c, r, 0, Math.PI * 2)
  g.stroke()

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2
    const major = i % 3 === 0
    g.strokeStyle = major ? '#f4f4f0' : '#aeb5bc'
    g.lineWidth = major ? 18 : 9
    g.lineCap = 'butt'
    g.beginPath()
    g.moveTo(c + Math.cos(a) * (r - 22), c + Math.sin(a) * (r - 22))
    g.lineTo(c + Math.cos(a) * (r - (major ? 74 : 50)), c + Math.sin(a) * (r - (major ? 74 : 50)))
    g.stroke()
  }

  g.strokeStyle = '#f8f9fa'
  g.lineCap = 'round'
  g.lineWidth = 22
  g.beginPath()
  g.moveTo(c, c)
  g.lineTo(c - r * 0.44, c - r * 0.25)
  g.stroke()
  g.lineWidth = 15
  g.beginPath()
  g.moveTo(c, c)
  g.lineTo(c + r * 0.56, c - r * 0.36)
  g.stroke()
  g.fillStyle = '#f8f9fa'
  g.beginPath()
  g.arc(c, c, 20, 0, Math.PI * 2)
  g.fill()

  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function ClockFaces() {
  const { mesh, mat, geo } = useMemo(() => {
    const tex = paintClockDial()
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.1 })
    mat.onBeforeCompile = (s) => {
      s.uniforms.uNight = kitUniforms.uNight
      s.fragmentShader = `uniform float uNight;\n${s.fragmentShader}`.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.18 + 0.85 * uNight);',
      )
    }
    mat.customProgramCacheKey = () => 'ssn-clock-dial-monolith'
    const geo = new THREE.PlaneGeometry(1.76, 1.76)
    const mesh = new THREE.Group()
    mesh.name = 'clock-faces'
    const [cx, cz] = CLOCK_TOWER.center
    const y = CLOCK_TOWER.clockY
    const off = 1.35
    const sides: [number, number, number][] = [
      [cx, cz + off, 0],
      [cx, cz - off, Math.PI],
      [cx + off, cz, Math.PI / 2],
      [cx - off, cz, -Math.PI / 2],
    ]
    for (const [x, z, ry] of sides) {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, y, z)
      m.rotation.y = ry
      m.matrixAutoUpdate = false
      m.updateMatrix()
      mesh.add(m)
    }
    return { mesh, mat, geo }
  }, [])
  useEffect(() => () => {
    geo.dispose()
    mat.map?.dispose()
    mat.dispose()
  }, [geo, mat])
  return <primitive object={mesh} dispose={null} />
}
