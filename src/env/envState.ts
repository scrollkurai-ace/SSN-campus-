import { Color, Vector3 } from 'three'
import { create } from 'zustand'
import { createSkyTable } from './atmosphere'
import type { Season } from './sun'

/** Local, unsaved environment settings. */
export const useEnv = create<{ season: Season; setSeason: (season: Season) => void }>()((set) => ({
  season: 'spring',
  setSeason: (season) => set({ season }),
}))

/** A number shared outside React: read `current` per frame, `subscribe` for occasional changes. */
export interface Signal {
  readonly current: number
  /** The same value as a live shader uniform, for use in onBeforeCompile. */
  readonly uniform: { value: number }
  /** Called at once with the present value, then whenever it moves by about 2% or settles at 0 or 1. */
  subscribe: (listener: (value: number) => void) => () => void
}

interface WritableSignal extends Signal {
  publish: (value: number) => void
}

export function createSignal(initial: number, step = 0.02): WritableSignal {
  const listeners = new Set<(value: number) => void>()
  const uniform = { value: initial }
  let told = initial
  return {
    get current() { return uniform.value },
    uniform,
    subscribe(listener) {
      listeners.add(listener)
      listener(uniform.value)
      return () => { listeners.delete(listener) }
    },
    publish(value) {
      uniform.value = value
      const settled = (value === 0 || value === 1) && value !== told
      if (!settled && Math.abs(value - told) < step) return
      told = value
      for (const listener of listeners) listener(value)
    },
  }
}

const night = createSignal(0)
const wet = createSignal(0)
const darkening = createSignal(1)

/** 0 by day, 1 when lamps and windows should be lit. */
export const nightFactor: Signal = night
/** 0 dry to 1 soaked. Builds up during rain and dries slowly afterwards. Use it to lower roughness. */
export const wetness: Signal = wet
/** Multiply outdoor ground and wall colours by this: 1 dry, 0.62 soaked. */
export const wetDarkening: Signal = darkening

/** Set `current` to 1 when the player is under a roof and 0 outside. Stops rain, muffles sound. */
export const indoor: { current: number } = { current: 0 }

/**
 * Point `current` at the player's live position vector so shadows follow the player.
 * While null, the camera position is used.
 */
export const envFocus: { current: Vector3 | null } = { current: null }

/** Set while the post-processing chain owns tone mapping. */
export const composer = { active: false }

/** Everything the sky, lights, rain and sound read each frame. Written only by the driver. */
export const env = {
  /** Smoothed clock hour, including time since the last store tick. */
  hour: 8,
  day: 80,
  elapsed: 0,
  sunAltitude: 0,
  sunDirection: new Vector3(0, 1, 0),
  moonDirection: new Vector3(0, -1, 0),
  /** Direction towards whichever of sun or moon is casting shadows. */
  lightDirection: new Vector3(0, 1, 0),
  lightColor: new Color(1, 1, 1),
  lightIntensity: 1,
  shadowStrength: 1,
  /** Ambient irradiance from above and bounced from the ground. */
  ambientSky: new Color(),
  ambientGround: new Color(),
  sky: createSkyTable(),
  /** Goes up whenever `sky` is refilled. */
  skyVersion: 0,
  /** Radiance of a full cloud or fog layer, before exposure. */
  cloud: new Color(),
  sunDisc: new Color(),
  /** Weather amounts, 0..1, eased. */
  fog: 0,
  rain: 0,
  overcast: 0,
  fogDensity: 0,
  /** Horizon colour in the view direction, before exposure. */
  horizon: new Color(),
  exposure: 1,
  /** Eased copy of `indoor`. */
  shelter: 0,
  /** The same, at the pace eyes get used to a darker place. */
  adapted: 0,
  starlight: 0,
  siderealAngle: 0,
  eyeX: 0,
  eyeZ: 0,
  /** View direction, radians clockwise from north. */
  viewAzimuth: 0,
}

export const signals = { night, wet, darkening }
