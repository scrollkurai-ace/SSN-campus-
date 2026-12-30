import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Batch, BatchMesh, Colliders, kitUniforms, rng, type BoxCollider } from '../../kit'
import { makeCanvas } from '../../kit/textures'

const PILLAR_R = 10.1
const PILLAR_SIZE = 0.66
const PILLAR_H = 3.25
const WALK_W = 2.6
const HEDGE_W = 0.88
const HEDGE_H = 0.68

/** 4 pillars per quadrant leaving wide ±14° open archways (4.22 m clear) on N/S/E/W! */
const PILLAR_ANGLES_DEG = (() => {
  const out: number[] = []
  for (let q = 0; q < 4; q++) {
    const base = q * 90
    for (const d of [14, 35, 55, 76]) out.push(base + d)
  }
  return out
})()

/** Cardinal stone-tiled walkways radiating from the inner paver ring (`r = 6.2 m`) + connectors to Clock Tower & Central Library. */
const WALKWAYS = [
  { id: 'n', x0: -WALK_W / 2, x1: WALK_W / 2, z0: -48.3, z1: -6.2, axis: 'z' as const },        // -> north promenade turn
  { id: 'ct-e', x0: -WALK_W / 2, x1: 40.2, z0: -48.3, z1: -48.3 + WALK_W, axis: 'x' as const }, // -> east promenade to Clock Tower
  { id: 'ct-n', x0: 37.6, x1: 40.2, z0: -51.4, z1: -48.3, axis: 'z' as const },                 // -> onto Clock Tower apron [38.9, -65.4]
  { id: 's', x0: -WALK_W / 2, x1: WALK_W / 2, z0: 6.2, z1: 46.1, axis: 'z' as const },          // -> ECE Dept
  { id: 'e', x0: 6.2, x1: 23.3, z0: -WALK_W / 2, z1: WALK_W / 2, axis: 'x' as const },          // -> CDC
  { id: 'w', x0: -15.2, x1: -6.2, z0: -WALK_W / 2, z1: WALK_W / 2, axis: 'x' as const },        // -> Admin Block
  { id: 'lib-w', x0: 1.3, x1: 16.0, z0: 25.0 - WALK_W / 2, z1: 25.0 + WALK_W / 2, axis: 'x' as const }, // Fountain south -> Central Library
  { id: 'lib-n', x0: 30.5 - WALK_W / 2, x1: 30.5 + WALK_W / 2, z0: 5.9, z1: 14.0, axis: 'z' as const }, // CDC -> Central Library
  { id: 'lib-s', x0: 30.5 - WALK_W / 2, x1: 30.5 + WALK_W / 2, z0: 36.0, z1: 46.1, axis: 'z' as const }, // Central Library -> ECE
]

/** Procedural cream/grey stacked-stone ashlar pillar texture (`9b812dec.jpg`). */
function makeAshlarTexture(): THREE.CanvasTexture {
  const S = 256
  const [canvas, g] = makeCanvas(S, S)
  const r = rng(404)
  g.fillStyle = '#9b968e'
  g.fillRect(0, 0, S, S)
  const rows = 8
  const rh = S / rows
  const tones = ['#dad3c8', '#cfc7ba', '#e1dbd0', '#c7bfb2', '#d3ccc0']
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : S / 4
    const cols = 2
    const cw = S / cols
    for (let c = -1; c <= cols; c++) {
      g.fillStyle = tones[Math.floor(r() * tones.length)]
      const x = c * cw + offset + 3
      const y = row * rh + 3
      g.fillRect(x, y, cw - 6, rh - 6)
      // Subtle top bevel & stone speckle.
      g.fillStyle = 'rgba(255,255,255,0.18)'
      g.fillRect(x, y, cw - 6, 3)
      g.fillStyle = 'rgba(60,55,48,0.12)'
      g.fillRect(x, y + rh - 9, cw - 6, 3)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(1, 2.2)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Procedural tiled grey walkway paving texture matching `7158da16.jpg`. */
function makeTileWalkTexture(rx: number, ry: number): THREE.CanvasTexture {
  const S = 256
  const [canvas, g] = makeCanvas(S, S)
  const r = rng(612)
  g.fillStyle = '#73797f'
  g.fillRect(0, 0, S, S)
  const cols = 4, rows = 4
  const cw = S / cols, rh = S / rows
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const shade = 178 + Math.floor((r() - 0.5) * 18)
      g.fillStyle = `rgb(${shade}, ${shade - 1}, ${shade - 4})`
      g.fillRect(x * cw + 3, y * rh + 3, cw - 6, rh - 6)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(rx, ry)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Builds a curved arc slab between `rIn..rOut` and angles `a0..a1` at `y0..y1`. */
function arcSlab(rIn: number, rOut: number, y0: number, y1: number, a0: number, a1: number, seg = 16): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, rOut, a0, a1, false)
  shape.absarc(0, 0, rIn, a1, a0, true)
  shape.closePath()
  const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: seg })
  g.rotateX(-Math.PI / 2)
  g.translate(0, y0, 0)
  g.computeVertexNormals()
  return g
}

/**
 * Exact iconic SSN Circular Fountain & Bougainvillea Pergola Hub (`[0, 0]`):
 * - 4 lush emerald quarter-circle lawns (`y = 0.025`)
 * - 28 radial grey stone wedge pavers with green grass joints (`r = 4.3..6.2 m, y = 0.055`)
 * - 4 straight grey tiled cardinal walkways (`width = 2.6 m, y = 0.058`) linking N (Clock Tower), S (ECE), E (CDC), W (Admin)
 * - Low trimmed bright-green hedges framing both sides of all 4 paths & quarter-circle borders
 * - 16 stacked-stone pillars (`r = 10.1 m`) w/ wrought-iron inner lanterns + helical woody vines
 * - Dark teal wooden pergola trellis ring (`#14695d`, `y = 3.25..3.58 m`)
 * - Thick billowing 360° bougainvillea canopy (`InstancedMesh`, ~1,120 magenta/pink/purple/leaf clusters)
 * - Golden bollard path lights & soft amber/green night lawn uplight pools
 */
export function BougainvilleaGarden() {
  const data = useMemo(() => {
    const b = new Batch()
    const ashlarTex = makeAshlarTexture()
    const pillarGeo = new THREE.BoxGeometry(PILLAR_SIZE, PILLAR_H + 0.2, PILLAR_SIZE)
    const pillarMat = new THREE.MeshStandardMaterial({ map: ashlarTex, roughness: 0.85, metalness: 0.0 })

    // 1. Inner radial stone paver ring (`r = 4.3..6.2 m`): grass joint backing disc at 0.025 + 28 stone wedges at 0.055.
    b.geometry('grass', new THREE.RingGeometry(4.2, 6.26, 48).rotateX(-Math.PI / 2), [0, 0.025, 0], { color: '#3b6d29' })
    const N_WEDGES = 28
    const wedgeGap = 0.022
    for (let i = 0; i < N_WEDGES; i++) {
      const a0 = (i / N_WEDGES) * Math.PI * 2 + wedgeGap
      const a1 = ((i + 1) / N_WEDGES) * Math.PI * 2 - wedgeGap
      const tone = i % 2 === 0 ? '#c3c6c8' : '#b7bbbf'
      b.geometry('concrete', arcSlab(4.36, 6.18, 0.026, 0.055, a0, a1, 3), [0, 0, 0], { color: tone })
    }
    // Outer stone curb border separating inner paver ring from quarter lawns.
    b.geometry('concrete', new THREE.RingGeometry(6.18, 6.3, 56).rotateX(-Math.PI / 2), [0, 0.06, 0], { color: '#cfd3d6' })

    // 2. Four lush emerald quarter-circle lawns (`y = 0.025`, `r = 6.28..10.45 m`, cleared around cardinal paths).
    const uplightLens: [number, number, string][] = []
    const lanternGlass: [number, number, number, number][] = []
    for (let q = 0; q < 4; q++) {
      const mid = q * (Math.PI / 2) + Math.PI / 4
      const half = Math.PI / 4 - 0.14
      b.geometry('grass', arcSlab(6.28, 10.45, 0.0, 0.026, mid - half, mid + half, 14), [0, 0, 0], { color: '#2f6e26' })

      // Soft curved green-gold garden uplights nestled inside each quarter-circle lawn (`7158da16.jpg`).
      const lx = Math.cos(mid) * 8.4
      const lz = -Math.sin(mid) * 8.4
      b.quad(
        'lampPool',
        [[lx - 2.8, 0.068, lz + 2.8], [lx + 2.8, 0.068, lz + 2.8], [lx + 2.8, 0.068, lz - 2.8], [lx - 2.8, 0.068, lz - 2.8]],
        { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], color: q % 2 === 0 ? '#90ee70' : '#ffb845' },
      )
      // Recessed dark-iron spotlight housing (no floating white rectangle on the grass!).
      b.tube('steel', [lx, -0.02, lz], [lx, 0.055, lz], 0.22, { r2: 0.18, seg: 10, caps: true, color: '#1f252c' })
      uplightLens.push([lx, lz, q % 2 === 0 ? '#78e05a' : '#ffab2e'])

      // Curved inner bright-green hedge bordering each quarter-circle lawn edge (`r = 6.36..7.06`).
      const hHalf = Math.PI / 4 - 0.26
      b.geometry('hedge', arcSlab(6.36, 7.06, -0.05, HEDGE_H, mid - hHalf, mid + hHalf, 12), [0, 0, 0], { color: '#4c8429' })
      b.geometry('hedge', arcSlab(6.42, 7.0, HEDGE_H - 0.06, HEDGE_H + 0.06, mid - hHalf + 0.02, mid + hHalf - 0.02, 12), [0, 0, 0], { color: '#69a233' })
    }

    // 3. Four straight tiled stone cardinal walkways (`y = 0.058`) + low trimmed hedges + golden bollard lights.
    const tileMats: THREE.MeshStandardMaterial[] = []
    const tileGeos: THREE.BufferGeometry[] = []
    const tileMeshes: THREE.Mesh[] = []
    const colliders: BoxCollider[] = []

    const addHedgeRun = (x0: number, x1: number, z0: number, z1: number) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
      const w = x1 - x0, d = z1 - z0
      if (w < 0.25 || d < 0.25) return
      b.box('hedge', [cx, HEDGE_H / 2 - 0.03, cz], [w, HEDGE_H + 0.06, d], { color: '#4b8228' })
      b.box('hedge', [cx, HEDGE_H + 0.02, cz], [Math.max(0.18, w - 0.1), 0.12, Math.max(0.18, d - 0.1)], { color: '#68a333' })
      colliders.push({ p: [cx, HEDGE_H / 2, cz], h: [w / 2, HEDGE_H / 2, d / 2] })
    }

    for (const wk of WALKWAYS) {
      const w = wk.x1 - wk.x0, d = wk.z1 - wk.z0
      const cx = (wk.x0 + wk.x1) / 2, cz = (wk.z0 + wk.z1) / 2
      const tex = makeTileWalkTexture(wk.axis === 'x' ? w / 2.6 : 1.0, wk.axis === 'z' ? d / 2.6 : 1.0)
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82, metalness: 0.0 })
      const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
      const mesh = new THREE.Mesh(geo, mat)
      mesh.position.set(cx, 0.058, cz)
      mesh.receiveShadow = true
      mesh.matrixAutoUpdate = false
      mesh.updateMatrix()
      tileMats.push(mat); tileGeos.push(geo); tileMeshes.push(mesh)

      // Subtle pale stone edging strips along both sides of each cardinal/connector walkway (`y = 0.062`).
      const edgeOff = WALK_W / 2 + 0.07
      if (wk.axis === 'z') {
        for (const s of [-1, 1]) {
          b.box('concrete', [cx + s * edgeOff, 0.062, cz], [0.14, 0.02, d], { color: '#d6d9dc' })
          const hx0 = s < 0 ? wk.x0 - 0.14 - HEDGE_W : wk.x1 + 0.14
          const hx1 = hx0 + HEDGE_W
          if (wk.id === 'n') {
            addHedgeRun(hx0, hx1, -42.0, -11.4)
            addHedgeRun(hx0, hx1, -9.0, -6.5)
          } else if (wk.id === 's') {
            addHedgeRun(hx0, hx1, 6.5, 9.0)
            if (s < 0) {
              addHedgeRun(hx0, hx1, 11.4, Math.min(44.2, wk.z1 - 1.2))
            } else {
              // Gap at z = 22.8..27.2 so players walk straight east into Central Library!
              addHedgeRun(hx0, hx1, 11.4, 22.8)
              addHedgeRun(hx0, hx1, 27.2, Math.min(44.2, wk.z1 - 1.2))
            }
          } else if (wk.id === 'lib-n' || wk.id === 'lib-s') {
            addHedgeRun(hx0, hx1, wk.z0 + 0.8, wk.z1 - 0.8)
          }
        }
        if (wk.id === 'n' || wk.id === 's') {
          const stepStart = wk.id === 'n' ? -13.0 : 12.6
          const stepEnd = wk.id === 'n' ? -40.0 : 42.0
          const dir = wk.id === 'n' ? -1 : 1
          for (let z = stepStart; dir * (z - stepEnd) <= 0.1; z += dir * 7.2) {
            for (const s of [-1, 1]) {
              if (wk.id === 's' && s > 0 && z > 22.0 && z < 28.0) continue
              const bx = s * (WALK_W / 2 + 1.22)
              b.box('steel', [bx, 0.36, z], [0.12, 0.72, 0.12], { color: '#2b323a' })
              b.box('steel', [bx, 0.84, z], [0.18, 0.04, 0.18], { color: '#1b1f24' })
              lanternGlass.push([bx, 0.76, z, 0.12])
              b.quad('lampPool', [[bx - 1.6, 0.072, z + 1.6], [bx + 1.6, 0.072, z + 1.6], [bx + 1.6, 0.072, z - 1.6], [bx - 1.6, 0.072, z - 1.6]], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], color: '#ffb94d' })
            }
          }
        }
      } else {
        for (const s of [-1, 1]) {
          b.box('concrete', [cx, 0.062, cz + s * edgeOff], [w, 0.02, 0.14], { color: '#d6d9dc' })
          const hz0 = s < 0 ? wk.z0 - 0.14 - HEDGE_W : wk.z1 + 0.14
          const hz1 = hz0 + HEDGE_W
          if (wk.id === 'e') {
            addHedgeRun(6.5, 9.0, hz0, hz1)
            addHedgeRun(11.4, wk.x1 - 1.2, hz0, hz1)
          } else if (wk.id === 'w') {
            addHedgeRun(-9.0, -6.5, hz0, hz1)
            addHedgeRun(wk.x0 + 1.2, -11.4, hz0, hz1)
          } else if (wk.id === 'lib-w') {
            addHedgeRun(wk.x0 + 1.2, wk.x1 - 1.0, hz0, hz1)
          }
        }
        if (wk.id === 'e' || wk.id === 'w') {
          const stepStart = wk.id === 'e' ? 12.6 : -12.6
          const stepEnd = wk.id === 'e' ? 21.0 : -14.2
          const dir = wk.id === 'e' ? 1 : -1
          for (let x = stepStart; dir * (x - stepEnd) <= 0.1; x += dir * 4.8) {
            for (const s of [-1, 1]) {
              const bz = s * (WALK_W / 2 + 1.22)
              b.box('steel', [x, 0.36, bz], [0.12, 0.72, 0.12], { color: '#2b323a' })
              b.box('steel', [x, 0.84, bz], [0.18, 0.04, 0.18], { color: '#1b1f24' })
              lanternGlass.push([x, 0.76, bz, 0.12])
              b.quad('lampPool', [[x - 1.6, 0.072, bz + 1.6], [x + 1.6, 0.072, bz + 1.6], [x + 1.6, 0.072, bz - 1.6], [x - 1.6, 0.072, bz - 1.6]], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], color: '#ffb94d' })
            }
          }
        }
      }
    }

    // 4. Sixteen stacked-stone pergola pillars (`r = 10.1 m`) + caps + wrought-iron inner lanterns + helical woody vines.
    const pillarPositions: THREE.Matrix4[] = []
    const dummy = new THREE.Object3D()
    for (let i = 0; i < PILLAR_ANGLES_DEG.length; i++) {
      const a = (PILLAR_ANGLES_DEG[i] * Math.PI) / 180
      const px = Math.cos(a) * PILLAR_R
      const pz = Math.sin(a) * PILLAR_R
      const ry = -a + Math.PI / 2

      dummy.position.set(px, PILLAR_H / 2 - 0.1, pz)
      dummy.rotation.set(0, ry, 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      pillarPositions.push(dummy.matrix.clone())

      b.at([px, 0, pz], ry, () => {
        // Plinth base & chamfered cap.
        b.box('concrete', [0, 0.06, 0], [0.84, 0.52, 0.84], { color: '#c4beb3' })
        b.box('concrete', [0, PILLAR_H + 0.06, 0], [0.84, 0.16, 0.84], { color: '#d4cec2' })

        // Classic dark wrought-iron wall lantern facing inward toward the fountain (`local -z` = inward).
        const lz = -PILLAR_SIZE / 2 - 0.14
        b.box('steel', [0, 2.38, -PILLAR_SIZE / 2 - 0.05], [0.06, 0.06, 0.16], { color: '#1b1f24' })
        b.box('steel', [0, 2.28, lz], [0.22, 0.04, 0.22], { color: '#1b1f24' })
        b.box('steel', [0, 2.02, lz], [0.22, 0.04, 0.22], { color: '#1b1f24' })
        b.box('steel', [0, 2.36, lz], [0.12, 0.1, 0.12], { color: '#1b1f24' })
      })
      const lxW = px - Math.sin(ry) * (PILLAR_SIZE / 2 + 0.14)
      const lzW = pz - Math.cos(ry) * (PILLAR_SIZE / 2 + 0.14)
      lanternGlass.push([lxW, 2.15, lzW, 0.16])

      // Subtle warm glow pool at inner base of every pillar lantern.
      const gx = Math.cos(a) * (PILLAR_R - 1.1)
      const gz = Math.sin(a) * (PILLAR_R - 1.1)
      b.quad('lampPool', [[gx - 2.0, 0.069, gz + 2.0], [gx + 2.0, 0.069, gz + 2.0], [gx + 2.0, 0.069, gz - 2.0], [gx - 2.0, 0.069, gz - 2.0]], { uv: [[0, 0], [1, 0], [1, 1], [0, 1]], color: '#ffb53d' })

      // Gnarled brown woody bougainvillea vines wrapping cleanly OUTSIDE the square pillar corners (`r = 0.48 m`).
      const vinePts: THREE.Vector3[] = []
      const turnOffset = (i % 3) * 1.1
      for (let s = 0; s <= 24; s++) {
        const t = s / 24
        const ang = t * Math.PI * 2.2 + turnOffset
        const vr = PILLAR_SIZE * 0.72 + (t > 0.8 ? (t - 0.8) * 1.8 : 0.0)
        vinePts.push(new THREE.Vector3(px + Math.cos(ang) * vr, 0.08 + t * 3.38, pz + Math.sin(ang) * vr))
      }
      const vineGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vinePts), 24, 0.052, 6, false)
      b.geometry('timber', vineGeo, [0, 0, 0], { color: i % 2 === 0 ? '#5c4132' : '#4a3427' })

      colliders.push({ p: [px, PILLAR_H / 2, pz], h: [0.38, PILLAR_H / 2 + 0.2, 0.38] })
    }

    const pillarMesh = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarPositions.length)
    pillarPositions.forEach((m, idx) => pillarMesh.setMatrixAt(idx, m))
    pillarMesh.instanceMatrix.needsUpdate = true
    pillarMesh.castShadow = true
    pillarMesh.receiveShadow = true
    pillarMesh.name = 'pergola-pillars'

    // 5. Dark teal/green wooden pergola trellis ring (`#14695d` / `#0e4f46`, `y = 3.25..3.58 m`).
    const TEAL = '#14695d'
    const TEAL_DARK = '#0e4f46'
    for (const [rBeam, wBeam, hBeam, yBeam, col] of [
      [9.02, 0.18, 0.22, 3.34, TEAL_DARK],
      [10.1, 0.28, 0.26, 3.34, TEAL],
      [11.18, 0.18, 0.22, 3.34, TEAL_DARK],
      [9.56, 0.12, 0.12, 3.52, TEAL],
      [10.64, 0.12, 0.12, 3.52, TEAL],
    ] as const) {
      b.geometry('timber', new THREE.TorusGeometry(rBeam, wBeam * 0.55, 6, 64).rotateX(Math.PI / 2), [0, yBeam, 0], { color: col })
      void hBeam
    }
    // 48 radial rafters spanning r = 8.75..11.45 m across the ring.
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2
      const rx = Math.cos(a) * PILLAR_R
      const rz = Math.sin(a) * PILLAR_R
      b.box('timber', [rx, 3.52, rz], [2.75, 0.11, 0.1], { rot: [0, -a, 0], color: i % 2 === 0 ? TEAL : TEAL_DARK })
    }

    // 6. Thick billowing 360° Bougainvillea canopy (`InstancedMesh`, 1,120 soft organic clusters!).
    const r = rng(991)
    const COUNT = 1120
    const clusterGeo = new THREE.IcosahedronGeometry(0.56, 1)
    const clusterMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.0 })
    // Subtle dark-warm ambient floor on bracts at night so the magenta halo stays unmistakable.
    clusterMat.onBeforeCompile = (s) => {
      s.uniforms.uNight = kitUniforms.uNight
      s.fragmentShader = `uniform float uNight;\n${s.fragmentShader}`.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNight * 0.18;',
      )
    }
    clusterMat.customProgramCacheKey = () => 'ssn-bougainvillea-canopy'

    const canopyMesh = new THREE.InstancedMesh(clusterGeo, clusterMat, COUNT)
    canopyMesh.name = 'bougainvillea-canopy'
    const palette = [
      '#d11d7c', '#d11d7c', // rich magenta
      '#e83e91', '#e83e91', // vibrant deep pink
      '#7e1f7b', '#7e1f7b', // royal purple
      '#5a165b',            // deep plum
      '#b81d6c',            // crimson-magenta
      '#1f4a28', '#295d32', // lush dark green leaf mix
    ]
    const color = new THREE.Color()
    const inst = new THREE.Object3D()
    for (let i = 0; i < COUNT; i++) {
      const a = (i / COUNT) * Math.PI * 2 + (r() - 0.5) * 0.12
      const cardinalDist = Math.abs((((a * 180) / Math.PI + 45) % 90) - 45) // 45 at cardinal axes, 0 at diagonals
      const nearArch = cardinalDist > 33 // extra lush floral mounds crowning the 4 entrance arches (`9b812dec.jpg`)!

      const rad = 8.4 + r() * 3.7
      const edgeT = Math.abs(rad - 10.25) / 1.85 // 0 center of ring, 1 inner/outer rim drape
      const archBoost = nearArch ? 0.45 * (1 - edgeT * 0.4) : 0
      const drape = edgeT > 0.65 ? -(edgeT - 0.65) * 1.45 * r() : 0
      const y = 3.55 + (1 - edgeT * 0.55) * (0.45 + r() * 0.95) + archBoost + drape

      const sx = 0.72 + r() * 0.78
      const sy = 0.46 + r() * 0.44
      const sz = 0.72 + r() * 0.78
      inst.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad)
      inst.rotation.set(r() * 3.14, r() * 6.28, r() * 3.14)
      inst.scale.set(sx, sy, sz)
      inst.updateMatrix()
      canopyMesh.setMatrixAt(i, inst.matrix)

      // Darker green foliage tucked underneath, vivid magenta/pink/purple across top & sides!
      const isUnder = y < 3.72 && r() < 0.58
      color.set(isUnder ? '#1f4a28' : palette[Math.floor(r() * palette.length)])
      color.offsetHSL((r() - 0.5) * 0.025, 0, (r() - 0.5) * 0.07)
      canopyMesh.setColorAt(i, color)
    }
    canopyMesh.instanceMatrix.needsUpdate = true
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true
    canopyMesh.castShadow = false
    canopyMesh.receiveShadow = true

    // Warm amber-gold instanced lantern glass panes & bollard tops + subtle recessed ground spotlight lenses (never stark white!).
    const glowGeo = new THREE.BoxGeometry(1, 1, 1)
    const glowMat = new THREE.MeshStandardMaterial({ color: '#e6b85c', emissive: '#ff9d1c', emissiveIntensity: 0.4, roughness: 0.35 })
    glowMat.onBeforeCompile = (s) => {
      s.uniforms.uNight = kitUniforms.uNight
      s.fragmentShader = `uniform float uNight;\n${s.fragmentShader}`.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3( 1.0, 0.62, 0.14 ) * uNight * 1.15;',
      )
    }
    glowMat.customProgramCacheKey = () => 'ssn-amber-lantern-glass'
    const lanternMesh = new THREE.InstancedMesh(glowGeo, glowMat, lanternGlass.length)
    lanternGlass.forEach(([x, y, z, sz], idx) => {
      inst.position.set(x, y, z); inst.rotation.set(0, 0, 0); inst.scale.set(sz, sz * 1.35, sz); inst.updateMatrix()
      lanternMesh.setMatrixAt(idx, inst.matrix)
    })
    lanternMesh.instanceMatrix.needsUpdate = true
    lanternMesh.name = 'pergola-amber-lanterns'

    const lensGeo = new THREE.CircleGeometry(0.14, 12).rotateX(-Math.PI / 2)
    const lensMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
    const lensMesh = new THREE.InstancedMesh(lensGeo, lensMat, uplightLens.length)
    uplightLens.forEach(([lx, lz, col], idx) => {
      inst.position.set(lx, 0.058, lz); inst.rotation.set(0, 0, 0); inst.scale.set(1, 1, 1); inst.updateMatrix()
      lensMesh.setMatrixAt(idx, inst.matrix)
      lensMesh.setColorAt(idx, color.set(col))
    })
    lensMesh.instanceMatrix.needsUpdate = true
    if (lensMesh.instanceColor) lensMesh.instanceColor.needsUpdate = true
    lensMesh.name = 'garden-uplight-lenses'

    return { b, pillarMesh, pillarGeo, pillarMat, ashlarTex, canopyMesh, clusterGeo, clusterMat, lanternMesh, glowGeo, glowMat, lensMesh, lensGeo, lensMat, tileMeshes, tileGeos, tileMats, colliders }
  }, [])

  useEffect(() => () => {
    data.pillarGeo.dispose()
    data.pillarMat.dispose()
    data.ashlarTex.dispose()
    data.clusterGeo.dispose()
    data.clusterMat.dispose()
    data.glowGeo.dispose()
    data.glowMat.dispose()
    data.lensGeo.dispose()
    data.lensMat.dispose()
    data.tileGeos.forEach((g) => g.dispose())
    data.tileMats.forEach((m) => { m.map?.dispose(); m.dispose() })
  }, [data])

  return (
    <group name="bougainvillea-garden" dispose={null}>
      <BatchMesh batch={data.b} />
      {data.tileMeshes.map((m) => <primitive key={m.uuid} object={m} dispose={null} />)}
      <primitive object={data.pillarMesh} dispose={null} />
      <primitive object={data.canopyMesh} dispose={null} />
      <primitive object={data.lanternMesh} dispose={null} />
      <primitive object={data.lensMesh} dispose={null} />
      <Colliders list={data.colliders} />
    </group>
  )
}
