import * as THREE from 'three'
import { propColliders, propDef, type BoxCollider, type PropItem, type PropKind } from '../../src/kit'
import type { P2 } from '../../src/types'
import { BUILDINGS } from '../../src/world/buildings'
import { buildSite } from '../../src/world/site/build'
import { cars } from '../../src/world/site/parking'
import { lamps, plants } from '../../src/world/site/planting'
import { SPAWN } from '../../src/world/ssnLandmarks'

export { BUILDINGS }
export const { campus } = buildSite()
export const solid: BoxCollider[] = [
  ...campus.colliders,
  ...(Object.entries(plants()) as [PropKind, PropItem[]][]).flatMap(([k, items]) => (propDef(k).solid ? propColliders(k, items) : [])),
  ...propColliders('lampPost', lamps()),
  ...propColliders('car', cars()),
]
export const inside = (p: readonly P2[], x: number, z: number) =>
  p.reduce((odd, [ax, az], i) => {
    const [bx, bz] = p[(i + 1) % p.length]
    return az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az) ? !odd : odd
  }, false)

/** One-metre walkability grid covering the entire SSN walled campus core + OMR apron. */
export const X0 = -170, Z0 = -200, NX = 340, NZ = 390, STEP = 1.0
export const blocked = new Uint8Array(NX * NZ)
export const index = (x: number, z: number) => Math.round((z - Z0) / STEP) * NX + Math.round((x - X0) / STEP)
{
  const q = new THREE.Quaternion(), v = new THREE.Vector3()
  for (const c of solid) {
    q.set(...(c.q ?? [0, 0, 0, 1])).invert()
    const r = Math.hypot(...c.h) + 0.5
    for (const y of [0.55, 1.1, 1.6]) {
      for (let x = Math.ceil((c.p[0] - r) / STEP) * STEP; x <= c.p[0] + r; x += STEP) {
        for (let z = Math.ceil((c.p[2] - r) / STEP) * STEP; z <= c.p[2] + r; z += STEP) {
          if (x < X0 || z < Z0 || x >= X0 + NX * STEP || z >= Z0 + NZ * STEP) continue
          v.set(x - c.p[0], y - c.p[1], z - c.p[2]).applyQuaternion(q)
          if (Math.abs(v.x) < c.h[0] + 0.25 && Math.abs(v.y) < c.h[1] && Math.abs(v.z) < c.h[2] + 0.25) {
            blocked[index(x, z)] = 1
          }
        }
      }
    }
  }
  for (const { rect: r } of BUILDINGS) {
    for (let x = Math.ceil(r.x0 / STEP) * STEP; x <= r.x1; x += STEP) {
      for (let z = Math.ceil(r.z0 / STEP) * STEP; z <= r.z1; z += STEP) {
        if (x >= X0 && z >= Z0 && x < X0 + NX * STEP && z < Z0 + NZ * STEP) blocked[index(x, z)] = 1
      }
    }
  }
}

export const reached = new Uint8Array(NX * NZ)
{
  const queue = [index(SPAWN.position[0], SPAWN.position[2])]
  reached[queue[0]] = 1
  for (let i = 0; i < queue.length; i++) {
    for (const d of [1, -1, NX, -NX]) {
      const n = queue[i] + d
      if (n >= 0 && n < reached.length && !reached[n] && !blocked[n]) {
        reached[n] = 1
        queue.push(n)
      }
    }
  }
}
