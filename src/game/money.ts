import { MAX_RUPEES } from './rules'
import { useSave } from './save'

/** Pocket money for rides. Play money only: it never leaves the game. */
export function pay(amount: number) {
  const n = Math.max(0, Math.floor(amount)), s = useSave.getState()
  if (n > 0) s.put({ rupees: Math.min(MAX_RUPEES, s.rupees + n) })
}
/** Takes up to `amount` and says how much that was, so nobody goes below zero. */
export function fine(amount: number): number {
  const s = useSave.getState(), n = Math.min(s.rupees, Math.floor(amount))
  s.put({ rupees: s.rupees - n })
  return n
}
