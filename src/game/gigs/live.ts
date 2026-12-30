import { create } from 'zustand'
import { freshCombo, type Combo } from './rules'

/** What the street does around the rider. Mutated in place, read by the screen every frame. */
export interface Shout { text: string; x: number; y: number; z: number; left: number; /** Screen place, in pixels. */ sx: number; sy: number; on: boolean }
export const shouts: Shout[] = Array.from({ length: 3 }, () => ({ text: '', x: 0, y: 0, z: 0, left: 0, sx: 0, sy: 0, on: false }))
const LINES = [
  'Arre bhai!', 'Dekh ke chala!', 'Side, side!', 'Meri chai!', 'Aaram se, yaar!', 'Oye hero!', 'Licence hai?', 'Assignment gir gaya!', 'Bach gaya!', 'Race hai kya?', 'Helmet pehen!', 'Kya kar raha hai?',
]
let line = Math.floor(Math.random() * LINES.length)
export function shout(x: number, y: number, z: number) {
  const s = shouts.find((o) => o.left <= 0)
  if (!s) return
  line = (line + 1 + Math.floor(Math.random() * (LINES.length - 2))) % LINES.length
  Object.assign(s, { text: LINES[line], x, y, z, left: 1.5 })
}

/** The stunt line being built, and how many people were just missed since anyone looked. */
export const stunt = { combo: freshCombo() as Combo, label: '', near: 0 }
/** The last line that was settled. `score` is -1 after a crash. */
export const useStunt = create<{ id: number; score: number; rupees: number }>()(() => ({ id: 0, score: 0, rupees: 0 }))
