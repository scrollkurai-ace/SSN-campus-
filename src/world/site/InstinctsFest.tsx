import { useMemo } from 'react'
import * as THREE from 'three'
import { Batch, BatchMesh, useKitClock } from '../../kit'
import type { P3 } from '../../types'
import { INVENTE_BOOTHS, OAT_STAGE, type Box2 } from '../ssnLandmarks'

const PENNANTS = ['#0b3d91', '#d99b26', '#1a75cf', '#e8589a', '#2b9e6d', '#f5f2eb']

/** Mounted on the official Open Air Theater (`[122, 0, 50]`), SE of CSE / NW of Gents Hostel, facing south (+z). */
export const STAGE: { p: P3; ry: number; rect: Box2 } = {
  p: [OAT_STAGE.center[0], 0, OAT_STAGE.center[1]],
  ry: 0,
  rect: OAT_STAGE.rect,
}
export const STALLS = INVENTE_BOOTHS

function bunting(b: Batch, p: P3, q: P3, sag: number, seed: number): void {
  const len = Math.hypot(q[0] - p[0], q[2] - p[2])
  const n = Math.max(4, Math.round(len / 0.9))
  const at = (t: number): P3 => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t - sag * 4 * t * (1 - t),
    p[2] + (q[2] - p[2]) * t,
  ]
  for (let i = 0; i < n; i++) {
    const a = at(i / n), c = at((i + 1) / n), m = at((i + 0.5) / n)
    if (i % 2 === 0) b.tube('paint', a, at(Math.min(1, (i + 2) / n)), 0.01, { seg: 3, color: '#2b3038' })
    const tip: P3 = [m[0], m[1] - 0.42, m[2]]
    const color = PENNANTS[(i + seed) % PENNANTS.length]
    b.quad('fabric', [tip, tip, c, a], { color })
    b.quad('fabric', [tip, tip, a, c], { color })
    b.box('lampGlow', [a[0], a[1] - 0.06, a[2]], [0.08, 0.1, 0.08], { color: '#ffe19e' })
  }
}

function booth(b: Batch, p: P3, heading: number, color: string): void {
  const W = 2.8, D = 2.6
  b.at(p, heading, () => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.tube('steel', [(sx * W) / 2, 0, (sz * D) / 2], [(sx * W) / 2, 2.4, (sz * D) / 2], 0.035, { seg: 6 })
      b.collider([(sx * W) / 2, 1.2, (sz * D) / 2], [0.08, 2.4, 0.08])
    }
    const roof = new THREE.ConeGeometry((W / 2 + 0.2) * Math.SQRT2, 1.0, 4, 1, true).rotateY(Math.PI / 4)
    b.geometry('fabric', roof, [0, 2.9, 0], { color: '#f8f6f0', scale: [1, 1, D / W] })
    for (const s of [-1, 1]) {
      b.box('fabric', [0, 2.34, s * (D / 2 + 0.12)], [W + 0.28, 0.3, 0.03], { color })
      b.box('fabric', [s * (W / 2 + 0.12), 2.34, 0], [0.03, 0.3, D + 0.24], { color })
    }
    b.box('fabric', [0, 1.15, -D / 2], [W, 2.3, 0.04], { color: '#ece9e2' })
    b.box('paint', [0, 1.45, -D / 2 + 0.05], [W - 0.5, 0.9, 0.04], { color })
    b.box('fabric', [0, 0.45, D / 2 - 0.4], [W - 0.25, 0.9, 0.7], { color, collide: true })
    b.box('timber', [0, 0.92, D / 2 - 0.4], [W - 0.15, 0.05, 0.78])
    b.box('lampGlow', [0, 1.22, D / 2 - 0.4], [0.7, 0.44, 0.06], { color: '#8fd3ff' })
    b.box('light', [0, 2.28, 0], [1.2, 0.05, 0.08], { color: '#fff1cc' })
    b.quad('lampPool', [[-2.4, 0.04, 3.0], [2.4, 0.04, 3.0], [2.4, 0.04, -1.6], [-2.4, 0.04, -1.6]], {
      uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
      color: '#ffd99e',
    })
  })
}

export function buildFest(b: Batch): void {
  // Stage truss, banner, speakers, and live band live permanently inside `OatLiveBand.tsx`.
  for (const st of INVENTE_BOOTHS) booth(b, st.p, st.heading, st.color)
  bunting(b, [106, 5.2, 58], [138, 5.2, 58], 1.1, 0)
  bunting(b, [106, 5.2, 74], [138, 5.2, 74], 1.1, 2)
  // Warm fest bunting radiating over Clock Tower Park outer apron on Instincts Night!
  bunting(b, [-16, 4.8, -14], [0, 7.6, 0], 1.1, 1)
  bunting(b, [16, 4.8, -14], [0, 7.6, 0], 1.1, 3)
  bunting(b, [-16, 4.8, 14], [0, 7.6, 0], 1.1, 4)
  bunting(b, [16, 4.8, 14], [0, 7.6, 0], 1.1, 5)
}

export default function InstinctsFest() {
  useKitClock()
  const batch = useMemo(() => {
    const b = new Batch()
    buildFest(b)
    return b
  }, [])
  return (
    <group name="instincts-fest">
      <BatchMesh batch={batch} />
    </group>
  )
}
