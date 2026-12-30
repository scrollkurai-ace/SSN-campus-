import { create } from 'zustand'

/**
 * How far along the campus is. Building it takes a phone a few seconds of solid work, so it is cut into pieces with a
 * breath between them: the page answers taps from the first moment.
 */
export const useLoading = create<{ done: number; total: number; /** On screen and ready to walk in. */ ready: boolean }>()(() => ({ done: 0, total: 0, ready: false }))

interface Piece { build: () => void; gone: boolean }
const queue: Piece[] = []
let building = false, begun = false
let finished: (() => void)[] = []

const breathe = (f: () => void) => setTimeout(f, 0)
function next() {
  let p = queue.shift()
  while (p?.gone) p = queue.shift()
  if (p) return p.build()
  building = false
  finished.forEach((f) => f())
  finished = []
}
/** Queues a piece. Call `built` once it stands. */
export function enqueue(build: () => void): Piece {
  const p = { build, gone: false }
  queue.push(p)
  begun = true
  useLoading.setState((s) => ({ total: s.total + 1 }))
  if (!building) {
    building = true
    breathe(next)
  }
  return p
}
export function built() {
  useLoading.setState((s) => ({ done: s.done + 1 }))
  breathe(next)
}
/** True once the first campus has been put together: there is ground everywhere. */
export const isBuilt = () => begun && !building
export const whenBuilt = () => (isBuilt() ? Promise.resolve() : new Promise<void>((done) => { finished.push(done) }))
