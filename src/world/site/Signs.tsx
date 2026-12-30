import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { uiChime } from '../../env'
import { openPlaque } from '../../game/session'
import type { PlaqueId } from '../../game/supabase'
import { kitUniforms, type Batch } from '../../kit'
import { makeCanvas } from '../../kit/textures'
import type { P3 } from '../../types'
import { ALUMNI_AVENUE } from '../ssnLandmarks'

type Way = 'left' | 'right' | 'up'
type Line = readonly [string, Way]
interface Totem { p: P3; ry: number; front: readonly Line[]; back: readonly Line[] }

const SSN_BLUE = '#0b3d91'
const SSN_DEEP = '#072863'
const GOLD = '#d99b26'

export const TOTEM = { w: 1.3, h: 2.55 }
export const TOTEMS: Totem[] = [
  { p: [438, 0, 5.5], ry: -Math.PI / 2, front: [['Clock Tower', 'up'], ['SACE / iFound', 'right'], ['Gents Hostel', 'left']], back: [['OMR Gate', 'up'], ['Bus Bay', 'right'], ['Parking', 'left']] },
  { p: [176, 0, -24], ry: -Math.PI / 2, front: [['Alumni Ave', 'up'], ['CSE / OAT', 'left'], ['SoM / Aud', 'right']], back: [['OMR Gate', 'up'], ['iFound', 'right'], ['Alumni Tree', 'right']] },
  { p: [22, 0, -18], ry: 0, front: [['Library / ECE', 'up'], ['Chemical / Bio', 'left'], ['Mech Grounds', 'right']], back: [['Clock Tower', 'right'], ['Ashwins Store', 'left'], ['Ladies Hostel', 'left']] },
  { p: [-112, 0, 22], ry: Math.PI / 2, front: [['Main Canteen', 'up'], ['Sports Complex', 'up'], ['SW Lakefront', 'left']], back: [['Clock Tower', 'up'], ['CSE / OAT', 'right'], ['Ashwins', 'left']] },
]

export const BOARD: { p: P3; ry: number; w: number; h: number } = { p: [168, 0, -40.5], ry: 0, w: 2.2, h: 1.15 }

export function buildSignFrames(b: Batch): void {
  for (const { p, ry } of TOTEMS) {
    b.at(p, ry, () => {
      b.box('concrete', [0, 0.06, 0], [TOTEM.w + 0.34, 0.12, 0.54], { color: '#c8c3b8', omit: 'y' })
      b.box('paint', [0, 0.12 + TOTEM.h / 2, 0], [TOTEM.w + 0.08, TOTEM.h, 0.18], { color: SSN_DEEP, omit: 'y' })
      b.box('paint', [0, 0.18 + TOTEM.h, 0], [TOTEM.w + 0.14, 0.1, 0.24], { color: GOLD })
      b.collider([0, 1.35, 0], [TOTEM.w + 0.1, 2.7, 0.24])
    })
  }
  const { p, ry, w, h } = BOARD
  b.at(p, ry, () => {
    for (const s of [-1, 1]) b.box('paint', [s * (w / 2 - 0.2), 0.95, -0.06], [0.08, 1.9, 0.08], { color: SSN_DEEP, omit: 'y' })
    b.box('paint', [0, 0.75 + h / 2, 0], [w + 0.1, h + 0.1, 0.06], { color: GOLD })
    b.collider([0, 1.0, 0], [w, 2.0, 0.18])
  })
  // Solid colliders synced with the 32 instanced Alumni Avenue pedestals (1996–2027).
  for (const pl of ALUMNI_AVENUE.plaques) {
    b.collider([pl.p[0], 0.62, pl.p[2]], [1.38, 1.32, 0.84])
  }
}

const CELL = 512
function arrow(g: CanvasRenderingContext2D, x: number, y: number, s: number, way: Way) {
  g.save(); g.translate(x, y); g.rotate({ up: 0, right: Math.PI / 2, left: -Math.PI / 2 }[way])
  g.lineWidth = s * 0.2; g.beginPath(); g.moveTo(0, s * 0.5); g.lineTo(0, -s * 0.42); g.moveTo(-s * 0.36, -s * 0.08); g.lineTo(0, -s * 0.46); g.lineTo(s * 0.36, -s * 0.08); g.stroke(); g.restore()
}
function fit(g: CanvasRenderingContext2D, text: string, size: number, width: number, weight = 700) {
  g.font = `${weight} ${size}px "Helvetica Neue", Arial, sans-serif`
  const w = g.measureText(text).width
  if (w > width) g.font = `${weight} ${(size * width) / w}px "Helvetica Neue", Arial, sans-serif`
}

function paintSignAtlas(): HTMLCanvasElement {
  const [canvas, g] = makeCanvas(CELL * 4, CELL * 5)
  g.textBaseline = 'middle'
  TOTEMS.flatMap((t) => [t.front, t.back]).forEach((lines, i) => {
    const x = (i % 4) * CELL, y = Math.floor(i / 4) * CELL * 2, H = CELL * 2
    g.fillStyle = SSN_BLUE; g.fillRect(x, y, CELL, H)
    g.fillStyle = '#f4f1ea'; g.fillRect(x, y, CELL, H * 0.24)
    g.fillStyle = GOLD; g.fillRect(x, y + H * 0.24, CELL, 10)
    g.fillStyle = SSN_DEEP; g.textAlign = 'center'
    fit(g, 'SSN', 102, CELL * 0.72, 800); g.fillText('SSN', x + CELL / 2, y + H * 0.095)
    fit(g, 'KALAVAKKAM · OMR', 42, CELL * 0.82, 600); g.fillText('KALAVAKKAM · OMR', x + CELL / 2, y + H * 0.178)
    g.fillStyle = g.strokeStyle = '#ffffff'; g.lineCap = g.lineJoin = 'round'
    lines.forEach(([text, way], k) => {
      const cy = y + H * (0.37 + k * 0.175), right = way === 'right'
      arrow(g, x + (right ? CELL - 62 : 62), cy, 64, way)
      g.textAlign = right ? 'right' : 'left'
      fit(g, text, 60, CELL - 150); g.fillText(text, x + (right ? CELL - 116 : 116), cy + 3)
      if (k < 2) { g.globalAlpha = 0.3; g.fillRect(x + 28, cy + H * 0.088, CELL - 56, 3); g.globalAlpha = 1 }
    })
  })
  const by = CELL * 4
  g.fillStyle = SSN_DEEP; g.fillRect(0, by, CELL * 2, CELL)
  g.strokeStyle = GOLD; g.lineWidth = 10; g.strokeRect(24, by + 24, CELL * 2 - 48, CELL - 48)
  g.fillStyle = '#fff5d8'; g.textAlign = 'center'
  fit(g, 'ALUMNI AVENUE', 108, CELL * 1.72, 800); g.fillText('ALUMNI AVENUE', CELL, by + CELL * 0.35)
  g.fillStyle = '#ffffff'; fit(g, 'All 32 Batches of SSN · 1996 – 2027', 48, CELL * 1.65, 500); g.fillText('All 32 Batches of SSN · 1996 – 2027', CELL, by + CELL * 0.62)
  g.fillStyle = GOLD; fit(g, 'CLICK OR PRESS E AT ANY PLAQUE', 36, CELL * 1.5, 700); g.fillText('CLICK OR PRESS E AT ANY PLAQUE', CELL, by + CELL * 0.8)
  return canvas
}

const PCELL = 256
const PCOLS = 8
const PROWS = 4
function paintPlaqueAtlas(): HTMLCanvasElement {
  const [canvas, g] = makeCanvas(PCELL * PCOLS, PCELL * PROWS)
  g.textBaseline = 'middle'
  ALUMNI_AVENUE.plaques.forEach((pl, idx) => {
    const col = idx % PCOLS
    const row = Math.floor(idx / PCOLS)
    const ox = col * PCELL
    const oy = row * PCELL
    const isCreator = pl.year === '2025'
    g.fillStyle = isCreator ? '#0b3d91' : SSN_DEEP
    g.fillRect(ox, oy, PCELL, PCELL)
    g.strokeStyle = isCreator ? '#ffd45c' : GOLD
    g.lineWidth = isCreator ? 10 : 7
    g.strokeRect(ox + 11, oy + 11, PCELL - 22, PCELL - 22)
    g.fillStyle = isCreator ? '#ffd45c' : GOLD
    g.textAlign = 'center'
    fit(g, isCreator ? 'CREATOR BATCH' : 'BATCH OF', 24, PCELL * 0.78, 700)
    g.fillText(isCreator ? 'CREATOR BATCH' : 'BATCH OF', ox + PCELL / 2, oy + PCELL * 0.22)
    g.fillStyle = '#ffffff'
    fit(g, pl.year, 82, PCELL * 0.82, 800)
    g.fillText(pl.year, ox + PCELL / 2, oy + PCELL * 0.5)
    g.fillStyle = '#ffe9ad'
    const sub = isCreator ? 'CHEME 2021–2025' : pl.title.toUpperCase()
    fit(g, sub, 22, PCELL * 0.82, 600)
    g.fillText(sub, ox + PCELL / 2, oy + PCELL * 0.78)
  })
  return canvas
}

function addNightGlow(m: THREE.MeshStandardMaterial, key: string, strength = 0.28) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = kitUniforms.uNight
    s.fragmentShader = `uniform float uNight;\n${s.fragmentShader}`.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uNight * ${strength};`,
    )
  }
  m.customProgramCacheKey = () => key
}

function makeTotemFaces(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const face = (p: P3, ry: number, w: number, y0: number, y1: number, out: number, [u0, v0, u1, v1]: readonly [number, number, number, number]) => {
    const c = Math.cos(ry), s = Math.sin(ry), base = pos.length / 3
    for (const [x, y, u, v] of [[-w / 2, y0, u0, v0], [w / 2, y0, u1, v0], [w / 2, y1, u1, v1], [-w / 2, y1, u0, v1]]) {
      pos.push(p[0] + x * c + out * s, p[1] + y, p[2] - x * s + out * c)
      nor.push(s, 0, c)
      uv.push(u, v)
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  TOTEMS.forEach((t, i) => [0, 1].forEach((k) => {
    const n = i * 2 + k, u = (n % 4) / 4, top = 1 - (Math.floor(n / 4) * 2) / 5
    face(t.p, t.ry + k * Math.PI, TOTEM.w, 0.16, 0.12 + TOTEM.h, 0.098, [u, top - 2 / 5, u + 0.25, top])
  }))
  face(BOARD.p, BOARD.ry, BOARD.w, 0.75, 0.75 + BOARD.h, 0.036, [0, 0, 0.5, 1 / 5])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const map = new THREE.CanvasTexture(paintSignAtlas())
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.5 })
  addNightGlow(m, 'ssn-site-signs')
  const mesh = new THREE.Mesh(g, m)
  mesh.name = 'ssn-signs'; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false
  return mesh
}

function makeAlumniPlaqueSystem() {
  const plaques = ALUMNI_AVENUE.plaques
  const count = plaques.length

  // Single merged geometry for all 32 plaque graphic faces (1 draw call + clickable via faceIndex).
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = []
  const w = 0.98, y0 = 0.31, y1 = 1.13, out = 0.295
  plaques.forEach((pl, i) => {
    const col = i % PCOLS
    const row = Math.floor(i / PCOLS)
    const u0 = col / PCOLS, u1 = (col + 1) / PCOLS
    const v1 = 1 - row / PROWS, v0 = 1 - (row + 1) / PROWS
    const base = pos.length / 3
    for (const [dx, y, u, v] of [[-w / 2, y0, u0, v0], [w / 2, y0, u1, v0], [w / 2, y1, u1, v1], [-w / 2, y1, u0, v1]]) {
      pos.push(pl.p[0] + dx, pl.p[1] + y, pl.p[2] + out)
      nor.push(0, 0, 1)
      uv.push(u, v)
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  })
  const faceGeo = new THREE.BufferGeometry()
  faceGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  faceGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  faceGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  faceGeo.setIndex(idx)
  const faceMap = new THREE.CanvasTexture(paintPlaqueAtlas())
  faceMap.colorSpace = THREE.SRGBColorSpace; faceMap.anisotropy = 8
  const faceMat = new THREE.MeshStandardMaterial({ map: faceMap, roughness: 0.45 })
  addNightGlow(faceMat, 'ssn-alumni-plaques', 0.35)

  // Instanced grounded stands (plinth sunk to y = -0.18 m), pedestals, gold caps & behind-plaque batch trees.
  const plinthGeo = new THREE.BoxGeometry(1.38, 0.42, 0.84)
  const bodyGeo = new THREE.BoxGeometry(1.12, 0.96, 0.56)
  const capGeo = new THREE.BoxGeometry(1.22, 0.09, 0.66)
  const trunkGeo = new THREE.CylinderGeometry(0.08, 0.13, 2.35, 7)
  const canopyGeo = new THREE.IcosahedronGeometry(0.92, 1)

  const plinthMat = new THREE.MeshStandardMaterial({ color: '#d5cfc2', roughness: 0.86, metalness: 0.0 })
  const bodyMat = new THREE.MeshStandardMaterial({ color: SSN_BLUE, roughness: 0.58, metalness: 0.08 })
  const capMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.38, metalness: 0.45 })
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#533c2c', roughness: 0.92, metalness: 0.0 })
  const canopyMat = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0.0 })

  const plinthMesh = new THREE.InstancedMesh(plinthGeo, plinthMat, count)
  const bodyMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, count)
  const capMesh = new THREE.InstancedMesh(capGeo, capMat, count)
  const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, count)
  const canopyMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, count)
  plinthMesh.name = 'alumni-plaque-plinths'
  bodyMesh.name = 'alumni-plaque-bodies'
  capMesh.name = 'alumni-plaque-caps'
  trunkMesh.name = 'alumni-batch-trunks'
  canopyMesh.name = 'alumni-batch-canopies'

  const dummy = new THREE.Object3D()
  const c = new THREE.Color()
  const canopyPalette = ['#2d6b34', '#387633', '#438437', '#265c2c', '#508a3b', '#3b7336']

  plaques.forEach((pl, i) => {
    const [x, , z] = pl.p
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)

    dummy.position.set(x, 0.03, z)
    dummy.updateMatrix()
    plinthMesh.setMatrixAt(i, dummy.matrix)

    dummy.position.set(x, 0.72, z)
    dummy.updateMatrix()
    bodyMesh.setMatrixAt(i, dummy.matrix)
    bodyMesh.setColorAt(i, c.set(pl.year === '2025' ? '#134db8' : SSN_BLUE))

    dummy.position.set(x, 1.245, z)
    dummy.updateMatrix()
    capMesh.setMatrixAt(i, dummy.matrix)

    // Ornamental grounded batch tree standing cleanly behind each plaque (z = -40.05).
    const tz = z - 1.05
    const sizeScale = 0.86 + ((i * 7) % 5) * 0.06
    dummy.position.set(x, 1.0, tz)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    trunkMesh.setMatrixAt(i, dummy.matrix)

    dummy.position.set(x, 2.55 + (sizeScale - 0.9) * 0.6, tz)
    dummy.rotation.set((i % 3) * 0.4, (i * 1.1) % (Math.PI * 2), 0)
    dummy.scale.set(sizeScale * 1.04, sizeScale * 0.8, sizeScale * 0.92)
    dummy.updateMatrix()
    canopyMesh.setMatrixAt(i, dummy.matrix)
    c.set(pl.year === '2025' ? '#c99324' : canopyPalette[i % canopyPalette.length])
    canopyMesh.setColorAt(i, c)
  })

  for (const m of [plinthMesh, bodyMesh, capMesh, trunkMesh, canopyMesh]) {
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    m.castShadow = m !== plinthMesh
    m.receiveShadow = true
    m.matrixAutoUpdate = false
  }

  return {
    faceGeo, faceMap, faceMat,
    meshes: [plinthMesh, bodyMesh, capMesh, trunkMesh, canopyMesh],
    geos: [plinthGeo, bodyGeo, capGeo, trunkGeo, canopyGeo],
    mats: [plinthMat, bodyMat, capMat, trunkMat, canopyMat],
  }
}

export function Signs() {
  const totemMesh = useMemo(makeTotemFaces, [])
  const alumni = useMemo(makeAlumniPlaqueSystem, [])
  useEffect(() => () => {
    totemMesh.geometry.dispose(); totemMesh.material.map?.dispose(); totemMesh.material.dispose()
    alumni.faceGeo.dispose(); alumni.faceMap.dispose(); alumni.faceMat.dispose()
    alumni.geos.forEach((g) => g.dispose())
    alumni.mats.forEach((m) => m.dispose())
  }, [totemMesh, alumni])

  return (
    <group name="ssn-signs-group">
      <primitive object={totemMesh} dispose={null} />
      {alumni.meshes.map((m) => <primitive key={m.name} object={m} dispose={null} />)}
      <mesh
        name="alumni-plaque-faces"
        geometry={alumni.faceGeo}
        material={alumni.faceMat}
        receiveShadow
        matrixAutoUpdate={false}
        onClick={(e) => {
          if (e.delta > 5 || e.distance > 16 || e.faceIndex == null) return
          const pl = ALUMNI_AVENUE.plaques[Math.floor(e.faceIndex / 2)]
          if (!pl) return
          e.stopPropagation()
          uiChime('tap')
          openPlaque(pl.id as PlaqueId)
        }}
      />
    </group>
  )
}
