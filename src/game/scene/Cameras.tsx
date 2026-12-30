import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Matrix4, Quaternion, Vector3, type PerspectiveCamera } from 'three'
import { CLOCK_TOWER_HUB } from '../../data/ssnMapLayout'
import { envFocus, setPreviewHour } from '../../env'
import { playerPose, prefersReducedMotion, suspendPlayerCamera, teleport } from '../../player'
import { TOUR } from '../data/tour'
import { useSession } from '../session'
import { getSportCamera } from '../sportAction'

const goal = new Vector3(), aimAt = new Vector3(), q = new Quaternion(), m = new Matrix4(), up = new Vector3(0, 1, 0)
/** Midpoint framing both the Circular Bougainvillea Fountain ([0, 0]) and Clock Tower monolith ([38.9, -65.4]). */
const ORBIT_TARGET: readonly [number, number, number] = [CLOCK_TOWER_HUB.center[0] * 0.44, 5.2, CLOCK_TOWER_HUB.center[1] * 0.44]
const ORBIT_RADIUS = 56
const ORBIT_HEIGHT = 20.5
const ORBIT_SPEED = 0.065

/** Holds the camera for the live orbiting start screen and guided tour, and hands it back afterwards. */
export function Cameras() {
  const start = useSession((s) => s.panel === 'start'), tour = useSession((s) => s.tour)
  const sportOn = useSession((s) => s.sportHud !== null)
  const on = start || tour !== null || sportOn
  const l = useRef({ t: 0, key: -9, focus: new Vector3() }).current

  useEffect(() => (on ? suspendPlayerCamera() : undefined), [on])
  useEffect(() => {
    if (!start) return
    setPreviewHour(17.5)
    return () => setPreviewHour(null)
  }, [start])
  useEffect(() => {
    if (tour === null) return
    // Standing there makes the rooms around the camera load, and lets a visitor walk on from any stop.
    const { stand, heading } = TOUR[tour]
    teleport(stand, heading)
  }, [tour])
  useEffect(() => {
    if (!on) return
    envFocus.current = l.focus
    return () => { envFocus.current = playerPose.position }
  }, [on, l])

  useFrame(({ camera }, dt) => {
    if (!on) { l.key = -9; return }
    const tall = (camera as PerspectiveCamera).aspect < 0.8
    const calm = prefersReducedMotion()

    // Active sports mini-game over-the-shoulder broadcast framing (releases cleanly on X / Esc).
    if (sportOn && !start && tour === null) {
      const sc = getSportCamera()
      if (!sc) return
      aimAt.fromArray(sc.to)
      goal.fromArray(sc.from)
      if (tall) goal.lerp(aimAt, -0.22)
      l.focus.copy(aimAt).setY(0)
      m.lookAt(goal, aimAt, up)
      q.setFromRotationMatrix(m)
      const k = l.key === -7 || calm ? (calm ? 1 : 1 - Math.exp(-6.0 * dt)) : 1 - Math.exp(-4.8 * dt)
      camera.position.lerp(goal, k)
      camera.quaternion.slerp(q, k)
      l.key = -7
      return
    }

    const key = tour ?? -1
    if (key !== l.key) l.t = 0
    l.t += dt

    if (tour === null) {
      // Slow cinematic orbit showcasing both the Clock Tower & Bougainvillea Fountain behind the Start card.
      const angle = 0.58 + (calm ? 0 : l.t * ORBIT_SPEED)
      const rad = tall ? ORBIT_RADIUS * 1.18 : ORBIT_RADIUS
      aimAt.set(ORBIT_TARGET[0], ORBIT_TARGET[1], ORBIT_TARGET[2])
      goal.set(
        aimAt.x + Math.sin(angle) * rad,
        ORBIT_HEIGHT + (calm ? 0 : Math.sin(l.t * 0.14) * 1.6),
        aimAt.z + Math.cos(angle) * rad,
      )
      l.focus.copy(aimAt).setY(0)
      m.lookAt(goal, aimAt, up)
      q.setFromRotationMatrix(m)
      const k = l.key === -9 || calm ? 1 : 1 - Math.exp(-2.2 * dt)
      camera.position.lerp(goal, k)
      camera.quaternion.slerp(q, k)
      l.key = key
      return
    }

    const stop = TOUR[tour]
    aimAt.fromArray(stop.to)
    goal.fromArray(stop.from)
    l.focus.copy(aimAt).lerp(goal, 0.55).setY(0)
    // Portrait screens see less to the sides, so step back a little.
    const far = goal.distanceTo(aimAt), narrow = tall && far > 25 ? 0.14 : 0
    goal.lerp(aimAt, -narrow)
    if (!calm) goal.lerp(aimAt, Math.min(0.09, (l.t * 0.35) / far))
    m.lookAt(goal, aimAt, up)
    q.setFromRotationMatrix(m)
    const jump = l.key === -9 || calm || camera.position.distanceTo(goal) > 70
    const k = jump && key !== l.key ? 1 : 1 - Math.exp(-2.6 * dt)
    camera.position.lerp(goal, k)
    camera.quaternion.slerp(q, k)
    l.key = key
  })
  return null
}
