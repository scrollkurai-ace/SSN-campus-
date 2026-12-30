/** SSN Crest Tile puzzle: square crest tiles whose carved lines must meet across every joint, and stop at the frame. */
export const SIZE = 4
/** Openings as bits, clockwise from the top. */
export const UP = 1, RIGHT = 2, DOWN = 4, LEFT = 8
export interface Stone { base: number; turns: number }
export const facing = ({ base, turns }: Stone) => { const t = ((turns % 4) + 4) % 4; return ((base << t) | (base >> (4 - t))) & 15 }

/** A fresh panel, mirrored both ways like the real screens, then shuffled. */
export function makePanel(random: () => number, size = SIZE): Stone[] {
  const open = Array.from({ length: size * size }, () => 0), half = Math.ceil(size / 2)
  const link = (r: number, c: number, across: boolean) => {
    if (r >= size || c >= size || (across ? c + 1 : r + 1) >= size) return
    open[r * size + c] |= across ? RIGHT : DOWN
    open[across ? r * size + c + 1 : (r + 1) * size + c] |= across ? LEFT : UP
  }
  for (let r = 0; r < half; r++) for (let c = 0; c < half; c++) for (const across of [true, false]) {
    // The outer ring and the middle are always joined, so no stone is ever blank.
    if (!(across ? r === 0 || r === c : c === 0) && random() > 0.62) continue
    const [mr, mc] = across ? [size - 1 - r, size - 2 - c] : [size - 2 - r, size - 1 - c]
    link(r, c, across); link(r, mc, across); link(mr, c, across); link(mr, mc, across)
  }
  let stones: Stone[]
  do stones = open.map((base) => ({ base, turns: Math.floor(random() * 4) }))
  while (joints(stones, size).broken < size)
  return stones
}
/** How many joints are wrong, and which stones sit beside one. */
export function joints(stones: readonly Stone[], size = SIZE) {
  const bad = stones.map(() => false), f = stones.map(facing)
  let broken = 0
  const check = (i: number, a: boolean, j: number, b: boolean) => {
    if (a === b) return
    broken++
    bad[i] = true
    if (j >= 0) bad[j] = true
  }
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    const i = r * size + c
    if (r === 0) check(i, (f[i] & UP) > 0, -1, false)
    if (c === 0) check(i, (f[i] & LEFT) > 0, -1, false)
    if (c === size - 1) check(i, (f[i] & RIGHT) > 0, -1, false)
    else check(i, (f[i] & RIGHT) > 0, i + 1, (f[i + 1] & LEFT) > 0)
    if (r === size - 1) check(i, (f[i] & DOWN) > 0, -1, false)
    else check(i, (f[i] & DOWN) > 0, i + size, (f[i + size] & UP) > 0)
  }
  return { broken, bad }
}
export const describe = (s: Stone) => {
  const f = facing(s), sides = [[UP, 'up'], [RIGHT, 'right'], [DOWN, 'down'], [LEFT, 'left']].filter(([b]) => f & (b as number)).map(([, n]) => n)
  return sides.length ? `opens ${sides.join(', ')}` : 'closed'
}
