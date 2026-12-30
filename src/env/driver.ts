import { Vector3, type Camera } from 'three'
import { yielding } from '../state/device'
import { useGame } from '../state/store'
import type { Weather } from '../types'
import { agxToneMap, fillSkyTable, sampleSkyTable, sunTransmittance } from './atmosphere'
import { env, indoor, signals, useEnv } from './envState'
import {
  hourDelta, MOON_LIT_FRACTION, moonPosition, nightFactorFor, SEASON_DAY, siderealAngle, smoothstep,
  sunPosition, toWorld, wrapHour,
} from './sun'

const RAD = Math.PI / 180
/** The store is saved on every write, so the clock is flushed twice a second, not every frame. */
const FLUSH_SECONDS = 0.5
/** The shadow light turns in steps this small, so shadow edges hold still between steps. */
const LIGHT_STEP = Math.cos(0.12 * RAD)

const TARGET: Record<Weather, { fog: number; rain: number; overcast: number }> = {
  clear: { fog: 0, rain: 0, overcast: 0 },
  fog: { fog: 1, rain: 0, overcast: 0.85 },
  rain: { fog: 0, rain: 1, overcast: 1 },
}
const CLEAR_DENSITY = 0.0008
const RAIN_DENSITY = 0.0042
/** Winter fog on the plains: buildings are ghosts at 60 m and gone at 100. */
const FOG_DENSITY = 0.03

const rgb = new Float32Array(3)
const view = new Vector3()
const aim = new Vector3()
const sun = { altitude: 0, azimuth: 0 }
const moon = { altitude: 0, azimuth: 0 }
let pending = 0
let started = false
let tableAltitude = Infinity
let tableMoon = -1
/** Optional non-persisted sky/lighting override (used on the Start Menu for Golden Hour backdrop). */
let previewHour: number | null = null
export const setPreviewHour = (hour: number | null) => { previewHour = hour }

const ease = (from: number, to: number, seconds: number, dt: number) => {
  const next = from + (to - from) * (1 - Math.exp(-dt / seconds))
  return Math.abs(to - next) < 0.001 ? to : next
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Winter fog is densest around dawn and thins, without clearing, by mid-afternoon. */
export const fogThickness = (hour: number) => 0.85 + 0.15 * Math.cos(((hour - 5) / 24) * Math.PI * 2)

function advanceClock(dt: number, runClock: boolean): void {
  const game = useGame.getState()
  if (runClock && game.timeSpeed !== 0 && !yielding()) {
    pending += dt
    if (pending >= FLUSH_SECONDS) {
      const seconds = pending
      pending = 0
      game.tick(seconds)
    }
  } else pending = 0
  const { hour, timeSpeed } = useGame.getState()
  const target = hour + (pending / 60) * timeSpeed
  env.hour = started ? wrapHour(env.hour + hourDelta(env.hour, target) * (1 - Math.exp(-dt * 6))) : wrapHour(target)
}

function advanceWeather(dt: number): void {
  const goal = TARGET[useGame.getState().weather]
  const inside = Number(indoor.current) > 0.5 ? 1 : 0
  if (!started) {
    env.fog = goal.fog; env.rain = goal.rain; env.overcast = goal.overcast; env.shelter = env.adapted = inside
    signals.wet.publish(goal.rain)
  } else {
    env.fog = ease(env.fog, goal.fog, 4, dt)
    env.rain = ease(env.rain, goal.rain, 3, dt)
    env.overcast = ease(env.overcast, goal.overcast, 3.5, dt)
    env.shelter = ease(env.shelter, inside, 0.25, dt)
    env.adapted = ease(env.adapted, inside, 0.5, dt)
    const soaking = env.rain > 0.3
    signals.wet.publish(ease(signals.wet.current, soaking ? 1 : 0, soaking ? 10 : 45, dt))
  }
  signals.darkening.publish(1 - 0.38 * signals.wet.current)
}

/** Advance the shared environment by one frame. Allocates nothing. */
export function updateEnv(dt: number, camera: Camera, runClock: boolean): void {
  advanceClock(dt, runClock)
  advanceWeather(dt)
  env.elapsed += dt
  env.day = SEASON_DAY[useEnv.getState().season]

  sunPosition(previewHour ?? env.hour, env.day, sun)
  moonPosition(previewHour ?? env.hour, env.day, moon)
  toWorld(sun, env.sunDirection)
  toWorld(moon, env.moonDirection)
  env.sunAltitude = sun.altitude
  env.siderealAngle = siderealAngle(previewHour ?? env.hour, env.day)

  const gloom = Math.min(1, env.fog * 0.6 + env.rain * 0.8)
  signals.night.publish(nightFactorFor(sun.altitude, gloom))
  const dark = 1 - smoothstep(-9, -3, sun.altitude / RAD)
  const moonUp = smoothstep(0, 12, moon.altitude / RAD) * MOON_LIT_FRACTION * dark

  // Below -20 degrees the sun adds nothing, so the table stops changing overnight.
  const altitude = Math.max(sun.altitude, -20 * RAD)
  if (Math.abs(altitude - tableAltitude) > 0.0007 || Math.abs(moonUp - tableMoon) > 0.02) {
    fillSkyTable(env.sky, altitude, moonUp)
    tableAltitude = altitude
    tableMoon = moonUp
    env.skyVersion++
  }

  // One light plays both parts. They swap while both are out, so the change is never seen.
  sunTransmittance(Math.max(sun.altitude, -2 * RAD), rgb)
  const peak = Math.max(rgb[0], rgb[1], rgb[2], 1e-4)
  const sunPower = 4.5 * Math.sqrt(peak) * smoothstep(-1, 5, sun.altitude / RAD)
  const useSun = sunPower > 0.002
  const beam = 1 - Math.max(env.fog * 0.8, env.rain * 0.93)
  if (useSun) env.lightColor.setRGB(rgb[0] / peak, (rgb[1] / peak) * 0.98, (rgb[2] / peak) * 0.91) // dusty plains air
  else env.lightColor.setRGB(0.62, 0.74, 1)
  const power = useSun ? sunPower : 0.75 * moonUp
  env.lightIntensity = power * beam
  env.shadowStrength = 1 - 0.6 * env.overcast
  env.sunDisc.setRGB(rgb[0], rgb[1], rgb[2]).multiplyScalar(16 * smoothstep(-1.2, 0.5, sun.altitude / RAD))

  aim.copy(useSun ? env.sunDirection : env.moonDirection)
  // Shadows of a grazing light would run for hundreds of metres; hold it slightly above the horizon.
  aim.y = Math.max(aim.y, Math.sin(4 * RAD))
  aim.normalize()
  if (aim.dot(env.lightDirection) < LIGHT_STEP) env.lightDirection.copy(aim)

  // A cloud layer re-emits a share of all the light that lands on it.
  const { mean } = env.sky
  const share = (mix(0.33, 0.9, env.fog) * Math.max(0.05, Math.sin(Math.max(0, sun.altitude)))) / Math.PI
  const tint = env.lightColor
  const grey = (tint.r + tint.g + tint.b) / 3
  const through = mix(0.55, 1.2, env.fog)
  const level = (mean[0] + mean[1] + mean[2]) / 3
  env.cloud.setRGB(
    power * share * mix(grey, tint.r, 0.6) + through * mix(level, mean[0], 0.35),
    power * share * mix(grey, tint.g, 0.6) + through * mix(level, mean[1], 0.35),
    power * share * mix(grey, tint.b, 0.6) + through * mix(level, mean[2], 0.35),
  )

  // Fog scatters the warmth out of sunlight: a cool grey-white, not the cream of a dusty sky.
  const pale = (env.cloud.r + env.cloud.g + env.cloud.b) / 3, cool = env.fog * 0.75
  env.cloud.setRGB(mix(env.cloud.r, pale * 0.965, cool), mix(env.cloud.g, pale * 1.005, cool), mix(env.cloud.b, pale * 1.03, cool))

  const cover = env.overcast
  const night = signals.night.current
  // The added night term stands for the glow of a lit campus, and keeps paths visible at dusk.
  env.ambientSky.setRGB(
    mix(mean[0], env.cloud.r, cover) * Math.PI + 0.15 * night,
    mix(mean[1], env.cloud.g, cover) * Math.PI + 0.16 * night,
    mix(mean[2], env.cloud.b, cover) * Math.PI + 0.2 * night,
  )
  const bounce = env.lightIntensity * Math.max(0, env.lightDirection.y) * 0.16
  // Keep a gentle floor on ground bounce so shadowed faces retain crisp architectural detail.
  const groundFloor = mix(0.24, 0.08, night)
  env.ambientGround.setRGB(
    Math.max(groundFloor, env.ambientSky.r * 0.36 + bounce * tint.r),
    Math.max(groundFloor, env.ambientSky.g * 0.32 + bounce * tint.g * 0.88),
    Math.max(groundFloor * 0.96, env.ambientSky.b * 0.28 + bounce * tint.b * 0.7),
  )

  camera.getWorldDirection(view)
  env.eyeX = camera.matrixWorld.elements[12]
  env.eyeZ = camera.matrixWorld.elements[14]
  env.viewAzimuth = Math.atan2(view.x, -view.z)
  let away = Math.abs(env.viewAzimuth - sun.azimuth) % (Math.PI * 2)
  if (away > Math.PI) away = Math.PI * 2 - away
  sampleSkyTable(env.sky, 0.02, away, rgb)
  env.horizon.setRGB(
    mix(rgb[0], env.cloud.r, cover), mix(rgb[1], env.cloud.g, cover), mix(rgb[2], env.cloud.b, cover),
  )
  const thick = env.fog * fogThickness(env.hour)
  env.fogDensity = CLEAR_DENSITY + (RAIN_DENSITY - CLEAR_DENSITY) * env.rain + FOG_DENSITY * thick * thick
  env.starlight = dark * (1 - env.overcast)

  // Calibrated around ~1.05 for ACESFilmicToneMapping so sunlit walls stay crisp without blowing out.
  const rawExposure = mix(0.98, 1.16, night) * (1 + 0.42 * env.adapted * (1 - night))
  env.exposure = Math.min(1.45, Math.max(0.88, rawExposure))
  started = true
}

/** The colour fog must be handed to three.js: matched to ACESFilmicToneMapping unless a composer runs. */
export function fogColor(composed: boolean, out: { setRGB: (r: number, g: number, b: number) => unknown }): void {
  rgb[0] = env.horizon.r; rgb[1] = env.horizon.g; rgb[2] = env.horizon.b
  if (!composed) agxToneMap(rgb, env.exposure)
  out.setRGB(rgb[0], rgb[1], rgb[2])
}
