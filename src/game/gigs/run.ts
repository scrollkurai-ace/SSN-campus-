import { create } from 'zustand'
import { engineSound, uiChime } from '../../env'
import { dismountBicycle, mountBicycle, ride } from '../../player'
import { useGame } from '../../state/store'
import { LAP } from '../data/rides'
import { travel } from '../director'
import { pay } from '../money'
import { useSave } from '../save'
import { show, useSession } from '../session'
import { stunt } from './live'
import { freshCombo, hit, medalFor } from './rules'

export interface Result { time: number; medal: number; samosas: number; rupees: number; best: boolean }
/** Slow-changing state for the screen. The clock lives in `run`. */
export const useRun = create<{ phase: 'off' | 'on' | 'won'; gate: number; result: Result | null }>()(() => ({ phase: 'off', gate: 0, result: null }))
export const run = {
  time: 0,
  /** Which samosas are gone. */
  picked: new Set<number>(),
  /** False until the player has arrived at the start; the trip there must not count as cheating. */
  armed: false,
  x: 0, z: 0, away: 0,
}
const JUMPED = 12, LEFT_AFTER = 8, REACH = 1.6

export function startLap() {
  const { start, hour } = LAP
  Object.assign(run, { time: 0, armed: false, away: 0 })
  run.picked.clear()
  useSession.setState({ talk: null, mini: null, tour: null, card: null })
  show(null)
  useGame.getState().setHour(hour)
  travel([...start.p], start.heading)
  mountBicycle(start.scooter)
  useRun.setState({ phase: 'on', gate: 0, result: null })
}
export const again = startLap
export const endRun = () => useRun.setState({ phase: 'off', gate: 0, result: null })

/** Clean, instant Campus Dash exit: stops timer, combo, engine sound, boost/drift, and safely dismounts while preserving 3rd-person orbit. */
export function exitCampusDash() {
  Object.assign(run, { time: 0, armed: false, away: 0, x: 0, z: 0 })
  run.picked.clear()
  stunt.combo = freshCombo()
  stunt.label = ''
  stunt.near = 0
  ride.active = false
  ride.vx = ride.vz = ride.speed = 0
  ride.boosting = ride.drifting = false
  engineSound(null)
  useRun.setState({ phase: 'off', gate: 0, result: null })
  dismountBicycle()
  if (typeof document !== 'undefined' && document.pointerLockElement) {
    try { document.exitPointerLock() } catch { /* ignore */ }
  }
}

function finish() {
  const time = run.time, medal = medalFor(time, LAP.medals), save = useSave.getState(), old = save.gigBest.lap
  const best = old === undefined || time < old, rupees = (medal < 0 ? LAP.consolation : LAP.pay[medal]) + run.picked.size
  if (best) save.put({ gigBest: { ...save.gigBest, lap: Math.round(time * 100) / 100 } })
  pay(rupees)
  uiChime('success')
  useRun.setState({ phase: 'won', result: { time, medal, samosas: run.picked.size, rupees, best } })
}

/** Call every frame. `blocked` is true while a panel holds the game. */
export function stepRun(x: number, y: number, z: number, riding: boolean, blocked: boolean, dt: number) {
  const { phase, gate } = useRun.getState()
  if (phase !== 'on' || blocked) return
  if (!run.armed) {
    if (Math.hypot(x - LAP.start.p[0], z - LAP.start.p[2]) > 6) return
    run.armed = true
    run.x = x
    run.z = z
  }
  const { x: ax, z: az } = run
  if (Math.hypot(x - ax, z - az) > JUMPED) return endRun()
  run.x = x
  run.z = z
  // The clock waits for the first metre.
  if (run.time === 0 && Math.hypot(x - LAP.start.p[0], z - LAP.start.p[2]) < 0.3) return
  run.time += dt
  run.away = riding ? 0 : run.away + dt
  if (run.away > LEFT_AFTER) return endRun()
  LAP.samosas.forEach(([sx, sy, sz], i) => {
    if (run.picked.has(i) || Math.abs(sy - 0.9 - y) > 1.3 || !hit(ax, az, x, z, sx, sz, REACH)) return
    run.picked.add(i)
    uiChime('collect')
  })
  const g = LAP.gates[gate]
  if (!hit(ax, az, x, z, g.p[0], g.p[1], g.r)) return
  if (gate + 1 === LAP.gates.length) return finish()
  uiChime('tap')
  useRun.setState({ gate: gate + 1 })
}
/** Where the marker should point during a lap. */
export function gigTarget() {
  const { phase, gate } = useRun.getState()
  if (phase !== 'on') return null
  const { p, r } = LAP.gates[gate]
  return { name: 'Next ring', p: [p[0], 0, p[1]] as [number, number, number], radius: r }
}
