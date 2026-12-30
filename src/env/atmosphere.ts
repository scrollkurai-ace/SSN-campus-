/**
 * Single-scattering sky (Rayleigh, haze, ozone) baked into a small table on the CPU.
 * The dome shader, fog, ambient light and sun colour all read the same table, so they always agree.
 * Distances are kilometres.
 */
import { GRADE } from './grade'

export const LUT_W = 24 // azimuth from the sun, 0..PI
export const LUT_H = 24 // elevation 0..PI/2, square-root spaced towards the horizon

const GROUND = 6360
const TOP = 6440
const EYE = 0.25
const RAYLEIGH = [5.802e-3, 13.558e-3, 33.1e-3] as const
const OZONE = [0.65e-3, 1.881e-3, 0.085e-3] as const
/** The plains are hazy: several times the textbook clean-air aerosol. */
const MIE = 3.996e-3 * 4
const MIE_EXT = MIE * 1.11
const MIE_G = 0.76
const SUN_POWER = 17

const rho = (h: number) => Math.exp(-h / 8)
const haze = (h: number) => Math.exp(-h / 1.2)
const ozone = (h: number) => Math.max(0, 1 - Math.abs(h - 25) / 15)

const T_H = 24
const T_MU = 96
const MU_MIN = -0.25
let table: Float32Array | null = null

/** Sunlight surviving to altitude h when the sun's zenith cosine there is mu. */
function buildTransmittance(): Float32Array {
  const t = new Float32Array(T_H * T_MU * 3)
  for (let j = 0; j < T_H; j++) {
    const r = GROUND + (TOP - GROUND) * (j / (T_H - 1)) ** 2 + 0.001
    for (let i = 0; i < T_MU; i++) {
      const mu = MU_MIN + ((1 - MU_MIN) * i) / (T_MU - 1)
      const b = r * mu
      const hitsGround = mu < 0 && b * b - r * r + GROUND * GROUND > 0
      const at = (j * T_MU + i) * 3
      if (hitsGround) continue
      const length = -b + Math.sqrt(Math.max(0, b * b - r * r + TOP * TOP))
      const steps = 40
      let dr = 0, dm = 0, dz = 0
      for (let s = 0; s < steps; s++) {
        const x = ((s + 0.5) / steps) * length
        const h = Math.max(0, Math.sqrt(r * r + x * x + 2 * b * x) - GROUND)
        dr += rho(h); dm += haze(h); dz += ozone(h)
      }
      const ds = length / steps
      for (let c = 0; c < 3; c++) {
        t[at + c] = Math.exp(-(RAYLEIGH[c] * dr + MIE_EXT * dm + OZONE[c] * dz) * ds)
      }
    }
  }
  return t
}

const tr = new Float32Array(3)
function transmittance(h: number, mu: number, out: Float32Array): void {
  table ??= buildTransmittance()
  const y = Math.sqrt(Math.min(1, Math.max(0, h / (TOP - GROUND)))) * (T_H - 1)
  const x = Math.min(1, Math.max(0, (mu - MU_MIN) / (1 - MU_MIN))) * (T_MU - 1)
  const j = Math.min(T_H - 2, y | 0), i = Math.min(T_MU - 2, x | 0)
  const fy = y - j, fx = x - i
  const a = (j * T_MU + i) * 3, b = a + T_MU * 3
  for (let c = 0; c < 3; c++) {
    const lo = table[a + c] + (table[a + 3 + c] - table[a + c]) * fx
    const hi = table[b + c] + (table[b + 3 + c] - table[b + c]) * fx
    out[c] = lo + (hi - lo) * fy
  }
}

/** Direct sun colour at ground level: near white when high, deep orange at the horizon, black below. */
export function sunTransmittance(sunAltitude: number, out: Float32Array): Float32Array {
  transmittance(EYE, Math.sin(sunAltitude), out)
  return out
}

const STEPS = 14
/** Sky radiance for one direction. Elevation and azimuth-from-sun in radians. */
export function skyRadiance(elevation: number, azimuth: number, sunAltitude: number, out: Float32Array): void {
  const dy = Math.sin(elevation), flat = Math.cos(elevation)
  const sx = Math.cos(sunAltitude), sy = Math.sin(sunAltitude)
  const along = flat * Math.cos(azimuth)
  const cos = along * sx + dy * sy
  const pr = (3 / (16 * Math.PI)) * (1 + cos * cos)
  const g2 = MIE_G * MIE_G
  const pm = ((3 / (8 * Math.PI)) * (1 - g2) * (1 + cos * cos)) / ((2 + g2) * (1 + g2 - 2 * MIE_G * cos) ** 1.5)
  const r0 = GROUND + EYE
  const b = r0 * dy
  const length = -b + Math.sqrt(b * b - r0 * r0 + TOP * TOP)
  let odr = 0, odm = 0, odz = 0, previous = 0
  out[0] = out[1] = out[2] = 0
  for (let s = 1; s <= STEPS; s++) {
    const end = length * (s / STEPS) ** 2
    const t = (previous + end) / 2, ds = end - previous
    previous = end
    const r = Math.sqrt(r0 * r0 + t * t + 2 * b * t)
    const h = Math.max(0, r - GROUND)
    const er = rho(h) * ds, em = haze(h) * ds, ez = ozone(h) * ds
    odr += er / 2; odm += em / 2; odz += ez / 2
    transmittance(h, ((r0 + t * dy) * sy + t * along * sx) / r, tr)
    for (let c = 0; c < 3; c++) {
      const view = Math.exp(-(RAYLEIGH[c] * odr + MIE_EXT * odm + OZONE[c] * odz))
      // The last term stands in for light scattered more than once.
      out[c] += SUN_POWER * view * tr[c] * (RAYLEIGH[c] * er * (pr + 0.035) + MIE * em * (pm + 0.035))
    }
    odr += er / 2; odm += em / 2; odz += ez / 2
  }
}

const luminance = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const px = new Float32Array(3)

export interface SkyTable {
  /** RGB triples, row = elevation, column = azimuth from the sun. */
  data: Float32Array
  /** Cosine-weighted mean radiance of the whole sky. */
  mean: Float32Array
}
export const createSkyTable = (): SkyTable => ({
  data: new Float32Array(LUT_W * LUT_H * 3), mean: new Float32Array(3),
})

/**
 * Fill the table for a sun altitude. Twilight is brightened the way an eye adapts, and a blue
 * night floor (0..1 `moonlight` lifts it) keeps the campus readable after dark.
 */
export function fillSkyTable(sky: SkyTable, sunAltitude: number, moonlight: number): void {
  const { data, mean } = sky
  mean.fill(0)
  let weight = 0
  for (let y = 0; y < LUT_H; y++) {
    const elevation = (y / (LUT_H - 1)) ** 2 * (Math.PI / 2)
    // Solid angle times cosine, with the square-root spacing folded in.
    const w = Math.sin(elevation) * Math.cos(elevation) * y
    for (let x = 0; x < LUT_W; x++) {
      skyRadiance(elevation, (x / (LUT_W - 1)) * Math.PI, sunAltitude, px)
      const at = (y * LUT_W + x) * 3
      for (let c = 0; c < 3; c++) { data[at + c] = px[c]; mean[c] += px[c] * w }
      weight += w
    }
  }
  for (let c = 0; c < 3; c++) mean[c] /= weight
  const level = luminance(mean[0], mean[1], mean[2])
  const gain = Math.min(30, Math.max(1, (0.24 / (level + 1e-4)) ** 0.6))
  // A camera records richer skies than plain arithmetic. Not at sunset though: pushed further, the dusty orange turns crimson.
  const vivid = 1.2 - 0.15 * Math.exp(-((sunAltitude / 0.16) ** 2))
  const lift = 0.55 + 0.45 * moonlight
  for (let y = 0; y < LUT_H; y++) {
    const low = 1 - y / (LUT_H - 1)
    const nr = (0.011 + 0.03 * low * low) * lift
    const ng = (0.02 + 0.032 * low * low) * lift
    const nb = (0.05 + 0.036 * low * low) * lift
    for (let x = 0; x < LUT_W; x++) {
      const at = (y * LUT_W + x) * 3
      const grey = luminance(data[at], data[at + 1], data[at + 2])
      data[at] = Math.max(0, grey + (data[at] - grey) * vivid) * gain + nr
      data[at + 1] = Math.max(0, grey + (data[at + 1] - grey) * vivid) * gain + ng
      data[at + 2] = Math.max(0, grey + (data[at + 2] - grey) * vivid) * gain + nb
    }
  }
  mean[0] = mean[0] * gain + 0.018 * lift
  mean[1] = mean[1] * gain + 0.027 * lift
  mean[2] = mean[2] * gain + 0.058 * lift
}

/** Bilinear lookup with the same spacing the shader uses. */
export function sampleSkyTable(sky: SkyTable, elevation: number, azimuth: number, out: Float32Array): Float32Array {
  const v = Math.sqrt(Math.min(1, Math.max(0, elevation / (Math.PI / 2)))) * (LUT_H - 1)
  const u = Math.min(1, Math.abs(azimuth) / Math.PI) * (LUT_W - 1)
  const y = Math.min(LUT_H - 2, v | 0), x = Math.min(LUT_W - 2, u | 0)
  const a = (y * LUT_W + x) * 3, b = a + LUT_W * 3
  for (let c = 0; c < 3; c++) {
    const lo = sky.data[a + c] + (sky.data[a + 3 + c] - sky.data[a + c]) * (u - x)
    const hi = sky.data[b + c] + (sky.data[b + 3 + c] - sky.data[b + c]) * (u - x)
    out[c] = lo + (hi - lo) * (v - y)
  }
  return out
}

// Column-major, copied in meaning from three.js so that fog matches the sky dome exactly.
const SRGB_TO_AGX = multiply(
  [0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903,
    0.0482516061458583, 0.101439036467562, 0.811302368396859],
  [0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.088, 0.0433, 0.0113, 0.8956],
)
const AGX_OUTSET = [1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323,
  1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405]
const REC2020_TO_SRGB = [1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187]
const AGX_MIN = -12.47393
const AGX_RANGE = 4.026069 - AGX_MIN

function multiply(a: number[], b: number[]): number[] {
  return b.map((_, i) => {
    const row = i % 3, col = i - row
    return a[row] * b[col] + a[row + 3] * b[col + 1] + a[row + 6] * b[col + 2]
  })
}
function transform(m: number[], v: Float32Array): void {
  const x = v[0], y = v[1], z = v[2]
  for (let r = 0; r < 3; r++) v[r] = m[r] * x + m[r + 3] * y + m[r + 6] * z
}

/** AgX tone mapping with the campus grade, matching the shader. Edits linear rgb in place. */
export function agxToneMap(rgb: Float32Array, exposure: number): void {
  for (let c = 0; c < 3; c++) rgb[c] *= exposure * GRADE.balance[c]
  transform(SRGB_TO_AGX, rgb)
  for (let c = 0; c < 3; c++) {
    const x = Math.min(1, Math.max(0, (Math.log2(Math.max(rgb[c], 1e-10)) - AGX_MIN) / AGX_RANGE))
    const x2 = x * x, x4 = x2 * x2
    rgb[c] = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232
    rgb[c] = Math.max(0, rgb[c]) ** GRADE.power
  }
  const grey = luminance(rgb[0], rgb[1], rgb[2])
  for (let c = 0; c < 3; c++) rgb[c] = grey + (rgb[c] - grey) * GRADE.saturation
  transform(AGX_OUTSET, rgb)
  for (let c = 0; c < 3; c++) rgb[c] = Math.max(0, rgb[c]) ** 2.2
  transform(REC2020_TO_SRGB, rgb)
  for (let c = 0; c < 3; c++) rgb[c] = Math.min(1, Math.max(0, rgb[c]))
}
