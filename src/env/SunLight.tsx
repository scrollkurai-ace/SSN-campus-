import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { type DirectionalLight, type HemisphereLight, Object3D, Vector3 } from 'three'
import { env, envFocus, nightFactor } from './envState'
import type { QualityTier } from './quality'
import { room } from './roomShader'

/** How far up-light the shadow camera sits; tall towers cast into view from well outside the frame. */
const DISTANCE = 260
const REFLECTION_SHARE = 0.55
const UP = new Vector3(0, 1, 0)
/** Dust, cloud and everything around take much of the blue out of light in open shade. */
const DUST = 0.5

/** The single shadow-casting light (sun by day, moon by night) plus sky and ground bounce. */
export function SunLight({ tier }: { tier: QualityTier }) {
  const light = useRef<DirectionalLight>(null)
  const ambient = useRef<HemisphereLight>(null)
  const target = useMemo(() => new Object3D(), [])
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const frame = useRef(0)
  const v = useMemo(() => ({
    centre: new Vector3(), ahead: new Vector3(), right: new Vector3(), up: new Vector3(),
  }), [])

  useEffect(() => {
    const before = scene.environmentIntensity
    scene.environmentIntensity = REFLECTION_SHARE
    return () => { scene.environmentIntensity = before }
  }, [scene])

  useFrame(() => {
    const sun = light.current, sky = ambient.current
    if (!sun || !sky) return
    const { centre, ahead, right, up } = v
    const reach = tier.shadowReach

    // Centre the shadowed square a little ahead of the player, where it is actually seen.
    if (envFocus.current) centre.copy(envFocus.current)
    else centre.setFromMatrixPosition(camera.matrixWorld)
    camera.getWorldDirection(ahead)
    ahead.y = 0
    if (ahead.lengthSq() > 1e-6) centre.addScaledVector(ahead.normalize(), reach * 0.45)

    // Move the frustum in whole texels so shadow edges do not crawl while walking.
    const texel = (reach * 2) / tier.shadowMap
    right.crossVectors(UP, env.lightDirection).normalize()
    up.crossVectors(env.lightDirection, right)
    const x = centre.dot(right), y = centre.dot(up)
    centre.addScaledVector(right, Math.round(x / texel) * texel - x)
    centre.addScaledVector(up, Math.round(y / texel) * texel - y)

    target.position.copy(centre)
    sun.position.copy(centre).addScaledVector(env.lightDirection, DISTANCE)
    sun.color.copy(env.lightColor)
    // Ceilings of open interiors cast no shadow, so indoors the moon would shine straight through them.
    sun.intensity = env.lightIntensity * (1 - env.shelter * nightFactor.current)
    sun.shadow.intensity = env.shadowStrength
    frame.current = (frame.current + 1) % tier.shadowInterval
    if (frame.current === 0) sun.shadow.needsUpdate = true

    const share = scene.environment ? 1 - REFLECTION_SHARE : 1
    sky.color.copy(env.ambientSky)
    const mean = (sky.color.r + sky.color.g + sky.color.b) / 3
    sky.color.r += (mean - sky.color.r) * DUST; sky.color.g += (mean - sky.color.g) * DUST; sky.color.b += (mean - sky.color.b) * DUST
    sky.color.multiplyScalar(share)
    sky.groundColor.copy(env.ambientGround)

    // Under a roof the dome is out of sight. What is left is its brightness off white walls, then warm lamps after dark.
    const lamps = nightFactor.current, day = (0.26 + 0.34 * Math.min(1.6, mean)) * (1 - 0.75 * lamps)
    room.up.set(day * 0.95 + lamps * 0.86, day + lamps * 0.72, day * 1.1 + lamps * 0.54)
    room.down.copy(room.up).multiplyScalar(0.82)
  })

  const { shadowMap: size, shadowReach: reach } = tier
  return (
    <>
      <primitive object={target} />
      <directionalLight
        key={size} // the shadow texture is allocated once per light
        ref={light} target={target} castShadow
        shadow-mapSize-width={size} shadow-mapSize-height={size}
        shadow-autoUpdate={false}
        shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-reach} shadow-camera-right={reach}
        shadow-camera-top={reach} shadow-camera-bottom={-reach}
        shadow-camera-near={1} shadow-camera-far={DISTANCE * 2}
      />
      <hemisphereLight ref={ambient} />
    </>
  )
}
