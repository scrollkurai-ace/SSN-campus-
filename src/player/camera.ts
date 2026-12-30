import type { Ball, Collider, World } from '@dimforge/rapier3d-compat'
import type { Camera, PerspectiveCamera, Vector3 } from 'three'
import { clamp, clampPitch, damp, dampAngle, wrapAngle } from './logic'

export type View = 'first' | 'third'
/** Larger than the corner of the near plane, so walls are never cut open. */
export const CAMERA_RADIUS = 0.34
const NEAR = 0.20
const ZOOM = { min: 1.8, max: 7, start: 3.9 }
const START_PITCH = { first: 0, third: -0.2 }
/** Below this distance the head would fill the screen, so the avatar is hidden. */
const HIDE_AVATAR = 0.95

export interface CameraRig {
  /** Where the player wants to look. */
  yaw: number
  pitch: number
  /** Where the camera looks now; also the direction that "forward" means. */
  viewYaw: number
  viewPitch: number
  distance: number
  zoom: number
  /** Smoothed eye height in world space, so stairs do not judder. */
  eyeY: number
  /** Seconds since the player last moved the view. */
  idle: number
  /** Extra metres behind the player, for speed. */
  pull: number
  fresh: boolean
}

export const createCameraRig = (): CameraRig => ({
  yaw: 0, pitch: START_PITCH.third, viewYaw: 0, viewPitch: START_PITCH.third,
  distance: ZOOM.start, zoom: ZOOM.start, eyeY: 0, idle: 0, pull: 0, fresh: true,
})

/** Points the camera along a heading with no smoothing, after a teleport. */
export function aimCamera(rig: CameraRig, heading: number, view: View) {
  rig.yaw = rig.viewYaw = wrapAngle(heading)
  rig.pitch = rig.viewPitch = START_PITCH[view]
  rig.fresh = true
}

export function turnCamera(rig: CameraRig, dx: number, dy: number, zoom: number, view: View, dt: number) {
  rig.idle = dx !== 0 || dy !== 0 ? 0 : rig.idle + dt
  rig.yaw = wrapAngle(rig.yaw + dx)
  rig.pitch = clampPitch(rig.pitch + dy, view)
  if (view === 'third') rig.zoom = clamp(rig.zoom + zoom, ZOOM.min, ZOOM.max)
}

const origin = { x: 0, y: 0, z: 0 }
const back = { x: 0, y: 0, z: 0 }
const UPRIGHT = { x: 0, y: 0, z: 0, w: 1 }

/**
 * Places the camera behind the eye point. A ball is swept back from the head every frame and the camera never goes
 * further than it can travel, so the view cannot pass through a wall, floor or ceiling. In tight rooms it closes in
 * until it is effectively first person. Returns true if the avatar should be drawn.
 */
export function placeCamera(
  rig: CameraRig, camera: Camera, feet: Vector3, eye: number, view: View,
  world: World, ball: Ball, self: Collider, filter: number, calm: boolean, dt: number,
) {
  const turn = calm ? 200 : view === 'first' ? 60 : 32
  rig.viewYaw = dampAngle(rig.viewYaw, rig.yaw, turn, dt)
  rig.viewPitch = damp(rig.viewPitch, rig.pitch, turn, dt)

  const wantedY = feet.y + eye
  rig.eyeY = rig.fresh ? wantedY : clamp(damp(rig.eyeY, wantedY, 16, dt), wantedY - 0.3, wantedY + 0.3)

  const cos = Math.cos(rig.viewPitch)
  back.x = Math.sin(rig.viewYaw) * cos
  back.y = -Math.sin(rig.viewPitch)
  back.z = Math.cos(rig.viewYaw) * cos
  origin.x = feet.x
  origin.y = rig.eyeY
  origin.z = feet.z

  const target = view === 'first' ? 0 : rig.zoom + rig.pull
  let distance = rig.fresh || (calm && view === 'first') ? target : damp(rig.distance, target, view === 'first' ? 12 : 5.2, dt)
  if (distance < 0.03) distance = 0
  if (distance > 0) {
    const hit = world.castShape(origin, UPRIGHT, back, ball, 0, distance, true, filter, undefined, self)
    if (hit) {
      const safe = Math.max(0, Math.min(distance, hit.time_of_impact - 0.06))
      distance = rig.fresh || safe < rig.distance ? safe : damp(rig.distance, safe, 8, dt)
    }
  }
  rig.distance = distance
  rig.fresh = false

  camera.position.set(origin.x + back.x * distance, origin.y + back.y * distance, origin.z + back.z * distance)
  camera.rotation.set(rig.viewPitch, rig.viewYaw, 0, 'YXZ')
  const lens = camera as PerspectiveCamera
  if (lens.isPerspectiveCamera && lens.near !== NEAR) {
    lens.near = NEAR
    lens.updateProjectionMatrix()
  }
  return distance > HIDE_AVATAR
}
