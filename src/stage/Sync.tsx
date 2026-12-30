import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Color } from 'three'
import { env, envFocus, footstep, indoor, nightFactor, wetness, type Surface } from '../env'
import { sampleSkyTable } from '../env/atmosphere'
import { setKitNight, setKitSky, setKitWet, setKitWind, useKitClock } from '../kit'
import { playerPose, SPEED, usePlayerState } from '../player'
import { zoneAt } from './zones'

const rgb = new Float32Array(3)
const top = new Color()
const low = new Color()

/** Sky colour a quarter turn from the sun, which is what most of a facade mirrors, under the current cloud. */
function reflected(elevation: number, out: Color): Color {
  sampleSkyTable(env.sky, elevation, Math.PI / 2, rgb)
  return out.setRGB(rgb[0], rgb[1], rgb[2]).lerp(env.cloud, env.overcast)
}

const ZONE_SECONDS = 0.1

/** The one place where sky, player and building kit meet. Reads live values, sets no React state. */
export function Sync() {
  useKitClock()
  const live = useRef({ sinceZone: ZONE_SECONDS, stride: 0, surface: 'grass' as Surface })

  useEffect(() => {
    envFocus.current = playerPose.position
    return () => {
      envFocus.current = null
      indoor.current = 0
    }
  }, [])

  useFrame((_, delta) => {
    const l = live.current
    const { position, speed, grounded, ready } = playerPose
    setKitNight(nightFactor.current)
    setKitWet(wetness.current, env.shelter)
    setKitWind(0.8 + env.rain * 0.9)
    setKitSky(reflected(1, top), reflected(0.06, low))

    l.sinceZone += delta
    if (l.sinceZone >= ZONE_SECONDS) {
      l.sinceZone = 0
      const zone = ready ? zoneAt(position.x, position.y, position.z) : null
      indoor.current = zone && zone.indoor !== false ? 1 : 0
      l.surface = zone?.surface ?? 'stone'
    }

    const { riding, sitting } = usePlayerState.getState()
    if (!grounded || riding !== null || sitting || speed < 0.4) return
    l.stride += speed * delta
    const running = speed > (SPEED.walk + SPEED.run) / 2
    if (l.stride < (running ? 1.25 : 0.72)) return
    l.stride = 0
    footstep(l.surface, running ? 1.5 : 1)
  })
  return null
}
