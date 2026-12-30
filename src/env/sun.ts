/** Low-precision solar and lunar positions for the campus. Pure maths, no three.js. */

export const LATITUDE = 12.7517
export const LONGITUDE = 80.1958
/** Indian Standard Time is solar time at 82.5 E, so Kalavakkam (80.20 E) runs about 9.2 minutes late. */
const IST_MERIDIAN = 82.5

export type Season = 'winter' | 'spring' | 'summer' | 'monsoon' | 'autumn'

/** Representative day of the year for South-Indian coastal seasons (Kalavakkam, Chennai / OMR). */
export const SEASON_DAY: Record<Season, number> = {
  winter: 5, // 5 January — mild coastal morning
  spring: 80, // 21 March — warm equinox
  summer: 161, // 10 June — bright summer (sun passes slightly north of zenith at 12.75 N)
  monsoon: 217, // 5 August — SW monsoon clouds
  autumn: 298, // 25 October — NE monsoon season
}

export interface SkyAngles {
  /** Radians above the horizon. */
  altitude: number
  /** Radians clockwise from north (east is PI / 2). */
  azimuth: number
}
export interface Vec3 { x: number; y: number; z: number }

const RAD = Math.PI / 180
const TAU = Math.PI * 2
const OBLIQUITY = 23.437 * RAD
/** The moon trails the sun by this angle: a bright, just-past-full moon that is up most of the night. */
export const MOON_ELONGATION = 200 * RAD
export const MOON_LIT_FRACTION = (1 - Math.cos(MOON_ELONGATION)) / 2

const mod = (v: number, n: number) => ((v % n) + n) % n

interface SolarDay { day: number; longitude: number; ascension: number; declination: number; noon: number; equation: number }
let today: SolarDay | null = null

const ascensionOf = (longitude: number) => Math.atan2(Math.cos(OBLIQUITY) * Math.sin(longitude), Math.cos(longitude))
const declinationOf = (longitude: number) => Math.asin(Math.sin(OBLIQUITY) * Math.sin(longitude))

/** Sun coordinates at noon on a day of 2026. The latest day is kept, so per-frame calls allocate nothing. */
function solarDay(day: number): SolarDay {
  if (today?.day === day) return today
  const d = 9496 + day // days since J2000
  const mean = (280.46 + 0.9856474 * d) * RAD
  const anomaly = (357.528 + 0.9856003 * d) * RAD
  const longitude = mean + (1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD
  const ascension = ascensionOf(longitude)
  const equation = ((mod(mean - ascension + Math.PI, TAU) - Math.PI) / RAD) * 4
  const noon = 12 + (IST_MERIDIAN - LONGITUDE) / 15 - equation / 60
  today = { day, longitude, ascension, declination: declinationOf(longitude), noon, equation }
  return today
}

export const solarDeclination = (day: number) => solarDay(day).declination

/** Apparent minus mean solar time, in minutes. */
export const equationOfTime = (day: number) => solarDay(day).equation

/** Clock hour (IST) at which the sun crosses the meridian. */
export const solarNoon = (day: number) => solarDay(day).noon

/** Sun hour angle in radians; 0 at solar noon, positive in the afternoon. */
export const hourAngle = (hour: number, day: number) => (hour - solarNoon(day)) * 15 * RAD

function horizontal(ha: number, dec: number, out: SkyAngles): SkyAngles {
  const lat = LATITUDE * RAD
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)
  const east = -Math.cos(dec) * Math.sin(ha)
  const north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha)
  out.altitude = Math.asin(Math.min(1, Math.max(-1, up)))
  out.azimuth = mod(Math.atan2(east, north), TAU)
  return out
}

/** Pass `out` in per-frame code to reuse the result object. */
export const sunPosition = (hour: number, day: number, out: SkyAngles = { altitude: 0, azimuth: 0 }): SkyAngles =>
  horizontal(hourAngle(hour, day), solarDeclination(day), out)

export function moonPosition(hour: number, day: number, out: SkyAngles = { altitude: 0, azimuth: 0 }): SkyAngles {
  const { longitude, ascension } = solarDay(day)
  const moon = longitude + MOON_ELONGATION
  return horizontal(hourAngle(hour, day) + ascension - ascensionOf(moon), declinationOf(moon), out)
}

/** Unit direction in world axes: x east, y up, z south. */
export function toWorld(angles: SkyAngles, out: Vec3): Vec3 {
  const flat = Math.cos(angles.altitude)
  out.x = flat * Math.sin(angles.azimuth)
  out.y = Math.sin(angles.altitude)
  out.z = -flat * Math.cos(angles.azimuth)
  return out
}

/** Angle of the star sphere: right ascension currently on the meridian. */
export const siderealAngle = (hour: number, day: number) =>
  mod(hourAngle(hour, day) + solarDay(day).ascension, TAU)

/** Sunrise, solar noon and sunset as IST clock hours (upper limb, standard refraction). */
export function sunTimes(day: number): { sunrise: number; noon: number; sunset: number } {
  const lat = LATITUDE * RAD
  const dec = solarDeclination(day)
  const cosH = (Math.sin(-0.833 * RAD) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec))
  const half = Math.acos(cosH) / RAD / 15
  const noon = solarNoon(day)
  return { sunrise: noon - half, noon, sunset: noon + half }
}

export const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * 0 in daylight, 1 once it is dark enough for lamps. `gloom` (0..1) is how much the weather hides
 * the sky; it makes lamps come on earlier without ever lighting them at midday.
 */
export const nightFactorFor = (sunAltitude: number, gloom = 0) =>
  1 - smoothstep(-6, 3 + 5 * gloom, sunAltitude / RAD)

export const wrapHour = (h: number) => mod(h, 24)

/** Signed shortest way round the clock from a to b, in (-12, 12]. */
export const hourDelta = (a: number, b: number) => {
  const d = mod(b - a, 24)
  return d > 12 ? d - 24 : d
}
