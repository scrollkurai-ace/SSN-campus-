import { Later } from '../world/Later'
import Gallery from '../kit/Gallery'
import type { P3 } from '../types'
import ObstacleCourse from './ObstacleCourse'
import { DevProbe } from './probe'

export { DevOverlay as Overlay } from './probe'

/** On the paving, looking north at the course's front door; the gallery is to the right. */
export const START = { position: [-25, 0, 11] as P3, heading: 0 }
export const resume = false

export default function TestScene() {
  return (
    <>
      <Later><Gallery /></Later>
      <ObstacleCourse />
      <DevProbe />
    </>
  )
}
