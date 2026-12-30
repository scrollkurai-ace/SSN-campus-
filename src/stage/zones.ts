import { useEffect } from 'react'
import type { Vector3 } from 'three'
import type { Surface } from '../env'
import type { P3 } from '../types'

/** An upright box in world metres that says what it is like to stand there. */
export interface Zone {
  min: P3
  max: P3
  /** Under a roof: no rain, muffled sound, soft room light. Default true. */
  indoor?: boolean
  /** What footsteps sound like. Default 'stone'. */
  surface?: Surface
}

interface Entry { zone: Zone; volume: number }
/** Smallest first, so a carpeted room wins over the building around it. */
const zones: Entry[] = []

/** Adds a zone; returns a function that removes it. */
export function registerZone(zone: Zone): () => void {
  const { min, max } = zone
  const entry = { zone, volume: (max[0] - min[0]) * (max[1] - min[1]) * (max[2] - min[2]) }
  const at = zones.findIndex((z) => z.volume > entry.volume)
  zones.splice(at < 0 ? zones.length : at, 0, entry)
  return () => {
    const i = zones.indexOf(entry)
    if (i >= 0) zones.splice(i, 1)
  }
}

/** Registers a zone while mounted. Use whole-building boxes for shells and smaller ones for rooms. */
export function useZone(zone: Zone): void {
  const key = JSON.stringify(zone)
  useEffect(() => registerZone(JSON.parse(key) as Zone), [key])
}

/** Writes the boxes of the nearest indoor zones, largest gap last; unused places get a box that holds nothing. */
export function nearestRooms(x: number, y: number, z: number, lo: Vector3[], hi: Vector3[], count: number): void {
  const gap = (v: number, a: number, b: number) => Math.max(0, a - v, v - b)
  const near = zones.filter((e) => e.zone.indoor !== false)
    .map(({ zone: { min, max } }) => ({ min, max, d: Math.hypot(gap(x, min[0], max[0]), gap(y, min[1], max[1]), gap(z, min[2], max[2])) }))
    .sort((a, b) => a.d - b.d)
  for (let i = 0; i < count; i++) {
    const e = near[i]
    if (e) { lo[i].set(...e.min); hi[i].set(...e.max) } else { lo[i].setScalar(1e6); hi[i].setScalar(-1e6) }
  }
}

/** The smallest zone around a floor point, or null in the open. */
export function zoneAt(x: number, y: number, z: number): Zone | null {
  for (const { zone } of zones) {
    const { min, max } = zone
    // Feet can sit a hair under the floor they stand on.
    if (x >= min[0] && x <= max[0] && z >= min[2] && z <= max[2] && y >= min[1] - 0.1 && y < max[1]) return zone
  }
  return null
}
