import type { PlaceKind } from '../../env'
import type { P3 } from '../../types'
import { FEST_POSTS, POSTS, ROUTES } from '../data/crowd'
import { CHATTER, CROWD_NAMES, HAIRS, NPCS, SKINS, type Clip, type Look, type Npc } from '../data/npcs'
import { buildingAt } from '../data/places'
import { CLIPS } from './clips'
import { sample, tracksOf, type Sample, type Track } from './route'

export interface Actor {
  name: string
  npc: Npc | null
  /** Row in the palette texture. */
  row: number
  clip: Clip
  kind: PlaceKind | null
  /** Shown while the crowd level is above this. */
  threshold: number
  indoor: boolean
  /** Here only while the fest is set up. */
  fest: boolean
  p: P3
  home: P3
  heading: number
  facing: number
  tall: number
  time: number
  shown: boolean
  /** Set while the player is talking to them. */
  held: boolean
  track: Track | null
  s: number
  dir: 1 | -1
  side: number
  speed: number
  at: Sample
  lines: readonly string[]
}

/** Small seeded generator, so everyone looks the same on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const TOPS = ['#c3202f', '#2f5d8a', '#e8b93a', '#f1ece0', '#3c7a5a', '#8c3b5f', '#34363c', '#d97b4a', '#7fa3b8', '#5a4a7a', '#b9bdb0', '#1f6470']
const BOTTOMS = ['#2b3550', '#34363c', '#4a5a6a', '#6b5a48', '#1f2226', '#3f4a3a', '#8a8f94']

export function randomLook(r: () => number, sporty = false): Look {
  const pick = <T,>(list: readonly T[]) => list[Math.floor(r() * list.length)]
  const long = r() < 0.46, kurta = !sporty && r() < 0.24
  return {
    skin: Math.floor(r() * SKINS.length), hair: Math.floor(r() * (HAIRS.length - 1)), top: pick(TOPS), bottom: sporty ? pick(['#1f2226', '#2b3550', '#c3202f']) : pick(BOTTOMS), accent: pick(TOPS),
    long, kurta, dupatta: kurta && long && r() < 0.6, pack: !sporty && r() < 0.42, card: !sporty && r() < 0.36, glasses: r() < 0.22, cap: r() < (sporty ? 0.3 : 0.06), tall: 0.93 + r() * 0.12,
  }
}

const START: Sample = { x: 0, y: 0, z: 0, dx: 0, dz: 1, i: 0 }
export interface Cast { actors: Actor[]; looks: Look[] }

export function buildCast(): Cast {
  const actors: Actor[] = [], looks: Look[] = [], r = seeded(2026), tracks = tracksOf(ROUTES)
  const add = (look: Look, a: Partial<Actor> & Pick<Actor, 'name' | 'clip' | 'p' | 'heading' | 'lines'>) => {
    looks.push(look)
    actors.push({
      npc: null, fest: false, kind: null, threshold: 0, row: looks.length - 1, facing: a.heading, home: [...a.p], tall: look.tall ?? 1, time: r() * 10, shown: false, held: false,
      track: null, s: 0, dir: 1, side: 0, speed: 0, at: { ...START }, indoor: buildingAt(a.p[0], a.p[1], a.p[2]) !== null, ...a,
    })
  }
  for (const n of NPCS) add(n.look, { name: n.name, npc: n, clip: n.clip, p: n.p, heading: n.heading, lines: [] })

  let name = 0
  const nextName = () => CROWD_NAMES[name++ % CROWD_NAMES.length]
  const counts = new Map<PlaceKind, number>(), seen = new Map<PlaceKind, number>()
  for (const p of POSTS) counts.set(p.kind, (counts.get(p.kind) ?? 0) + 1)
  POSTS.forEach((p) => {
    // Spread arrivals over each kind of place, so quiet hours keep a few people everywhere.
    const n = counts.get(p.kind)!, k = seen.get(p.kind) ?? 0
    seen.set(p.kind, k + 1)
    const sitting = p.clip === 'eat' || p.clip === 'sit' || p.clip === 'read' || p.clip === 'type' || p.clip === 'ground'
    const look = randomLook(r, p.talk === 'sport')
    add(sitting ? { ...look, pack: false } : look, {
      name: nextName(), clip: p.clip, kind: p.kind, p: [...p.p], heading: p.heading, lines: CHATTER[p.talk], threshold: 0.08 + 0.84 * (((k * 7) % n) / n),
    })
  })
  for (const route of ROUTES) for (let i = 0; i < route.walkers; i++) {
    const t = tracks.get(route.id)!
    const dir = route.loop || r() < 0.5 ? 1 : -1
    add(randomLook(r, route.run), {
      name: nextName(), clip: route.run ? 'run' : 'walk', kind: route.kind, p: [0, 0, 0], heading: 0, lines: CHATTER[route.run ? 'run' : 'walk'], track: t, dir, indoor: false,
      s: ((i + 0.3 + r() * 0.4) / route.walkers) * t.length, side: (r() - 0.5) * 1.1, speed: route.speed * (0.9 + r() * 0.2), threshold: 0.1 + 0.8 * (i / route.walkers),
    })
    step(actors[actors.length - 1], 0)
  }
  // Last, so everyone else keeps the look they had.
  for (const p of FEST_POSTS) add({ ...randomLook(r), pack: false }, { name: nextName(), clip: p.clip, kind: p.kind, p: [...p.p], heading: p.heading, lines: CHATTER[p.talk], fest: true })
  return { actors, looks }
}

/** Moves a walker along its line. */
export function step(a: Actor, dt: number) {
  const t = a.track
  if (!t) return
  a.s += a.speed * a.dir * dt
  if (t.loop) a.s = ((a.s % t.length) + t.length) % t.length
  else if (a.s > t.length) { a.s = t.length; a.dir = -1 }
  else if (a.s < 0) { a.s = 0; a.dir = 1 }
  const q = sample(t, a.s, a.at)
  // Keep to one side of the path, easing back to the middle at both ends.
  const edge = t.loop ? 1 : Math.min(1, a.s / 4, (t.length - a.s) / 4), off = a.side * edge * a.dir
  a.p[0] = q.x + q.dz * off
  a.p[1] = q.y
  a.p[2] = q.z - q.dx * off
  a.heading = Math.atan2(-q.dx * a.dir, -q.dz * a.dir)
}
/** Metres covered by one full loop of the walking and running clips. */
export const STRIDE = { walk: 1.45, run: 2.2 } as const
export const loopSeconds = (clip: Clip) => CLIPS[clip].seconds
