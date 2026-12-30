import type { P2 } from '../../types'
import { groundY } from '../data/places'
import type { Route } from '../data/crowd'

/** A walking line with its running length, sampled without allocating. */
export interface Track { x: Float32Array; z: Float32Array; y: Float32Array; at: Float32Array; length: number; loop: boolean }
export function track(path: readonly P2[], loop = false): Track {
  const pts = loop ? [...path, path[0]] : path
  // Short pieces, so height changes at a kerb are smooth.
  const x: number[] = [], z: number[] = [], at: number[] = []
  let sum = 0
  pts.forEach(([px, pz], i) => {
    if (i === 0) { x.push(px); z.push(pz); at.push(0); return }
    const [ax, az] = pts[i - 1], d = Math.hypot(px - ax, pz - az), n = Math.max(1, Math.round(d / 1.2))
    for (let k = 1; k <= n; k++) { x.push(ax + ((px - ax) * k) / n); z.push(az + ((pz - az) * k) / n); at.push(sum + (d * k) / n) }
    sum += d
  })
  return { x: new Float32Array(x), z: new Float32Array(z), y: new Float32Array(x.map((v, i) => groundY(v, z[i]))), at: new Float32Array(at), length: sum, loop }
}
export interface Sample { x: number; y: number; z: number; dx: number; dz: number; i: number }
export function sample(t: Track, s: number, out: Sample): Sample {
  let i = out.i
  if (i >= t.at.length - 1 || t.at[i] > s) i = 0
  while (i < t.at.length - 2 && t.at[i + 1] < s) i++
  const span = t.at[i + 1] - t.at[i] || 1, k = Math.min(1, Math.max(0, (s - t.at[i]) / span))
  out.i = i
  out.x = t.x[i] + (t.x[i + 1] - t.x[i]) * k
  out.z = t.z[i] + (t.z[i + 1] - t.z[i]) * k
  out.y = t.y[i] + (t.y[i + 1] - t.y[i]) * k
  out.dx = (t.x[i + 1] - t.x[i]) / span
  out.dz = (t.z[i + 1] - t.z[i]) / span
  return out
}
export const tracksOf = (routes: readonly Route[]) => new Map(routes.map((r) => [r.id, track(r.path, r.loop)]))
