/** Table tennis timing. The ball crosses from Kaju's end (1) to yours (0); hit it while it is over your line. */
export const LINE = 0.12, BAND = 0.085, LIVES = 3, GOAL = 12
export interface Rally { x: number; dir: -1 | 1; speed: number; hits: number; lives: number; lane: number; last: '' | 'good' | 'early' | 'miss'; over: boolean }
export const serve = (): Rally => ({ x: 1, dir: -1, speed: 0.62, hits: 0, lives: LIVES, lane: 0, last: '', over: false })
export const MAX = 30
/** Table lengths a second: quicker with every shot, but always humanly possible. */
export const speedFor = (hits: number) => Math.min(1.25, 0.62 + hits * 0.032)

/** Moves the ball. Returns what happened, for sound. */
export function stepRally(r: Rally, dt: number, lane: () => number): '' | 'back' | 'lost' {
  if (r.over) return ''
  r.x += r.dir * r.speed * dt
  if (r.dir > 0 && r.x >= 1) {
    r.x = 1; r.dir = -1; r.speed = speedFor(r.hits); r.lane = lane(); r.last = ''
    return 'back'
  }
  if (r.dir < 0 && r.x < LINE - BAND - 0.1) return lose(r, 'miss')
  return ''
}
function lose(r: Rally, why: 'early' | 'miss'): 'lost' {
  r.lives--
  r.last = why
  r.over = r.lives <= 0
  r.x = 1; r.dir = -1
  // A short breath before the next serve.
  r.speed = speedFor(r.hits) * 0.8
  return 'lost'
}
export function swing(r: Rally): boolean {
  if (r.over || r.dir > 0) return false
  if (Math.abs(r.x - LINE) <= BAND) {
    r.hits++
    r.dir = 1
    r.speed = speedFor(r.hits) * 1.15
    r.last = 'good'
    if (r.hits >= MAX) r.over = true
    return true
  }
  // Swinging at a ball still far away costs nothing; only a near miss does.
  if (r.x < LINE + 0.3) lose(r, 'early')
  return false
}
