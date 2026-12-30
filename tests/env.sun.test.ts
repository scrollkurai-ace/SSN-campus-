import { ShaderChunk } from 'three'
import { describe, expect, test } from 'vitest'
import {
  agxToneMap, createSkyTable, fillSkyTable, sampleSkyTable, sunTransmittance,
} from '../src/env/atmosphere'
import { GRADE, installGrade } from '../src/env/grade'
import { birdActivity } from '../src/env/audio'
import {
  hourDelta, LATITUDE, LONGITUDE, moonPosition, nightFactorFor, type Season, SEASON_DAY, siderealAngle, solarDeclination, solarNoon,
  sunPosition, sunTimes, toWorld, wrapHour,
} from '../src/env/sun'

const DEG = 180 / Math.PI
const seasons = Object.keys(SEASON_DAY) as Season[]

describe('sun position at Kalavakkam, Chennai (real SSN OSM coords)', () => {
  test('uses real Kalavakkam SSN College of Engineering coordinates', () => {
    expect(LATITUDE).toBeCloseTo(12.7517, 4)
    expect(LONGITUDE).toBeCloseTo(80.1958, 4)
  })
  test('declination matches the solstices and equinox', () => {
    expect(solarDeclination(172) * DEG).toBeCloseTo(23.44, 1)
    expect(solarDeclination(355) * DEG).toBeCloseTo(-23.44, 1)
    expect(Math.abs(solarDeclination(79) * DEG)).toBeLessThan(0.6)
  })
  test('noon altitude is 90 - |latitude - declination|, north in summer/monsoon and south otherwise', () => {
    for (const season of seasons) {
      const day = SEASON_DAY[season]
      const decDeg = solarDeclination(day) * DEG
      const noon = sunPosition(solarNoon(day), day)
      expect(noon.altitude * DEG).toBeCloseTo(90 - Math.abs(LATITUDE - decDeg), 5)
      const expectedAzimuth = decDeg > LATITUDE ? 0 : 180
      expect(noon.azimuth * DEG).toBeCloseTo(expectedAzimuth, 3)
    }
  })
  test('sunrise and sunset agree with published Chennai-area times to within a few minutes', () => {
    expect(Math.abs(sunTimes(172).sunrise - 5.7)).toBeLessThan(0.15)
    expect(Math.abs(sunTimes(172).sunset - 18.63)).toBeLessThan(0.15)
    expect(Math.abs(sunTimes(355).sunrise - 6.43)).toBeLessThan(0.15)
    expect(Math.abs(sunTimes(355).sunset - 17.77)).toBeLessThan(0.15)
  })
  test('the sun is on the horizon at sunrise and sunset, east then west', () => {
    for (const season of seasons) {
      const day = SEASON_DAY[season]
      const { sunrise, sunset } = sunTimes(day)
      expect(sunPosition(sunrise, day).altitude * DEG).toBeCloseTo(-0.833, 3)
      expect(sunPosition(sunset, day).altitude * DEG).toBeCloseTo(-0.833, 3)
      const out = { x: 0, y: 0, z: 0 }
      expect(toWorld(sunPosition(sunrise, day), out).x).toBeGreaterThan(0.8)
      expect(toWorld(sunPosition(sunset, day), out).x).toBeLessThan(-0.8)
    }
  })
  test('world axes: the winter noon sun stands in the south (+z)', () => {
    const out = toWorld(sunPosition(solarNoon(SEASON_DAY.winter), SEASON_DAY.winter), { x: 0, y: 0, z: 0 })
    expect(out.z).toBeGreaterThan(0.5)
    expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(1)
  })
})

describe('midnight wrap', () => {
  test('sun, moon and stars do not jump at midnight', () => {
    for (const season of seasons) {
      const day = SEASON_DAY[season]
      const a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 0, z: 0 }
      for (const body of [sunPosition, moonPosition]) {
        toWorld(body(23.9999, day), a); toWorld(body(0.0001, day), b)
        expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(1e-3)
      }
      expect(Math.cos(siderealAngle(24, day) - siderealAngle(0, day))).toBeCloseTo(1, 8)
    }
  })
  test('the clock eases the short way round', () => {
    expect(hourDelta(23.5, 0.5)).toBeCloseTo(1)
    expect(hourDelta(0.5, 23.5)).toBeCloseTo(-1)
    expect(hourDelta(6, 18)).toBe(12)
    expect(wrapHour(24)).toBe(0)
    expect(wrapHour(-0.5)).toBe(23.5)
  })
})

describe('night factor', () => {
  test('is 0 at noon, 1 at midnight, and never decreases through dusk', () => {
    const day = SEASON_DAY.spring
    expect(nightFactorFor(sunPosition(12.2, day).altitude, 1)).toBe(0)
    expect(nightFactorFor(sunPosition(0, day).altitude)).toBe(1)
    let last = 0
    for (let h = 16; h < 21; h += 0.05) {
      const f = nightFactorFor(sunPosition(h, day).altitude)
      expect(f).toBeGreaterThanOrEqual(last)
      last = f
    }
    expect(last).toBe(1)
  })
  test('gloomy weather brings lamps on earlier', () => {
    expect(nightFactorFor(0.07, 1)).toBeGreaterThan(nightFactorFor(0.07, 0))
  })
  test('the moon lights the middle of the night in every season', () => {
    for (const season of seasons) expect(moonPosition(0, SEASON_DAY[season]).altitude * DEG).toBeGreaterThan(20)
  })
})

describe('sky colour', () => {
  const sky = createSkyTable()
  const rgb = new Float32Array(3)
  test('noon sky is blue overhead and paler at the horizon', () => {
    fillSkyTable(sky, 60 / DEG, 0)
    const [r, , b] = sampleSkyTable(sky, Math.PI / 2, 0, rgb)
    expect(b / r).toBeGreaterThan(2)
    const [hr, , hb] = sampleSkyTable(sky, 0.02, 1.5, rgb)
    expect(hb / hr).toBeLessThan(b / r)
  })
  test('sunset is warm near the sun and cooler opposite', () => {
    fillSkyTable(sky, 0, 0)
    const near = [...sampleSkyTable(sky, 0.05, 0, rgb)]
    const far = [...sampleSkyTable(sky, 0.4, Math.PI, rgb)]
    expect(near[0]).toBeGreaterThan(near[2])
    expect(near[0] / near[2]).toBeGreaterThan(far[0] / far[2])
  })
  test('direct sunlight reddens as it sinks and stops below the horizon', () => {
    const high = [...sunTransmittance(1, rgb)], low = [...sunTransmittance(0.03, rgb)]
    expect(low[0] / low[2]).toBeGreaterThan(3 * (high[0] / high[2]))
    expect(Math.max(...sunTransmittance(-0.1, rgb))).toBeLessThan(0.01)
  })
  test('every entry is finite and positive at any sun height', () => {
    for (let a = -90; a <= 90; a += 7.5) {
      fillSkyTable(sky, a / DEG, 0.5)
      expect(sky.data.every((v) => Number.isFinite(v) && v > 0)).toBe(true)
    }
  })
  test('tone mapping keeps greys grey, rises with light and stays within 0..1', () => {
    let last = -1
    for (const v of [0.001, 0.02, 0.18, 0.6, 2, 9, 100]) {
      const grey = new Float32Array(GRADE.balance.map((k) => v / k)); agxToneMap(grey, 1)
      expect(Math.max(...grey) - Math.min(...grey)).toBeLessThan(0.01)
      expect(grey[1]).toBeGreaterThan(last)
      expect(grey[1]).toBeLessThanOrEqual(1)
      last = grey[1]
    }
  })
})

test("the grade finds its place in three's shader, once", () => {
  installGrade()
  const once = ShaderChunk.tonemapping_pars_fragment
  installGrade()
  expect(ShaderChunk.tonemapping_pars_fragment).toBe(once)
  expect(once.match(/campusGrade/g)).toHaveLength(1)
  expect(once).toContain(`vec3( ${GRADE.power.toFixed(4)} )`)
})

test('coastal campus birds sing at dawn, rest at noon and sleep at night', () => {
  const day = SEASON_DAY.spring
  const { sunrise } = sunTimes(day)
  expect(birdActivity(sunrise + 0.5, day)).toBeGreaterThan(0.9)
  expect(birdActivity(13, day)).toBeLessThan(0.5)
  expect(birdActivity(0, day)).toBe(0)
  expect(birdActivity(23.9, day)).toBe(0)
})
