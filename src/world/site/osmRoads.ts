import * as THREE from 'three'
import type { Batch } from '../../kit'
import type { P2 } from '../../types'
import { ALUMNI_AVENUE, RING_ROAD, ROAD_SPLINES } from '../ssnLandmarks'

/**
 * Cleanly skirts `osm-road-525641240` west of Gents Hostel 5 (`x0=240, z0=67.4..102.2`), and nudges
 * `osm-road-384463571` north of the moved Clock Tower monolith (`[0, -30], r=12.6`) while staying
 * cleanly south of Ashwins Store (`z1=-54`).
 */
export function adjustRoadPoints(id: string, raw: readonly P2[]): P2[] {
  if (id === 'osm-road-525641240') {
    return raw.map(([x, z]) => {
      if (z >= 63 && z <= 69 && x > 236.2) return [Math.min(x, 240.0), 63.0]
      if (z > 69 && z <= 106 && x > 236.0) return [236.0, z]
      return [x, z]
    })
  }
  if (id === 'osm-road-384463571') {
    return raw.map(([x, z]) => (Math.abs(x + 4.2) < 1 && Math.abs(z + 44.3) < 1 ? [-4.2, -47.8] : [x, z]))
  }
  return raw as P2[]
}

function drawRibbon(
  b: Batch,
  pts: readonly P2[],
  width: number,
  y: number,
  mat: 'asphalt' | 'road' | 'approach' | 'line',
  color?: string,
): void {
  const hw = width / 2
  const discR = width * 0.495
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[i + 1]
    const dx = bx - ax, dz = bz - az
    const len = Math.hypot(dx, dz)
    if (len < 0.2) continue
    const nx = (-dz / len) * hw
    const nz = (dx / len) * hw
    b.quad(
      mat,
      [
        [ax + nx, y, az + nz],
        [bx + nx, y, bz + nz],
        [bx - nx, y, bz - nz],
        [ax - nx, y, az - nz],
      ],
      { color },
    )
    // Round junction disc seated cleanly at y - 0.002 below ribbon to kill all corner z-fighting!
    if (i > 0) {
      b.geometry(
        mat,
        new THREE.CircleGeometry(discR, 14).rotateX(-Math.PI / 2),
        [ax, y - 0.002, az],
        { color },
      )
    }
  }
}

/**
 * Renders all 42 real OSM road splines (incl. OMR & Thiruporur Bypass), open Main Gate boulevard,
 * and Alumni Avenue with strict Y separation:
 *   ground = 0.000 < highway = 0.032 < ring/primary = 0.042 < walkway = 0.052
 *   < approach/boulevard = 0.060 < Alumni Ave = 0.064 < speed breakers = 0.076 < dashes = 0.084
 */
export function buildOsmRoads(b: Batch): void {
  // Clean wide paved Main Gate entrance avenue (NO fountain at OMR Main Gate!).
  b.quad('approach', [[402, 0.06, 6.2], [462, 0.06, 6.2], [462, 0.06, -15.0], [402, 0.06, -15.0]], {
    color: '#dfd8ca',
  })
  const aa = ALUMNI_AVENUE.rect
  b.quad('approach', [[aa.x0, 0.064, aa.z1], [aa.x1, 0.064, aa.z1], [aa.x1, 0.064, aa.z0], [aa.x0, 0.064, aa.z0]], {
    color: '#e5dccb',
  })

  for (const r of ROAD_SPLINES) {
    // Old diagonal footpath replaced by our exact N/S/E/W hedge-lined tiled walkways in BougainvilleaGarden.tsx.
    if (r.id === 'osm-road-529921193') continue
    const pts = adjustRoadPoints(r.id, r.points as unknown as readonly P2[])
    if (r.kind === 'highway') {
      drawRibbon(b, pts, r.width, 0.032, 'asphalt', '#444b54')
    } else if (r.kind === 'ring' || r.kind === 'primary') {
      drawRibbon(b, pts, r.width, 0.042, 'asphalt', '#535a64')
    } else {
      drawRibbon(b, pts, Math.max(3.6, r.width), 0.052, 'road', '#d2cabd')
    }
  }

  // Highlight Campus Dash loop center dashes cleanly above every surface.
  const wps = RING_ROAD.waypoints
  for (let i = 0; i < wps.length; i++) {
    const a = wps[i]
    const c = wps[(i + 1) % wps.length]
    const len = Math.hypot(c[0] - a[0], c[1] - a[1])
    const steps = Math.floor(len / 8)
    for (let s = 0; s < steps; s += 2) {
      const t0 = s / Math.max(1, steps)
      const t1 = Math.min(1, (s + 1) / Math.max(1, steps))
      drawRibbon(
        b,
        [
          [a[0] + (c[0] - a[0]) * t0, a[1] + (c[1] - a[1]) * t0],
          [a[0] + (c[0] - a[0]) * t1, a[1] + (c[1] - a[1]) * t1],
        ],
        0.18,
        0.084,
        'line',
      )
    }
  }

  // Visual campus speed breakers (no colliders so scooters glide smoothly).
  for (const [bx, bz, ry] of [
    [350, -21, 0],
    [220, -34, 0],
    [150.5, 10, Math.PI / 2],
    [-44, 15, Math.PI / 2],
  ] as const) {
    b.at([bx, 0.076, bz], ry, () => {
      for (let k = -3; k <= 3; k++) {
        b.box('paint', [0, 0.015, k * 0.9], [0.9, 0.03, 0.72], { color: k % 2 === 0 ? '#e8b93a' : '#262b33' })
      }
    })
  }
}
