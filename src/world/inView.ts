import { Box3, Frustum, Matrix4, type Camera } from 'three'
import type { InView } from './nearInteriors'

const frustum = new Frustum(), matrix = new Matrix4(), box = new Box3()
/** Doors swing and the view turns between two frames, so an opening counts a little before it comes into frame. */
const MARGIN = 1.6
const test: InView = (x0, y0, z0, x1, y1, z1) => {
  box.min.set(x0 - MARGIN, y0 - MARGIN, z0 - MARGIN)
  box.max.set(x1 + MARGIN, y1 + MARGIN, z1 + MARGIN)
  return frustum.intersectsBox(box)
}
/** Whether a box is inside the camera's view. Good until the next call; allocates nothing. */
export function inView(camera: Camera): InView {
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  return test
}
