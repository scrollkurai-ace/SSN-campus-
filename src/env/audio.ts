import { useGame } from '../state/store'
import {
  CLOCK_TOWER_HUB,
  MAIN_GATE_ANCHOR,
  MECH_GROUNDS_ANCHOR,
  OAT_ANCHOR,
  SSN_OFFICIAL_GEO,
  SW_LAKE,
} from '../data/ssnMapLayout'
import { env, useEnv, wetness } from './envState'
import { smoothstep, sunTimes } from './sun'

/**
 * All sound is synthesised here; nothing is loaded. The context is created on the first tap, click or
 * key press, never earlier, and is suspended while muted or while the tab is hidden.
 */

export type Surface = 'stone' | 'grass' | 'wood' | 'carpet' | 'gravel'
export type Chime = 'tap' | 'collect' | 'success'

/** Rajiv Gandhi Salai (OMR) runs along the east edge of the official SSN map. */
const OMR_X = SSN_OFFICIAL_GEO.omrHighwayX
const MECH_GROUNDS = MECH_GROUNDS_ANCHOR.centroid
const CLOCK_TOWER = CLOCK_TOWER_HUB.center
const CANTEEN: readonly [number, number] = [-207.0, -45.7]
const ASHWINS: readonly [number, number] = [0, -25]
const LAKE_EDGE: readonly [number, number] = [-190, 90]
const OAT: readonly [number, number] = OAT_ANCHOR.center
const FULL_VOLUME = 0.8

/** Upbeat indie-rock band progression at Instincts OAT (~122 BPM, 8th-note steps). */
const BAND_STEP = 60 / 122 / 2
const BAND_BASS = [73.42, 55.0, 61.74, 49.0] as const // D2, A1, B1, G1
const BAND_CHORDS: readonly (readonly number[])[] = [
  [293.66, 369.99, 440.0], // D
  [220.0, 277.18, 329.63], // A
  [246.94, 293.66, 369.99], // Bm
  [196.0, 246.94, 293.66], // G
]

/** Gentle warm acoustic guitar chords around Clock Tower at night (Hz). */
const GUITAR_CHORDS: readonly (readonly number[])[] = [
  [196.0, 246.94, 293.66, 369.99, 440.0], // Gmaj9
  [164.81, 246.94, 293.66, 392.0, 493.88], // Em7
  [130.81, 196.0, 246.94, 329.63, 392.0], // Cmaj7
  [146.83, 220.0, 293.66, 369.99, 440.0], // Dadd9
]

interface Bed { gain: GainNode; pan?: StereoPannerNode }
interface Graph {
  ctx: AudioContext
  master: GainNode
  outdoor: GainNode
  muffle: BiquadFilterNode
  near: GainNode
  white: AudioBuffer
  brown: AudioBuffer
  rain: Bed
  patter: Bed
  crickets: Bed
  highway: Bed
  hum: Bed
  lake: Bed
}

let graph: Graph | null = null
let gestured = false
let nextUpdate = 0
let nextBird = 0
let nextTruck = 0
let nextThunder = 0
let nextCheer = 0
let nextGuitar = 0
let guitarStep = 0
let nextBand = 0
let bandStep = 0

const between = (a: number, b: number) => a + Math.random() * (b - a)

function noiseBuffer(ctx: AudioContext, seconds: number, colour: 'white' | 'brown'): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds)
  const fade = Math.floor(ctx.sampleRate * 0.25)
  const raw = new Float32Array(length + fade)
  let last = 0
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1
    last = (last + 0.02 * white) / 1.02
    raw[i] = colour === 'white' ? white * 0.6 : last * 3.5
  }
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const out = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    const t = i / fade
    out[i] = t < 1 ? raw[i] * Math.sqrt(t) + raw[length + i] * Math.sqrt(1 - t) : raw[i]
  }
  return buffer
}

function cricketBuffer(ctx: AudioContext): AudioBuffer {
  const seconds = 3
  const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate)
  const voices = [
    { pitch: 4180, period: 0.6, pulses: 4, start: 0.05, level: 0.5, side: 0.25 },
    { pitch: 4520, period: 0.75, pulses: 3, start: 0.3, level: 0.35, side: 0.8 },
    { pitch: 3890, period: 1, pulses: 5, start: 0.55, level: 0.28, side: 0.55 },
  ]
  for (let channel = 0; channel < 2; channel++) {
    const out = buffer.getChannelData(channel)
    for (const v of voices) {
      const level = v.level * (channel ? v.side : 1 - v.side)
      for (let i = 0; i < out.length; i++) {
        const t = i / ctx.sampleRate
        const pulse = ((t - v.start + v.period) % v.period) / 0.034
        if (pulse >= v.pulses) continue
        const swell = Math.sin((pulse % 1) * Math.PI)
        out[i] += Math.sin(t * v.pitch * Math.PI * 2) * swell * swell * level
      }
    }
  }
  return buffer
}

function build(): Graph {
  const ctx = new AudioContext({ latencyHint: 'interactive' })
  const gain = (value: number, to: AudioNode) => {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(to)
    return node
  }
  const filter = (type: BiquadFilterType, frequency: number, to: AudioNode, q = 0.7) => {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    node.Q.value = q
    node.connect(to)
    return node
  }
  const loop = (buffer: AudioBuffer, to: AudioNode, rate = 1) => {
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.playbackRate.value = rate
    source.connect(to)
    source.start(0, Math.random() * buffer.duration)
  }

  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -14
  limiter.connect(ctx.destination)
  const master = gain(0, limiter)
  const near = gain(1, master)
  const muffle = filter('lowpass', 18000, master)
  const outdoor = gain(1, muffle)

  const white = noiseBuffer(ctx, 5, 'white')
  const brown = noiseBuffer(ctx, 7, 'brown')

  const rain = gain(0, outdoor)
  loop(white, filter('highpass', 900, filter('lowpass', 7200, rain)))
  const patter = gain(0, outdoor)
  loop(brown, filter('bandpass', 420, patter, 0.5), 1.3)
  const crickets = gain(0, outdoor)
  loop(cricketBuffer(ctx), crickets)
  const pan = ctx.createStereoPanner()
  pan.connect(outdoor)
  const highway = gain(0, pan)
  loop(brown, filter('lowpass', 210, highway), 0.8)
  const hum = gain(0, outdoor)
  loop(brown, filter('bandpass', 520, filter('lowpass', 1100, hum), 0.65), 1.05)
  // Soft coastal breeze and water lapping near the SW lakefront behind Mini Aud / Phys & Chem Lab.
  const lake = gain(0, outdoor)
  loop(white, filter('lowpass', 620, filter('highpass', 140, lake)), 0.72)

  return {
    ctx, master, outdoor, muffle, near, white, brown,
    rain: { gain: rain }, patter: { gain: patter }, crickets: { gain: crickets },
    highway: { gain: highway, pan }, hum: { gain: hum }, lake: { gain: lake },
  }
}

function sync(): void {
  const { muted } = useGame.getState()
  const play = gestured && !muted && !document.hidden
  if (play && !graph) {
    if (typeof AudioContext === 'undefined') return
    try {
      graph = build()
    } catch {
      return
    }
    const now = graph.ctx.currentTime
    nextBird = now + 1.5
    nextTruck = now + between(8, 20)
    nextThunder = now + between(12, 30)
    nextCheer = now + between(4, 9)
    nextGuitar = now + 0.6
    nextBand = now + 0.2
  }
  if (!graph) return
  const { ctx, master } = graph
  const t = ctx.currentTime
  master.gain.cancelScheduledValues(t)
  if (play) {
    void ctx.resume().catch(() => {})
    master.gain.setTargetAtTime(FULL_VOLUME, t, 0.25)
  } else {
    master.gain.setValueAtTime(0, t)
    void ctx.suspend().catch(() => {})
  }
}

const audible = () => (graph && graph.ctx.state === 'running' && !useGame.getState().muted ? graph : null)

function tone(
  g: Graph, to: AudioNode, at: number, pitches: number[], length: number, level: number,
  type: OscillatorType = 'sine',
): void {
  const osc = g.ctx.createOscillator()
  const amp = g.ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(pitches[0], at)
  for (let i = 1; i < pitches.length; i++) {
    osc.frequency.linearRampToValueAtTime(pitches[i], at + (length * i) / (pitches.length - 1))
  }
  amp.gain.setValueAtTime(0, at)
  amp.gain.linearRampToValueAtTime(level, at + Math.min(0.02, length * 0.25))
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(amp).connect(to)
  osc.onended = () => amp.disconnect()
  osc.start(at)
  osc.stop(at + length + 0.02)
}

function pluck(g: Graph, to: AudioNode, at: number, hz: number, level: number): void {
  const filter = g.ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(hz * 4.5, at)
  filter.frequency.exponentialRampToValueAtTime(hz * 1.4, at + 1.1)
  filter.connect(to)
  tone(g, filter, at, [hz, hz * 0.998], 1.5, level, 'triangle')
  tone(g, filter, at, [hz * 2, hz * 1.996], 0.7, level * 0.28, 'sine')
  const tail = g.ctx.createConstantSource()
  tail.onended = () => filter.disconnect()
  tail.start(at)
  tail.stop(at + 1.65)
}

function burst(
  g: Graph, to: AudioNode, at: number, buffer: AudioBuffer, type: BiquadFilterType, frequency: number,
  attack: number, length: number, level: number,
): void {
  const source = g.ctx.createBufferSource()
  const filter = g.ctx.createBiquadFilter()
  const amp = g.ctx.createGain()
  source.buffer = buffer
  source.loop = true
  filter.type = type
  filter.frequency.value = frequency
  amp.gain.setValueAtTime(0, at)
  amp.gain.linearRampToValueAtTime(level, at + attack)
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length)
  source.connect(filter).connect(amp).connect(to)
  source.onended = () => amp.disconnect()
  source.start(at, Math.random() * buffer.duration)
  source.stop(at + length + 0.02)
}

export function cricketCheer(level = 1): void {
  const g = audible()
  if (!g) return
  const at = g.ctx.currentTime, k = Math.min(1, Math.max(0.1, level))
  burst(g, g.outdoor, at, g.white, 'bandpass', 1650, 0.004, 0.08, 0.22 * k)
  tone(g, g.outdoor, at, [420, 180], 0.09, 0.16 * k)
  burst(g, g.outdoor, at + 0.12, g.brown, 'bandpass', 920, 0.22, 1.4, 0.2 * k)
  burst(g, g.outdoor, at + 0.18, g.white, 'bandpass', 1400, 0.25, 1.1, 0.08 * k)
}

/** Synthesises a resonant South Indian brass temple bell (respects muted/hidden). */
export function ringTempleBell(): void {
  const g = audible()
  if (!g) return
  const at = g.ctx.currentTime
  // Soft clapper strike transient.
  burst(g, g.near, at, g.white, 'bandpass', 2400, 0.002, 0.045, 0.16)
  // Authentic inharmonic brass bell partials with long warm decay.
  const partials: readonly [number, number, number][] = [
    [523.25, 3.6, 0.22],
    [1048.5, 2.8, 0.13],
    [1246.0, 2.2, 0.09],
    [1569.5, 1.85, 0.085],
    [2096.0, 1.35, 0.055],
    [2794.0, 0.9, 0.032],
  ]
  for (const [hz, dur, level] of partials) {
    tone(g, g.near, at, [hz, hz * 0.999], dur, level, 'sine')
  }
}

function scheduleBandStep(g: Graph, at: number, step: number, vol: number): void {
  const s = step % 8
  const bar = Math.floor(step / 8) % BAND_BASS.length
  const chord = BAND_CHORDS[bar]
  const bass = BAND_BASS[bar]
  // Kick on 1, 3, and syncopated 4 on alternate bars.
  if (s === 0 || s === 4 || (s === 6 && bar % 2 === 1)) {
    tone(g, g.outdoor, at, [138, 44], 0.13, 0.22 * vol, 'sine')
  }
  // Snappy snare on 2 and 4.
  if (s === 2 || s === 6) {
    burst(g, g.outdoor, at, g.white, 'bandpass', 1850, 0.002, 0.085, 0.11 * vol)
    tone(g, g.outdoor, at, [210, 115], 0.06, 0.065 * vol, 'triangle')
  }
  // Crisp hi-hat on every eighth note.
  burst(g, g.outdoor, at, g.white, 'highpass', 6400, 0.001, s % 2 === 0 ? 0.042 : 0.026, (s % 2 === 0 ? 0.045 : 0.024) * vol)
  // Warm driving bass groove.
  if (s === 0 || s === 2 || s === 4 || s === 5 || s === 7) {
    const hz = s === 7 ? bass * 1.122 : bass
    tone(g, g.outdoor, at, [hz, hz], BAND_STEP * 0.88, 0.1 * vol, 'triangle')
  }
  // Bright upbeat indie synth chord riff.
  if (s === 0 || s === 3 || s === 6) {
    for (const hz of chord) {
      tone(g, g.outdoor, at, [hz, hz * 1.002], BAND_STEP * 0.92, 0.028 * vol, 'triangle')
    }
  }
}

function bird(g: Graph, at: number, level: number): void {
  const pan = g.ctx.createStereoPanner()
  pan.pan.value = between(-0.9, 0.9)
  pan.connect(g.outdoor)
  const loud = level * between(0.35, 1)
  const season = useEnv.getState().season
  const pick = Math.random()
  let end = at
  if (pick < 0.45) {
    for (let i = 0, n = 2 + Math.floor(Math.random() * 5); i < n; i++, end += between(0.11, 0.2)) {
      const p = between(3300, 4300)
      tone(g, pan, end, [p, p * 1.25, p * 0.9], between(0.05, 0.08), 0.07 * loud)
    }
  } else if (pick < 0.72) {
    for (const p of [2100, 2650, 1900, 2350].slice(0, 2 + Math.floor(Math.random() * 3))) {
      tone(g, pan, end, [p, p * 1.12, p * 0.96], 0.14, 0.06 * loud)
      end += between(0.15, 0.21)
    }
  } else if (pick < 0.88 || season === 'winter' || season === 'autumn') {
    for (const length of [0.22, 0.2, 0.42]) {
      tone(g, pan, end, [470, 540, 450], length, 0.06 * loud)
      end += length + 0.1
    }
  } else {
    for (let i = 0; i < 4; i++, end += 0.62) {
      const p = 680 + i * 70
      tone(g, pan, end, [p, p * 1.1, p * 1.65, p * 1.5], 0.45, (0.035 + i * 0.012) * loud)
    }
  }
  const last = g.ctx.createConstantSource()
  last.onended = () => pan.disconnect()
  last.start(at)
  last.stop(end + 1)
}

export function birdActivity(hour: number, day: number): number {
  const { sunrise, sunset } = sunTimes(day)
  if (hour < sunrise - 0.7 || hour > sunset + 0.4) return 0
  const dawn = smoothstep(sunrise - 0.7, sunrise, hour) * (1 - 0.7 * smoothstep(sunrise + 1, sunrise + 3.5, hour))
  const dusk = 0.5 * smoothstep(sunset - 2, sunset - 0.5, hour)
  return Math.min(1, dawn + dusk) * (1 - smoothstep(sunset - 0.1, sunset + 0.4, hour))
}

function update(): void {
  const g = audible()
  if (!g) return
  const now = g.ctx.currentTime
  if (now < nextUpdate) return
  nextUpdate = now + 0.1
  const glide = (param: AudioParam, value: number, seconds = 0.3) => param.setTargetAtTime(value, now, seconds)

  glide(g.muffle.frequency, 18000 * (550 / 18000) ** env.shelter, 0.12)
  glide(g.outdoor.gain, 1 - 0.45 * env.shelter, 0.12)

  const gust = 0.85 + 0.15 * Math.sin(env.elapsed * 0.37) * Math.sin(env.elapsed * 0.11)
  glide(g.rain.gain.gain, env.rain * 0.15 * gust)
  glide(g.patter.gain.gain, env.rain * 0.3)
  const { sunrise, sunset } = sunTimes(env.day)
  const night = 1 - smoothstep(sunrise - 0.8, sunrise, env.hour) * (1 - smoothstep(sunset, sunset + 0.9, env.hour))
  const seasonal = useEnv.getState().season === 'winter' ? 0.45 : 1
  const clockDist = Math.hypot(env.eyeX - CLOCK_TOWER[0], env.eyeZ - CLOCK_TOWER[1])
  const cricketBoost = 1 + 0.35 / (1 + (clockDist / 50) ** 2)
  glide(g.crickets.gain.gain, night * seasonal * cricketBoost * (1 - 0.8 * env.rain) * (1 - 0.4 * env.fog) * 0.05)

  // OMR highway lies along the east edge (`OMR_X = 505`), loudest by the Main Gate.
  const omrAway = Math.min(Math.abs(env.eyeX - OMR_X), Math.hypot(env.eyeX - MAIN_GATE_ANCHOR.centroid[0], env.eyeZ - MAIN_GATE_ANCHOR.centroid[1]))
  glide(g.highway.gain.gain, (0.34 / (1 + omrAway / 190)) * (1 + 0.2 * env.fog))
  if (g.highway.pan) {
    glide(g.highway.pan.pan, Math.cos(env.viewAzimuth) * 0.7 * Math.sign(OMR_X - env.eyeX || 1))
  }

  // Distance-faded Evening Cricket + Canteen & Ashwins hum + Clock Tower night acoustic guitar.
  const mechDist = Math.hypot(env.eyeX - MECH_GROUNDS[0], env.eyeZ - MECH_GROUNDS[1])
  const canteenDist = Math.hypot(env.eyeX - CANTEEN[0], env.eyeZ - CANTEEN[1])
  const ashwinsDist = Math.hypot(env.eyeX - ASHWINS[0], env.eyeZ - ASHWINS[1])

  const goldenWindow = env.hour >= 16.5 && env.hour <= 19.2
  const nightWindow = env.hour >= 19.0 && env.hour <= 23.5
  const quietWeather = 1 - 0.75 * env.rain

  const cricketLevel = goldenWindow ? (1 / (1 + (mechDist / 52) ** 2)) * quietWeather : 0
  const canteenLevel = (env.hour >= 7 && env.hour <= 21.5 ? 1 : 0.15) * (1 / (1 + (canteenDist / 45) ** 2)) * quietWeather
  const ashwinsLevel = (env.hour >= 7 && env.hour <= 22.0 ? 1 : 0.15) * (1 / (1 + (ashwinsDist / 38) ** 2)) * quietWeather
  const clockLevel = nightWindow ? (1 / (1 + (clockDist / 48) ** 2)) * quietWeather : 0
  glide(g.hum.gain.gain, Math.min(0.12, cricketLevel * 0.06 + canteenLevel * 0.08 + ashwinsLevel * 0.055 + clockLevel * 0.05), 0.4)

  // Gentle breeze & water lapping near the SW lakefront (`x < -120, z > 40` / lake centroid).
  const inLakeSector = env.eyeX < -105 && env.eyeZ > 20
  const lakeDist = Math.min(
    Math.hypot(env.eyeX - LAKE_EDGE[0], env.eyeZ - LAKE_EDGE[1]),
    Math.hypot(env.eyeX - SW_LAKE.centroid[0], env.eyeZ - SW_LAKE.centroid[1]),
  )
  const lakeWave = 0.75 + 0.25 * Math.sin(env.elapsed * 0.42)
  const lakeGain = (inLakeSector ? 0.055 : 0.015) * (1 / (1 + (lakeDist / 130) ** 2)) * lakeWave * (1 - 0.5 * env.rain)
  glide(g.lake.gain.gain, lakeGain, 0.5)

  if (now >= nextCheer && cricketLevel > 0.08) {
    nextCheer = now + between(5.5, 11)
    cricketCheer(cricketLevel * 0.65)
  }
  if (now >= nextGuitar && clockLevel > 0.08) {
    const chord = GUITAR_CHORDS[Math.floor(guitarStep / 5) % GUITAR_CHORDS.length]
    const note = chord[guitarStep % chord.length]
    pluck(g, g.outdoor, now + 0.03, note, 0.055 * clockLevel)
    guitarStep++
    nextGuitar = now + (guitarStep % 5 === 0 ? between(1.2, 1.8) : between(0.42, 0.68))
  }

  // Spatial Instincts live rock-indie band at OAT (`[122, 62]`), audible within 95 m.
  const oatDist = Math.hypot(env.eyeX - OAT[0], env.eyeZ - OAT[1])
  if (oatDist < 95) {
    const eveBoost = env.hour >= 16.5 || env.hour < 4.5 ? 1.25 : 0.72
    const bandVol = (1 / (1 + (oatDist / 30) ** 2)) * eveBoost * (1 - 0.55 * env.rain)
    if (nextBand < now - 0.25) nextBand = now + 0.02
    while (nextBand < now + 0.14) {
      scheduleBandStep(g, nextBand, bandStep++, bandVol)
      nextBand += BAND_STEP
    }
  } else {
    nextBand = now + 0.15
  }

  if (now >= nextTruck) {
    nextTruck = now + between(9, 32)
    burst(g, g.highway.gain, now, g.brown, 'lowpass', between(150, 340), 2.4, 6.5, between(0.5, 1.3))
  }
  if (now >= nextThunder) {
    nextThunder = now + between(22, 60)
    if (env.rain > 0.6) burst(g, g.outdoor, now, g.brown, 'lowpass', between(70, 130), between(0.2, 0.9), between(4, 7), between(0.35, 0.8))
  }
  if (now >= nextBird) {
    const activity = birdActivity(env.hour, env.day) * (1 - 0.9 * env.rain) * (1 - 0.5 * env.fog)
    if (activity > 0.04) bird(g, now + 0.02, 0.4 + 0.6 * activity)
    nextBird = now + between(0.5, 2.2) / Math.max(0.12, activity)
  }
}

const STEP: Record<Surface, { crunch: number; tone: number; crisp: number; body: number }> = {
  stone: { crunch: 0.05, tone: 2100, crisp: 0.07, body: 0.16 },
  wood: { crunch: 0.035, tone: 1300, crisp: 0.07, body: 0.24 },
  grass: { crunch: 0.06, tone: 3200, crisp: 0.14, body: 0.06 },
  gravel: { crunch: 0.1, tone: 2700, crisp: 0.15, body: 0.08 },
  carpet: { crunch: 0.02, tone: 700, crisp: 0.08, body: 0.1 },
}

export function footstep(surface: Surface = 'stone', strength = 1): void {
  const g = audible()
  if (!g) return
  const at = g.ctx.currentTime
  const s = STEP[surface]
  const level = 1.8 * Math.min(2, Math.max(0, strength)) * between(0.8, 1.1)
  if (level <= 0) return
  burst(g, g.near, at, g.white, 'bandpass', s.tone * between(0.85, 1.15), 0.006, s.crisp, s.crunch * level)
  tone(g, g.near, at, [between(95, 115), 55], 0.08, s.body * level)
  const splash = wetness.current * (1 - env.shelter)
  if (splash > 0.3) burst(g, g.near, at + 0.015, g.white, 'highpass', between(2600, 3800), 0.02, 0.16, 0.045 * splash * level)
}

export function uiChime(kind: Chime = 'tap'): void {
  const g = audible()
  if (!g) return
  const at = g.ctx.currentTime
  if (kind === 'tap') { tone(g, g.near, at, [880, 860], 0.09, 0.07); return }
  const notes = kind === 'collect' ? [784, 1175] : [587, 740, 880, 1175]
  notes.forEach((pitch, i) => {
    tone(g, g.near, at + i * 0.09, [pitch, pitch], 0.5, 0.08)
    tone(g, g.near, at + i * 0.09, [pitch * 2, pitch * 2], 0.25, 0.02)
  })
}

interface Engine { of: Graph; low: OscillatorNode; high: OscillatorNode; tone: BiquadFilterNode; out: GainNode; skid: GainNode }
let engine: Engine | null = null
export function engineSound(s: { speed: number; boosting: boolean; drifting: boolean; air: number } | null): void {
  const g = audible()
  if (!g || (!s && !engine)) return
  if (engine?.of !== g) {
    const { ctx } = g, out = ctx.createGain(), tone = ctx.createBiquadFilter(), low = ctx.createOscillator(), high = ctx.createOscillator(), skid = ctx.createGain(), band = ctx.createBiquadFilter(), noise = ctx.createBufferSource()
    out.gain.value = skid.gain.value = 0
    low.type = 'sawtooth'
    high.type = 'square'
    tone.type = 'lowpass'
    low.connect(tone)
    high.connect(tone)
    tone.connect(out).connect(g.near)
    noise.buffer = g.white
    noise.loop = true
    band.type = 'bandpass'
    band.frequency.value = 1700
    band.Q.value = 2.5
    noise.connect(band).connect(skid).connect(g.near)
    low.start()
    high.start()
    noise.start()
    engine = { of: g, low, high, tone, out, skid }
  }
  const t = g.ctx.currentTime, { low, high, tone, out, skid } = engine, k = s ? Math.min(1, s.speed / 18) : 0
  const gear = (k * 3) % 1, pitch = 44 + k * 42 + gear * 26 + (s?.air ? 24 : 0) + (s?.boosting ? 16 : 0)
  low.frequency.setTargetAtTime(pitch, t, 0.05)
  high.frequency.setTargetAtTime(pitch * 2.01, t, 0.05)
  tone.frequency.setTargetAtTime(260 + k * 900 + (s?.boosting ? 700 : 0), t, 0.08)
  out.gain.setTargetAtTime(s ? 0.045 + k * 0.05 : 0, t, 0.08)
  skid.gain.setTargetAtTime(s?.drifting && !s.air ? 0.09 : 0, t, 0.05)
}
export function thud(strength: number): void {
  const g = audible()
  if (!g) return
  const at = g.ctx.currentTime, k = Math.min(1, strength)
  burst(g, g.near, at, g.brown, 'lowpass', 240, 0.004, 0.22, 0.9 * k)
  tone(g, g.near, at, [120, 42], 0.2, 0.32 * k)
}
export function honk(): void {
  const g = audible()
  if (!g) return
  const at = g.ctx.currentTime
  for (const [d, n] of [[0, 0.09], [0.13, 0.26]]) for (const p of [440, 554]) tone(g, g.near, at + d, [p, p], n, 0.07, 'square')
}

const GESTURES = ['pointerdown', 'pointerup', 'keydown'] as const
let users = 0
let detach: (() => void) | null = null

function onGesture(): void {
  gestured = true
  if (!graph || graph.ctx.state !== 'running') sync()
}

function attach(): () => void {
  if (users++ === 0) {
    for (const type of GESTURES) window.addEventListener(type, onGesture, { passive: true, capture: true })
    document.addEventListener('visibilitychange', sync)
    const stop = useGame.subscribe((now, before) => { if (now.muted !== before.muted) sync() })
    detach = () => {
      for (const type of GESTURES) window.removeEventListener(type, onGesture, { capture: true })
      document.removeEventListener('visibilitychange', sync)
      stop()
      void graph?.ctx.close().catch(() => {})
      graph = null
      engine = null
      nextUpdate = 0
    }
  }
  return () => {
    if (--users > 0) return
    detach?.()
    detach = null
  }
}

export const audio = { attach, update }
