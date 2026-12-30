import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BoxGeometry, Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three'
import { engineSound, honk, thud, uiChime } from '../../env'
import { playerPose, ride, Scooter, setDriveCheck, usePlayerState } from '../../player'
import { buildingAt } from '../data/places'
import { LAP, STANDS } from '../data/rides'
import { shouts, stunt, useStunt } from '../gigs/live'
import { pointsForAir, stepCombo, tipFor, trick } from '../gigs/rules'
import { run, stepRun, useRun } from '../gigs/run'
import { pay } from '../money'
import { toast, useSession } from '../session'

const PUFFS = 36
const NO_SIZE = new Vector3(0, 0, 0), UP = new Vector3(0, 1, 0)
const m = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), tint = new Color()

function make() {
  const ring = new InstancedMesh(new TorusGeometry(1, 0.05, 8, 40), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }), 2)
  // Golden flaky canteen puff hovering along Campus Dash.
  const snack = new InstancedMesh(new BoxGeometry(0.68, 0.28, 0.5), new MeshStandardMaterial({ color: '#e5aa3e', emissive: '#8a520c', emissiveIntensity: 0.55, roughness: 0.5 }), LAP.samosas.length)
  const puff = new InstancedMesh(new IcosahedronGeometry(0.5, 1), new MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false }), PUFFS)
  for (const o of [ring, snack, puff]) {
    o.instanceMatrix.setUsage(DynamicDrawUsage)
    o.frustumCulled = false
    o.visible = false
  }
  for (let i = 0; i < PUFFS; i++) puff.setColorAt(i, tint.set('#ffffff'))
  for (let i = 0; i < 2; i++) ring.setColorAt(i, tint.set('#ffffff'))
  return { ring, snack, puff }
}

/** Scooters, Campus Dash loop, and stunt dust/boost effects. */
export function Gigs() {
  const things = useMemo(make, [])
  useEffect(() => () => { for (const o of Object.values(things)) { o.geometry.dispose(); o.material.dispose(); o.dispose() } }, [things])
  const phase = useRun((r) => r.phase)
  const live = useRef({ knocks: 0, landings: 0, refused: 0, horn: 0, drift: 0, next: 0, spin: 0, sounding: false, age: new Float32Array(PUFFS).fill(9), at: new Float32Array(PUFFS * 3), size: new Float32Array(PUFFS), since: 0, over: 0 }).current

  useEffect(() => {
    setDriveCheck((x, y, z) => buildingAt(x, y, z) === null)
    return () => { setDriveCheck(null); engineSound(null) }
  }, [])

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.05), l = live, { x, y, z } = playerPose.position, { ring, snack, puff } = things
    const session = useSession.getState(), held = usePlayerState.getState().inputBlocked || session.card !== null || session.panel !== null
    if (!playerPose.ready) return
    stepRun(x, y, z, ride.active, held, Math.min(delta, 0.1))

    if (ride.active && !held) engineSound(ride)
    else if (l.sounding) engineSound(null)
    l.sounding = ride.active && !held
    if (ride.horn !== l.horn) honk()
    if (ride.knocks !== l.knocks && ride.lastKnock > 2) thud(ride.lastKnock / 12)
    if (ride.landings !== l.landings) thud(0.35 + ride.lastAir * 0.5)
    if (ride.refused !== l.refused) toast({ kind: 'note', title: 'Park outside', text: 'Scooters stay out of the buildings.' })

    const { combo } = stunt, crash = ride.knocks !== l.knocks ? ride.lastKnock : 0
    if (ride.active) {
      if (ride.landings !== l.landings) {
        const points = pointsForAir(ride.lastAir)
        if (points) { trick(combo, 'air', points); stunt.label = `Air time! ${ride.lastAir.toFixed(1)} s` }
      }
      if (ride.drifting && Math.abs(ride.slip) > 0.2) {
        l.drift += dt
        if (l.drift > 0.35) { trick(combo, 'drift', ride.speed * dt * 9); stunt.label = 'Drift' }
      } else l.drift = 0
      if (stunt.near > 0) { trick(combo, 'near', 60 * stunt.near); stunt.label = 'Close call!'; uiChime('tap') }
    }
    stunt.near = 0
    const settled = stepCombo(combo, dt, crash)
    if (settled !== 0) {
      const rupees = settled > 0 ? tipFor(settled) : 0
      if (rupees) pay(rupees)
      if (settled < 0 || rupees) useStunt.setState((o) => ({ id: o.id + 1, score: settled, rupees }))
    }
    l.knocks = ride.knocks; l.landings = ride.landings; l.refused = ride.refused; l.horn = ride.horn

    const on = useRun.getState()
    l.over = on.phase === 'won' ? l.over + dt : 0
    if (on.phase === 'won' && l.over < 1.3 && ride.active) { const k = Math.exp(-3.2 * dt); ride.vx *= k; ride.vz *= k }
    l.spin += dt
    ring.visible = snack.visible = on.phase === 'on'
    if (on.phase === 'on') {
      for (let i = 0; i < 2; i++) {
        const g = LAP.gates[on.gate + i]
        if (!g) { ring.setMatrixAt(i, m.makeScale(0, 0, 0)); continue }
        const before = on.gate + i ? LAP.gates[on.gate + i - 1].p : [LAP.start.p[0], LAP.start.p[2]], r = Math.min(g.r, 3.6) * (i ? 0.8 : 1 + Math.sin(l.spin * 5) * 0.03)
        m.compose(p.set(g.p[0], 2.1, g.p[1]), q.setFromAxisAngle(UP, Math.atan2(g.p[0] - before[0], g.p[1] - before[1])), s.set(r, Math.min(r, 2.9), 1.6))
        ring.setMatrixAt(i, m)
        ring.setColorAt(i, tint.set(i ? '#0b3d91' : '#d99b26'))
      }
      LAP.samosas.forEach(([sx, sy, sz], i) => {
        m.compose(p.set(sx, sy + Math.sin(l.spin * 3 + i) * 0.08, sz), q.setFromAxisAngle(UP, l.spin * 2.4 + i), run.picked.has(i) ? NO_SIZE : s.set(1, 1, 1))
        snack.setMatrixAt(i, m)
      })
      ring.instanceMatrix.needsUpdate = snack.instanceMatrix.needsUpdate = true
      if (ring.instanceColor) ring.instanceColor.needsUpdate = true
    }

    l.since += dt
    const smoke = ride.active && ride.air === 0 && (ride.drifting && ride.speed > 5), hot = ride.active && ride.boosting
    if ((smoke || hot) && l.since > (smoke ? 0.028 : 0.014)) {
      l.since = 0
      const i = l.next = (l.next + 1) % PUFFS, back = hot && !smoke ? 0.95 : 0.6
      l.age[i] = 0
      l.size[i] = smoke ? 0.55 : 0.17
      l.at[i * 3] = x + Math.sin(ride.heading) * back + (Math.random() - 0.5) * 0.2
      l.at[i * 3 + 1] = y + (hot && !smoke ? 0.28 : 0.12)
      l.at[i * 3 + 2] = z + Math.cos(ride.heading) * back + (Math.random() - 0.5) * 0.2
      puff.setColorAt(i, tint.set(smoke ? '#d8d2c6' : '#1a5cc8'))
      if (puff.instanceColor) puff.instanceColor.needsUpdate = true
    }
    let alive = false
    for (let i = 0; i < PUFFS; i++) {
      const t = (l.age[i] += dt) / 0.6
      if (t < 1) alive = true
      const k = t < 1 ? l.size[i] * (0.4 + t * 1.5) * (1 - t * t) : 0
      puff.setMatrixAt(i, m.compose(p.set(l.at[i * 3], l.at[i * 3 + 1] + Math.max(0, t) * 0.35, l.at[i * 3 + 2]), q.identity(), s.set(k, k, k)))
    }
    puff.visible = alive
    puff.instanceMatrix.needsUpdate = alive

    for (const [i, o] of shouts.entries()) {
      if (o.left <= 0) { o.on = false; continue }
      o.left -= dt
      p.set(o.x, o.y + 2.05, o.z).project(camera)
      o.on = o.left > 0 && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05
      o.sx = (p.x * 0.5 + 0.5) * size.width
      o.sy = (0.5 - p.y * 0.5) * size.height
      for (let k = 0; k < i; k++) if (shouts[k].on && Math.abs(shouts[k].sx - o.sx) < 150 && Math.abs(shouts[k].sy - o.sy) < 32) o.sy = shouts[k].sy - 34
    }
  })
  return (
    <>
      {STANDS.map((o) => <Scooter key={o.id} id={o.id} position={o.p} heading={o.heading} color={o.color} />)}
      <group name={`gigs ${phase}`} dispose={null}>
        <primitive object={things.ring} />
        <primitive object={things.snack} />
        <primitive object={things.puff} />
      </group>
    </>
  )
}
