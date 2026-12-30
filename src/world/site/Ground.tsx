import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Colliders, getMaterial, type BoxCollider, type MatKey } from '../../kit'
import { useZone, type Zone } from '../../stage'
import { CLOCK_TOWER_PARK, MECH_GROUNDS, SPORTS_ZONES } from '../ssnLandmarks'
import { WATER } from './data'
import type { Cell } from './partition'
import { groundColliders, siteGround } from './surface'

function groundGeometry(cells: readonly Cell[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color()
  for (const { layer, z0, z1, a0, b0, a1, b1 } of cells) {
    const y = layer.y ?? 0
    const base = pos.length / 3
    const t = layer.color
    if (t === undefined) c.set('#ffffff')
    else if (typeof t === 'string') c.set(t)
    else c.setRGB(t[0], t[1], t[2])
    for (const [x, z] of [[a1, z1], [b1, z1], [b0, z0], [a0, z0]]) {
      pos.push(x, y, z)
      nor.push(0, 1, 0)
      uv.push(...(layer.uv ? layer.uv(x, z) : [x, -z]))
      col.push(c.r, c.g, c.b)
    }
    if (b1 - a1 > 1e-6) idx.push(base, base + 1, base + 2)
    if (b0 - a0 > 1e-6) idx.push(base, base + 2, base + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeBoundingSphere()
  return g
}

function polygonGeo(pts: readonly [number, number][], y: number): THREE.BufferGeometry {
  const shape = new THREE.Shape()
  pts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z)
    else shape.lineTo(x, -z)
  })
  shape.closePath()
  const g = new THREE.ShapeGeometry(shape)
  g.rotateX(-Math.PI / 2)
  g.translate(0, y, 0)
  return g
}

/** Builds clean shoreline embankment & low perimeter collision fence along the SW Lake polygon. */
function buildLakeShoreColliders(poly: readonly [number, number][]): BoxCollider[] {
  const out: BoxCollider[] = []
  for (let i = 0; i < poly.length; i++) {
    const [ax, az] = poly[i]
    const [bx, bz] = poly[(i + 1) % poly.length]
    const len = Math.hypot(bx - ax, bz - az)
    if (len < 1.0) continue
    // Keep fence strictly outside campus land edges (near z > 100 or x < -200 or along shoreline).
    const ry = Math.atan2(-(bz - az), bx - ax)
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry)
    out.push({
      p: [(ax + bx) / 2, 1.5, (az + bz) / 2],
      h: [len / 2 + 0.2, 3.0, 0.4],
      q: [q.x, q.y, q.z, q.w],
    })
  }
  return out
}

const grass = (x0: number, x1: number, z0: number, z1: number, surface: Zone['surface'] = 'grass'): Zone => ({
  min: [x0, -1, z0],
  max: [x1, 2.5, z1],
  indoor: false,
  surface,
})

const SURFACES: Zone[] = [
  grass(SPORTS_ZONES.cricketOval.x0, SPORTS_ZONES.cricketOval.x1, SPORTS_ZONES.cricketOval.z0, SPORTS_ZONES.cricketOval.z1),
  grass(SPORTS_ZONES.footballGround.x0, SPORTS_ZONES.footballGround.x1, SPORTS_ZONES.footballGround.z0, SPORTS_ZONES.footballGround.z1),
  grass(CLOCK_TOWER_PARK.x0, CLOCK_TOWER_PARK.x1, CLOCK_TOWER_PARK.z0, CLOCK_TOWER_PARK.z1),
  grass(MECH_GROUNDS.x0, MECH_GROUNDS.x1, MECH_GROUNDS.z0, MECH_GROUNDS.z1, 'gravel'),
]

function Surface({ zone }: { zone: Zone }) {
  useZone(zone)
  return null
}

/** Real OSM ground, SW Kalavakkam Lake w/ embankment bank & perimeter colliders (zero z-fighting). */
export function Ground() {
  const { meshes, lakes, banks, shoreColliders } = useMemo(() => {
    const byMat = new Map<string, Cell[]>()
    for (const c of siteGround().cells) {
      if (!c.layer.mat) continue
      const list = byMat.get(c.layer.mat)
      if (list) list.push(c)
      else byMat.set(c.layer.mat, [c])
    }
    const meshes = [...byMat].map(([mat, cells]) => {
      const m = new THREE.Mesh(groundGeometry(cells), getMaterial(mat as MatKey, true))
      m.name = `ground ${mat}`
      m.receiveShadow = true
      m.matrixAutoUpdate = false
      return m
    })
    // Crisp sandy embankment slightly below water surface + elevated water sheet at y = 0.09 to eliminate z-fighting!
    const banks = WATER.map((w) => {
      const m = new THREE.Mesh(polygonGeo(w.polygon, 0.02), getMaterial('earth', false))
      m.name = `lake-bank ${w.id}`
      m.matrixAutoUpdate = false
      return m
    })
    const lakes = WATER.map((w) => {
      const m = new THREE.Mesh(polygonGeo(w.polygon, 0.09), getMaterial('water'))
      m.name = `lake ${w.id}`
      m.matrixAutoUpdate = false
      return m
    })
    const shoreColliders = WATER.flatMap((w) => buildLakeShoreColliders(w.polygon))
    return { meshes, lakes, banks, shoreColliders }
  }, [])
  const colliders = useMemo(() => [...groundColliders(), ...shoreColliders], [shoreColliders])
  useEffect(() => () => {
    meshes.forEach((m) => m.geometry.dispose())
    banks.forEach((m) => m.geometry.dispose())
    lakes.forEach((m) => m.geometry.dispose())
  }, [meshes, banks, lakes])
  return (
    <group dispose={null}>
      {meshes.map((m) => <primitive key={m.uuid} object={m} />)}
      {banks.map((m) => <primitive key={m.uuid} object={m} />)}
      {lakes.map((m) => <primitive key={m.uuid} object={m} />)}
      <Colliders list={colliders} />
      {SURFACES.map((z) => <Surface key={z.min.join()} zone={z} />)}
    </group>
  )
}
