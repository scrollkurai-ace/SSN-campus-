import { Suspense, lazy } from 'react'
import Game from '../game/Game'
import { setFloorCheck } from '../player'
import type { P3 } from '../types'
import Academic from './Academic'
import { isBuilt, useLoading } from '../state/loading'
import { Interiors } from './Interiors'
import { Later } from './Later'
import { floorReady } from './nearInteriors'
import Residential from './Residential'
import { PLACES } from './rooms'
import Site from './Site'

export { Overlay } from '../game/Overlay'

const gate = PLACES.find((p) => p.id === 'main-gate')!
export const START: { position: P3; heading: number } = { position: gate.spawn, heading: gate.heading }

// Before the first physics step: a visit may resume in a room that has yet to load.
setFloorCheck((x, y, z) => isBuilt() && floorReady(x, y, z))

/** `window.ru` for poking at the scene. Development only. */
const Probe = import.meta.env.DEV ? lazy(() => import('../dev/probe').then((m) => ({ default: m.DevProbe }))) : null

/** The campus: grounds and shells at once, rooms as the player comes near. */
export default function World() {
  const ready = useLoading((s) => s.ready)
  return (
    <>
      <Site />
      <Later><group name="academic"><Academic /></group></Later>
      <Residential />
      {/* Rooms wait for the first view, and must not slow it down. */}
      {ready && <Interiors />}
      <group name="game"><Game /></group>
      {Probe && <Suspense fallback={null}><Probe /></Suspense>}
    </>
  )
}
