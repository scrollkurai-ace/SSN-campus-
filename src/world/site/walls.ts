import type { Batch } from '../../kit'
import type { P2 } from '../../types'
import { BOUNDARY_BOX, GATE } from './data'

const COPING = '#c4bfb3'
const WALL_HEIGHT = 2.2
const SOLID_HEIGHT = 12
const SSN_BLUE = '#0b3d91'
const CREAM = '#ebe4d6'

function compoundWall(b: Batch, path: readonly P2[], height = WALL_HEIGHT): void {
  const yBot = -0.2
  const wallH = height - yBot
  const pierH = height + 0.1 - yBot
  for (let i = 0; i + 1 < path.length; i++) {
    const [p, q] = [path[i], path[i + 1]]
    const len = Math.hypot(q[0] - p[0], q[1] - p[1])
    b.at([p[0], 0, p[1]], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      b.box('stone', [len / 2, yBot + wallH / 2, 0], [len, wallH, 0.28], { color: CREAM, omit: 'YxX' })
      b.box('paint', [len / 2, yBot + 0.48, 0], [len, 0.96, 0.34], { color: SSN_BLUE })
      b.box('concrete', [len / 2, height + 0.06, 0], [len + 0.1, 0.12, 0.42], { color: COPING })
      const n = Math.max(1, Math.round(len / 18))
      for (let k = i === 0 ? 0 : 1; k <= n; k++) {
        b.box('paint', [(len * k) / n, yBot + pierH / 2, 0], [0.48, pierH, 0.48], { color: SSN_BLUE, omit: 'Y' })
        b.box('concrete', [(len * k) / n, height + 0.18, 0], [0.58, 0.14, 0.58], { color: COPING })
      }
      b.collider([len / 2, SOLID_HEIGHT / 2 - 1, 0], [len + 0.3, SOLID_HEIGHT, 0.34])
    })
  }
}

/** Perimeter compound wall along the east OMR frontage (opening at Main Gate) & campus edges. */
const { x0, z0, z1 } = BOUNDARY_BOX
export const WALL_RUNS: P2[][] = [
  [[GATE.x, GATE.z - 16.5], [GATE.x, z0], [x0 - 10, z0], [x0 - 10, z1 + 10], [GATE.x, z1 + 10], [GATE.x, GATE.z + 16.5]],
]

export function buildWalls(b: Batch): void {
  for (const w of WALL_RUNS) compoundWall(b, w)
}
