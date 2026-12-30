import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { env } from '../../env'
import { playerPose, registerInteractable, setReducedMotion, usePlayerState } from '../../player'
import { followOtherTabs, yielding } from '../../state/device'
import { useGame } from '../../state/store'
import { PLACES, ROOMS } from '../../world/rooms'
import { HOSTELS, leadTo, unsure } from '../data/places'
import { QUESTS, questById } from '../data/quests'
import { roomById } from '../../world/rooms'
import { addMetres, applySeason, award, checkLanding, emit, placeLaundry, sawPlace, settle, targetOf, use } from '../director'
import { gigTarget, useRun } from '../gigs/run'
import { currentStep, stepLength } from '../rules'
import { useSave } from '../save'
import { guide, show, useSession } from '../session'


const BEAT = 0.2

/** Everything that watches the player: guidance, arrivals, walking distance, deadlines and the pace of the clock. */
export function Runtime() {
  const r = useRef({ x: NaN, z: 0, beat: 0, slow: 0, walked: 0, hour: NaN, hours: 0, cool: 0 }).current
  const season = useSave((s) => s.season), calm = useSave((s) => s.calm), hostel = useSave((s) => s.hostel)
  const progress = useGame((s) => s.questStep)
  useEffect(applySeason, [season])
  useEffect(() => { setReducedMotion(calm) }, [calm])

  // One prompt for each thing a running quest wants done.
  const uses = useMemo(() => QUESTS.flatMap((q) => {
    const step = currentStep(q, progress), at = step?.on.startsWith('use:') ? targetOf(step) : null
    return step && at ? [{ id: `game:${step.on}`, position: [at.p[0], at.p[1] + 0.9, at.p[2]] as [number, number, number], radius: at.radius ?? 2, pull: 1.5, label: step.label ?? 'Use', onInteract: () => use(step.on.slice(4)) }] : []
    // The laundry and room spots move with the chosen hostel.
  }), [progress, hostel])
  useEffect(() => {
    const off = uses.map(registerInteractable), { spawn } = roomById(HOSTELS[hostel].room)
    if (!uses.some((u) => u.id === 'game:use:room' || u.id === 'game:use:laundry-bag')) off.push(registerInteractable({
      id: 'game:rest', position: [spawn[0], spawn[1] + 0.9, spawn[2]], radius: 1.7, label: 'Rest in your room', onInteract: () => show('rest'),
    }))
    return () => off.forEach((f) => f())
  }, [uses, hostel])
  useEffect(placeLaundry, [hostel])
  useEffect(() => followOtherTabs({ 'ssn-campus-save': useGame, 'ssn-campus-game': useSave }), [])

  const flush = () => {
    if (r.walked > 0) addMetres(r.walked)
    if (r.hours > 0) { const s = useSave.getState(); s.put({ clock: s.clock + r.hours }) }
    r.walked = r.hours = 0
    settle()
  }
  useEffect(() => {
    addEventListener('pagehide', flush)
    return () => { removeEventListener('pagehide', flush); flush() }
  }, [])

  useFrame((_, delta) => {
    const { x, y, z } = playerPose.position, player = usePlayerState.getState()
    if (!playerPose.ready) return
    if (Number.isFinite(r.x) && playerPose.grounded && player.riding === null) r.walked += stepLength(x - r.x, z - r.z, Math.min(delta, 0.1))
    r.x = x
    r.z = z
    r.beat += delta
    if (r.beat < BEAT) return
    const dt = Math.min(r.beat, 1)
    r.beat = 0
    checkLanding()

    const save = useSave.getState(), game = useGame.getState(), session = useSession.getState()
    const busy = player.inputBlocked || session.panel !== null || session.tour !== null || session.card !== null
    // The clock: only small forward moves count as time passing.
    const moved = env.hour - r.hour
    // It stands still while anything is open. A jump has been counted already, so its glide to the new hour is not.
    if (!busy && moved > 0 && moved < 0.5 && !yielding()) r.hours += moved
    r.hour = env.hour

    const followed = save.following ? questById(save.following) : undefined
    const step = followed ? currentStep(followed, game.questStep) : null
    const pace = busy ? 0 : save.pace
    if (game.timeSpeed !== pace) game.set({ timeSpeed: pace })

    const target = gigTarget() ?? (step ? targetOf(step) : null)
    guide.active = target !== null && session.panel !== 'start' && session.tour === null
    if (target) {
      const lead = leadTo(target, x, y, z)
      guide.x = lead.p[0]; guide.y = lead.p[1]; guide.z = lead.p[2]
      guide.distance = Math.hypot(lead.p[0] - x, lead.p[2] - z)
      guide.final = lead.note === ''
      if (session.leadNote !== lead.note) useSession.setState({ leadNote: lead.note })
    } else if (session.leadNote) useSession.setState({ leadNote: '' })
    if (busy) return

    for (const q of QUESTS) {
      const s = currentStep(q, game.questStep)
      if (!s?.on.startsWith('reach:')) continue
      const t = targetOf(s)!
      if (Math.hypot(t.p[0] - x, t.p[2] - z) < (t.radius ?? 5) && Math.abs(t.p[1] - y) < 1.6 && playerPose.grounded) { emit(s.on); break }
    }
    if (session.cooling !== null && session.cooling > 0) {
      r.cool += dt
      if (r.cool >= 1) { useSession.setState({ cooling: Math.max(0, session.cooling - Math.round(r.cool)) }); r.cool = 0 }
    }

    r.slow += dt
    if (r.slow < 1.6) return
    r.slow = 0
    flush()
    // Nothing pops up over a race.
    if (useRun.getState().phase === 'on') return
    if (y < 2) for (const p of PLACES) if (Math.hypot(p.spawn[0] - x, p.spawn[2] - z) < 11) { sawPlace(p.id, p.name, 10, unsure(p)); break }
    for (const room of ROOMS) if (x > room.x0 && x < room.x1 && z > room.z0 && z < room.z1 && Math.abs(room.spawn[1] - y) < 1.2) { sawPlace(`room:${room.id}`, room.name, 5, unsure(room)); break }
    if (env.hour >= 2 && env.hour < 3 && y < 2) award('night-owl')
  })
  return null
}
