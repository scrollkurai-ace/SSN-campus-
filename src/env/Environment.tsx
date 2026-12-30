import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { ACESFilmicToneMapping, FogExp2, NoToneMapping } from 'three'
import { useGame } from '../state/store'
import { audio } from './audio'
import { fogColor, updateEnv } from './driver'
import { composer, env } from './envState'
import { installGrade } from './grade'
import { QUALITY } from './quality'
import { installRoomLight } from './roomShader'
import { Rain } from './Rain'
import { Sky } from './Sky'
import { SunLight } from './SunLight'

installGrade()
installRoomLight()

/** Runs before the other env components each frame because it is mounted first. */
function Driver({ clock }: { clock: boolean }) {
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const fog = useMemo(() => new FogExp2(0xffffff, 0.0008), [])

  // Fog must exist before the first render: adding it later would recompile every material.
  useLayoutEffect(() => {
    const before = scene.fog
    scene.fog = fog
    updateEnv(0, camera, false)
    return () => { scene.fog = before }
  }, [scene, camera, fog])

  useEffect(() => audio.attach(), [])

  useFrame(({ gl, camera: eye }, delta) => {
    // A tab returning from the background must not skip hours.
    updateEnv(Math.min(delta, 0.1), eye, clock)
    const composed = composer.active
    const mapping = composed ? NoToneMapping : ACESFilmicToneMapping
    if (gl.toneMapping !== mapping) gl.toneMapping = mapping
    gl.toneMappingExposure = Math.min(1.45, Math.max(0.88, env.exposure))
    fogColor(composed, fog.color)
    // Blended before tone mapping, the same density looks a good deal thicker.
    fog.density = env.fogDensity * (composed ? 0.72 : 1)
    audio.update()
  })
  return null
}

/**
 * Sky, sun, moon, stars, fog, rain, lights and sound for the whole world. Mount once inside the Canvas,
 * before the player. It advances the store clock; pass `clock={false}` if something else calls `tick`.
 */
export function Environment({ clock = true }: { clock?: boolean }) {
  const tier = QUALITY[useGame((s) => s.quality)]
  return (
    <>
      <Driver clock={clock} />
      <Sky tier={tier} />
      <SunLight tier={tier} />
      <Rain key={tier.rainDrops} count={tier.rainDrops} />
    </>
  )
}
