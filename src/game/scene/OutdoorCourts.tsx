import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Mesh, MeshStandardMaterial, SphereGeometry } from 'three'
import { TRACK_OVAL_ANCHOR } from '../../data/ssnMapLayout'
import { uiChime } from '../../env'
import { cricketCheer } from '../../env/audio'
import { AvatarLite, prefersReducedMotion, registerInteractable, teleport } from '../../player'
import { gainXp } from '../director'
import { setSportHud, toast } from '../session'
import { setSportHandlers } from '../sportAction'

interface ActiveGame {
  id: string
  kind: 'hoops' | 'tennis'
  title: string
  timing: number
  dir: number
  score: number
  left: number
  misses: number
  status: string
  cx: number
  cz: number
  arcT: number
  arcOk: boolean
}

/**
 * Playable triggers on both outdoor OSM Basketball Courts (`765612831`, `765619667`)
 * and both outdoor OSM Tennis Courts (`765612828`, `765612829`).
 */
export function OutdoorCourts() {
  const bballGeo = useMemo(() => new SphereGeometry(0.14, 10, 8), [])
  const bballMat = useMemo(() => new MeshStandardMaterial({ color: '#e8622a', roughness: 0.55 }), [])
  const tballGeo = useMemo(() => new SphereGeometry(0.08, 8, 8), [])
  const tballMat = useMemo(() => new MeshStandardMaterial({ color: '#c8f028', emissive: '#6a8208', emissiveIntensity: 0.4, roughness: 0.5 }), [])
  const bballRef = useRef<Mesh>(null)
  const tballRef = useRef<Mesh>(null)
  useEffect(() => () => { bballGeo.dispose(); bballMat.dispose(); tballGeo.dispose(); tballMat.dispose() }, [bballGeo, bballMat, tballGeo, tballMat])

  const active = useRef<ActiveGame | null>(null)
  const finishTimer = useRef<number | null>(null)
  const hudAccRef = useRef(0)

  const stop = () => {
    if (finishTimer.current !== null) {
      window.clearTimeout(finishTimer.current)
      finishTimer.current = null
    }
    active.current = null
    setSportHandlers(null, null)
    setSportHud(null)
  }

  const pushHud = (g: ActiveGame) => setSportHud({
    id: g.id,
    title: g.title,
    subtitle: g.kind === 'hoops' ? 'Timed 3-shot free throw challenge' : 'Keep the rally alive! (3 misses max)',
    score: g.score,
    target: g.kind === 'hoops' ? '3 shots' : 'Rally combo',
    shotsLeft: g.kind === 'hoops' ? g.left : 3 - g.misses,
    status: g.status,
    timingPct: g.timing,
    actionLabel: g.kind === 'hoops' ? 'Shoot!' : 'Swing!',
    zone: [40, 60],
  })

  const act = () => {
    const g = active.current
    if (!g) return
    const d = Math.abs(g.timing - 50)
    const ok = d <= (g.kind === 'hoops' ? 14 : 18)
    g.arcT = 0
    g.arcOk = ok
    if (g.kind === 'hoops') {
      if (g.left <= 0) return
      g.left--
      if (ok) { g.score++; g.status = d <= 4 ? 'SWISH!! Perfect release!' : 'Nothing but net!'; cricketCheer(0.65); uiChime('success') }
      else { g.status = 'Rimmed out! Aim closer to center.'; uiChime('tap') }
      if (g.left <= 0) {
        gainXp(Math.max(10, g.score * 10), `${g.title}: ${g.score}/3`, 'Outdoor court shootout.')
        toast({ kind: 'note', title: `${g.title}: ${g.score}/3 buckets!`, text: g.score >= 2 ? 'Clutch shooting!' : 'Warm up and go again!' })
        finishTimer.current = window.setTimeout(() => { if (active.current === g) stop() }, 1400)
      }
    } else {
      if (g.misses >= 3) return
      if (ok) { g.score++; g.status = d <= 4 ? 'ACE WINNER! Great timing!' : `Rally x${g.score}!`; uiChime('collect') }
      else { g.misses++; g.status = `Out! ${3 - g.misses} chance${3 - g.misses === 1 ? '' : 's'} left.`; uiChime('tap') }
      if (g.misses >= 3) {
        gainXp(Math.max(10, g.score * 6), `${g.title}: Rally ${g.score}`, 'Match point!')
        toast({ kind: 'note', title: `${g.title} complete!`, text: `Best rally: ${g.score} shots.` })
        finishTimer.current = window.setTimeout(() => { if (active.current === g) stop() }, 1400)
      }
    }
    pushHud(g)
  }

  useEffect(() => {
    const offs: (() => void)[] = []
    TRACK_OVAL_ANCHOR.basketballCourts.forEach((c, i) => {
      const cx = (c.bbox.x0 + c.bbox.x1) / 2, cz = (c.bbox.z0 + c.bbox.z1) / 2
      offs.push(registerInteractable({
        id: `outdoor-bball-${i}`,
        position: [cx, 1.1, cz + 4.5],
        radius: 6.5,
        pull: 0.4,
        label: `Shoot Hoops — Court ${i + 1}`,
        onInteract: () => {
          if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
          const g: ActiveGame = {
            id: `outdoor-bball-${i}`, kind: 'hoops', title: `Basketball Court ${i + 1}`,
            timing: 18, dir: 1, score: 0, left: 3, misses: 0, status: 'Release inside green sweet spot!', cx, cz, arcT: -1, arcOk: false,
          }
          active.current = g
          // Snap shooter facing NORTH directly at the hoop backboard.
          teleport([cx, 0.06, cz + 4.2], 0)
          setSportHandlers(act, stop, { from: [cx + 2.2, 2.8, cz + 9.2], to: [cx, 2.5, cz - 6.0] })
          pushHud(g)
          uiChime('tap')
        },
      }))
    })
    TRACK_OVAL_ANCHOR.tennisCourts.forEach((c, i) => {
      const cx = (c.bbox.x0 + c.bbox.x1) / 2, cz = (c.bbox.z0 + c.bbox.z1) / 2
      offs.push(registerInteractable({
        id: `outdoor-tennis-${i}`,
        position: [cx, 1.1, cz + 5.2],
        radius: 7.0,
        pull: 0.4,
        label: `Play Tennis Rally — Court ${i + 1}`,
        onInteract: () => {
          if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
          const g: ActiveGame = {
            id: `outdoor-tennis-${i}`, kind: 'tennis', title: `Tennis Court ${i + 1}`,
            timing: 15, dir: 1, score: 0, left: 99, misses: 0, status: 'Hit when the bar crosses green!', cx, cz, arcT: -1, arcOk: false,
          }
          active.current = g
          teleport([cx, 0.06, cz + 5.0], 0)
          setSportHandlers(act, stop, { from: [cx + 2.0, 2.8, cz + 9.8], to: [cx, 1.3, cz - 5.0] })
          pushHud(g)
          uiChime('tap')
        },
      }))
    })
    return () => { offs.forEach((o) => o()); stop() }
  }, [])

  useFrame((_, delta) => {
    const g = active.current
    if (bballRef.current) bballRef.current.visible = Boolean(g && g.kind === 'hoops' && g.arcT >= 0)
    if (tballRef.current) tballRef.current.visible = Boolean(g && g.kind === 'tennis' && g.arcT >= 0)
    if (!g) return
    const dt = Math.min(delta, 0.05)
    if ((g.kind === 'hoops' && g.left > 0) || (g.kind === 'tennis' && g.misses < 3)) {
      const spd = g.kind === 'hoops' ? 105 : 118
      g.timing += g.dir * spd * dt
      if (g.timing >= 98) { g.timing = 98; g.dir = -1 }
      if (g.timing <= 2) { g.timing = 2; g.dir = 1 }
      hudAccRef.current += dt
      if (hudAccRef.current >= 0.04) {
        hudAccRef.current = 0
        pushHud(g)
      }
    }
    if (g.arcT >= 0) {
      const calm = prefersReducedMotion()
      g.arcT += calm ? 0.06 : dt
      const u = g.arcT / 0.95
      if (u >= 1) g.arcT = -1
      else if (g.kind === 'hoops' && bballRef.current) {
        const zStart = g.cz + 4.2, zEnd = g.cz - (g.arcOk ? 6.4 : 6.0)
        bballRef.current.position.set(g.cx + (g.arcOk ? 0 : 0.7), 1.6 + Math.sin(u * Math.PI) * 3.4 + u * 1.45, zStart + (zEnd - zStart) * u)
      } else if (g.kind === 'tennis' && tballRef.current) {
        const zStart = g.cz + 5.0, zEnd = g.cz - (g.arcOk ? 6.2 : 8.2)
        tballRef.current.position.set(g.cx + Math.sin(u * Math.PI) * (g.arcOk ? 0.4 : 2.1), 1.0 + Math.sin(u * Math.PI) * 2.1, zStart + (zEnd - zStart) * u)
      }
    }
  })

  return (
    <group name="outdoor-courts-play" dispose={null}>
      <mesh ref={bballRef} geometry={bballGeo} material={bballMat} visible={false} />
      <mesh ref={tballRef} geometry={tballGeo} material={tballMat} visible={false} />
      {/* Ambient AvatarLite players on outdoor Basketball Court 1 & Tennis Court 1 */}
      {TRACK_OVAL_ANCHOR.basketballCourts[0] && (
        <group
          position={[
            (TRACK_OVAL_ANCHOR.basketballCourts[0].bbox.x0 + TRACK_OVAL_ANCHOR.basketballCourts[0].bbox.x1) / 2 - 2.2,
            0.06,
            (TRACK_OVAL_ANCHOR.basketballCourts[0].bbox.z0 + TRACK_OVAL_ANCHOR.basketballCourts[0].bbox.z1) / 2 - 1.5,
          ]}
          rotation={[0, -0.4, 0]}
        >
          <AvatarLite colors={{ skin: '#9d6b47', hair: '#1d1613', top: '#0b3d91', bottom: '#f4f1ea' }} pose="idle" />
        </group>
      )}
      {TRACK_OVAL_ANCHOR.tennisCourts[0] && (
        <group
          position={[
            (TRACK_OVAL_ANCHOR.tennisCourts[0].bbox.x0 + TRACK_OVAL_ANCHOR.tennisCourts[0].bbox.x1) / 2,
            0.06,
            (TRACK_OVAL_ANCHOR.tennisCourts[0].bbox.z0 + TRACK_OVAL_ANCHOR.tennisCourts[0].bbox.z1) / 2 - 5.2,
          ]}
          rotation={[0, Math.PI, 0]}
        >
          <AvatarLite colors={{ skin: '#a9744f', hair: '#181414', top: '#d99b26', bottom: '#1e2a42' }} pose="idle" />
        </group>
      )}
    </group>
  )
}
