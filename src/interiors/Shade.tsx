import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { P3 } from '../types'

/** Corner points of unseen sheets that keep the sun out where a shell's windows would let it through walls and floors. */
export class ShadeSheets {
  readonly points: P3[] = []

  private sheet(p: readonly [P3, P3, P3, P3]) {
    this.points.push(p[0], p[1], p[2], p[0], p[2], p[3])
  }

  /** Blocks it from above. */
  top(y: number, x0: number, x1: number, z0: number, z1: number) {
    this.sheet([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]])
  }

  /** Upright along z = `z`. */
  alongZ(z: number, x0: number, x1: number, y0: number, y1: number) {
    this.sheet([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]])
  }

  /** Upright along x = `x`, between two z and two heights. */
  alongX(x: number, z0: number, z1: number, y0: number, y1: number) {
    this.sheet([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]])
  }
}

const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })

export function Shade({ points }: { points: readonly P3[] }) {
  const geometry = useMemo(() => new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p))), [points])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} material={unseen} castShadow matrixAutoUpdate={false} dispose={null} />
}
