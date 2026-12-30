import { useFrame, type ThreeElements } from '@react-three/fiber'
import { useEffect, useMemo, type RefObject } from 'react'
import type { Avatar as AvatarColors } from '../state/store'
import { AvatarRig, type Detail } from './avatarRig'
import type { AvatarPose } from './pose'
import { prefersReducedMotion } from './state'

type OrRef<T> = T | RefObject<T>
const read = <T,>(value: OrRef<T>): T =>
  typeof value === 'object' && value !== null && 'current' in value ? (value as RefObject<T>).current : (value as T)

/** Creates an avatar and frees it on unmount. The owner calls `rig.update` each frame. */
export function useAvatarRig(detail: Detail, backpack = false) {
  const rig = useMemo(() => new AvatarRig(detail, backpack), [detail, backpack])
  useEffect(() => () => rig.dispose(), [rig])
  return rig
}

export interface AvatarProps extends Omit<ThreeElements['group'], 'children' | 'ref'> {
  /** Every value may be plain or a ref; refs are read each frame without rendering React. */
  colors: OrRef<AvatarColors>
  pose?: OrRef<AvatarPose>
  /** Ground speed in m/s; sets the stride. */
  speed?: OrRef<number>
  backpack?: boolean
}

function Body({ colors, pose = 'idle', speed = 0, backpack = false, detail, ...group }: AvatarProps & { detail: Detail }) {
  const rig = useAvatarRig(detail, backpack)
  const clock = useMemo(() => ({ frame: Math.floor(Math.random() * 3), wait: 0 }), [])
  useFrame(({ camera }, dt) => {
    rig.setColors(read(colors))
    clock.wait += Math.min(dt, 0.1)
    if (detail === 'low') {
      const at = rig.mesh.matrixWorld.elements
      const eye = camera.matrixWorld.elements
      const away = (at[12] - eye[12]) ** 2 + (at[13] - eye[13]) ** 2 + (at[14] - eye[14]) ** 2
      // Far figures hold their pose, middle ones animate every third frame.
      clock.frame = (clock.frame + 1) % 3
      if (away > 80 * 80 || (away > 25 * 25 && clock.frame !== 0)) {
        clock.wait = Math.min(clock.wait, 0.1)
        return
      }
    }
    rig.update(clock.wait, read(pose), read(speed), prefersReducedMotion())
    clock.wait = 0
  })
  return (
    <group {...group}>
      <primitive object={rig.mesh} castShadow={detail === 'high'} receiveShadow={detail === 'high'} />
    </group>
  )
}

/** Full-detail person, about 5k triangles and one draw call. Origin at the feet, facing -z. */
export const Avatar = (props: AvatarProps) => <Body {...props} detail="high" />

/** Background person for crowds: about 1.4k triangles, one draw call, no shadow, animation thinned out by distance. */
export const AvatarLite = (props: AvatarProps) => <Body {...props} detail="low" />
