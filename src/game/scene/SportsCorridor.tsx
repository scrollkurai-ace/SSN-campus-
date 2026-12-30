import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import * as THREE from 'three'
import { INDOOR_SPORTS_ANCHOR, SHUTTLE_COMPLEX_ANCHOR } from '../../data/ssnMapLayout'
import { uiChime } from '../../env'
import { Batch, BatchMesh, Colliders, Signboard, kitUniforms, type BoxCollider } from '../../kit'
import { Avatar, AvatarLite, teleport, useInteractable } from '../../player'
import { useGame } from '../../state/store'
import { boostPlayer, setSportHud, toast, useSession } from '../session'
import { setSportHandlers } from '../sportAction'

const SSN_BLUE = '#0b3d91'
const SSN_DEEP = '#072863'
const GOLD = '#d99b26'
const CREAM = '#f0ebe0'
const COURT_GREEN = '#1f7a4c'
const HARDWOOD = '#c9935b'

type ActiveMode = null | 'shuttle' | 'basketball'

/**
 * Exact SSN Sports Corridor directly west across road `826987760` (`x ≈ -86`) from Ladies Hostel:
 * - Building 1 (`SHUTTLE_COMPLEX_ANCHOR`): open-front 2-court Shuttle Complex (Badminton), playable rally vs `"Shuttle"` NPC
 * - Building 2 (`INDOOR_SPORTS_ANCHOR`): ground-floor Indoor Basketball Stadium (`24 × 13.5 m` hardwood court, hoops, bleachers)
 *   + walkable staircase to north-side Top-Floor Glass Campus Gym (`y = 4.6 m`, treadmills, squat rack, dumbbell benches, mirrors)
 */
export function SportsCorridor() {
  const activeRef = useRef<ActiveMode>(null)
  const finishTimer = useRef<number | null>(null)
  const hudAccRef = useRef(0)
  const gameRef = useRef({
    score: 0,
    combo: 0,
    misses: 0,
    shotsLeft: 3,
    phase: 0,
    timingPct: 50,
    dir: 1,
    speed: 1.0,
    lastHitAt: 0,
  })

  // Animated shuttlecock arc & basketball shot arc refs.
  const shuttleRef = useRef<THREE.Group>(null)
  const shuttleArc = useRef({ t: 0, fromX: -104, toX: -112, z: -108 })
  const bballRef = useRef<THREE.Mesh>(null)
  const bballArc = useRef({ active: false, t: 0, made: false })

  const sbb = SHUTTLE_COMPLEX_ANCHOR.bbox // x: -119.1..-96.9, z: -117.2..-89.7
  const scx = (sbb.x0 + sbb.x1) / 2       // -108.0
  const scz = (sbb.z0 + sbb.z1) / 2       // -103.45

  const ibb = INDOOR_SPORTS_ANCHOR.bbox   // x: -160..-125, z: -120..-94
  const icx = (ibb.x0 + ibb.x1) / 2       // -142.5
  const icz = (ibb.z0 + ibb.z1) / 2       // -107.0
  const gymY = INDOOR_SPORTS_ANCHOR.gymY  // 4.6

  const stopSport = () => {
    if (finishTimer.current !== null) {
      window.clearTimeout(finishTimer.current)
      finishTimer.current = null
    }
    activeRef.current = null
    setSportHandlers(null, null)
    setSportHud(null)
  }

  const startShuttle = () => {
    if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
    activeRef.current = 'shuttle'
    gameRef.current = { score: 0, combo: 0, misses: 0, shotsLeft: 3, phase: 0, timingPct: 50, dir: 1, speed: 78, lastHitAt: 0 }
    // Snap player squarely onto east badminton court facing WEST directly over net at "Shuttle"!
    teleport([-102.5, 0.068, -108.5], Math.PI / 2)
    setSportHud({
      id: 'shuttle-rally',
      title: 'Shuttle Complex',
      subtitle: 'Badminton Rally vs "Shuttle"',
      score: 0,
      target: 'Best combo · 3 misses max',
      shotsLeft: 3,
      status: 'Press Space / Tap in the green zone to smash!',
      timingPct: 50,
      actionLabel: 'SMASH!',
      zone: [40, 60],
    })
    setSportHandlers(
      () => {
        if (activeRef.current !== 'shuttle') return
        const g = gameRef.current
        const pct = g.timingPct
        const sweet = pct >= 47 && pct <= 53
        const ok = pct >= 38 && pct <= 62
        if (ok) {
          g.combo += 1
          g.score += sweet ? 2 : 1
          g.speed = Math.min(138, 78 + g.combo * 8)
          shuttleArc.current = { t: 0, fromX: -102.5, toX: -113.5, z: -108.5 }
          uiChime(sweet ? 'collect' : 'tap')
          setSportHud({
            id: 'shuttle-rally',
            title: 'Shuttle Complex',
            subtitle: 'Badminton Rally vs "Shuttle"',
            score: g.score,
            target: `Rally combo ×${g.combo}`,
            shotsLeft: 3 - g.misses,
            status: sweet ? 'SMASH! Crisp drop winner!' : 'Clean return — keep the rally alive!',
            timingPct: pct,
            actionLabel: 'SMASH!',
            zone: [40, 60],
          })
        } else {
          g.misses += 1
          g.combo = 0
          uiChime('tap')
          if (g.misses >= 3) {
            const finalScore = g.score
            const xp = finalScore * 12 + 20
            useGame.getState().addXp(xp)
            toast({ kind: 'xp', title: 'Shuttle Rally Complete!', text: `Scored ${finalScore} points opposite Ladies Hostel.`, xp })
            stopSport()
            return
          }
          setSportHud({
            id: 'shuttle-rally',
            title: 'Shuttle Complex',
            subtitle: 'Badminton Rally vs "Shuttle"',
            score: g.score,
            target: '3 misses max',
            shotsLeft: 3 - g.misses,
            status: 'Missed the sweet spot — reset & watch the shuttle!',
            timingPct: pct,
            actionLabel: 'SMASH!',
            zone: [40, 60],
          })
        }
      },
      stopSport,
      { from: [-98.0, 2.75, -105.6], to: [-112.0, 1.35, -108.5] },
    )
  }

  const startIndoorBasketball = () => {
    if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
    activeRef.current = 'basketball'
    gameRef.current = { score: 0, combo: 0, misses: 0, shotsLeft: 3, phase: 0, timingPct: 50, dir: 1, speed: 86, lastHitAt: 0 }
    // Snap shooter cleanly onto hardwood court facing EAST directly at the glass backboard & hoop!
    teleport([-138.0, 0.07, -102.0], -Math.PI / 2)
    setSportHud({
      id: 'indoor-basketball',
      title: 'Indoor Basketball Stadium',
      subtitle: '3-Shot Hardwood Challenge',
      score: 0,
      target: '3 shots · Hit green/gold for swish!',
      shotsLeft: 3,
      status: 'Time your release in the center zone!',
      timingPct: 50,
      actionLabel: 'SHOOT!',
      zone: [40, 60],
    })
    setSportHandlers(
      () => {
        if (activeRef.current !== 'basketball' || gameRef.current.shotsLeft <= 0 || (bballArc.current.active && bballArc.current.t < 0.45)) return
        const g = gameRef.current
        const pct = g.timingPct
        const swish = pct >= 47 && pct <= 53
        const made = pct >= 39 && pct <= 61
        g.shotsLeft -= 1
        if (made) g.score += swish ? 3 : 2
        bballArc.current = { active: true, t: 0, made }
        uiChime(swish ? 'collect' : 'tap')
        setSportHud({
          id: 'indoor-basketball',
          title: 'Indoor Basketball Stadium',
          subtitle: '3-Shot Hardwood Challenge',
          score: g.score,
          target: '3 shots · Hit green/gold for swish!',
          shotsLeft: g.shotsLeft,
          status: swish ? 'SWISH! +3 from downtown!' : made ? 'Bucket! +2 off the glass.' : 'Clang off the rim — next shot!',
          timingPct: pct,
          actionLabel: 'SHOOT!',
          zone: [40, 60],
        })
        if (g.shotsLeft <= 0) {
          const finalScore = g.score
          const xp = finalScore * 15 + 25
          useGame.getState().addXp(xp)
          toast({
            kind: 'xp',
            title: 'Indoor Basketball Challenge!',
            text: made ? `Swished your finale! Total ${finalScore} pts.` : `Final buzzer! Total ${finalScore} pts.`,
            xp,
          })
          finishTimer.current = window.setTimeout(() => { if (activeRef.current === 'basketball') stopSport() }, 1400)
        }
      },
      stopSport,
      { from: [-143.6, 2.95, -99.2], to: [-130.5, 2.55, -102.0] },
    )
  }

  useEffect(() => () => {
    if (activeRef.current) stopSport()
  }, [])

  // Playable E interactables (Shuttle, Indoor Basketball, Top-Floor Gym).
  useInteractable({
    id: 'shuttle-play',
    position: [-103.5, 1.1, -108.5],
    radius: 6.2,
    label: 'Play Shuttle Rally',
    onInteract: startShuttle,
  })
  useInteractable({
    id: 'indoor-basketball-play',
    position: [-142.5, 1.1, -102.0],
    radius: 7.2,
    label: 'Shoot Hoops (3-Shot Challenge)',
    onInteract: startIndoorBasketball,
  })
  useInteractable({
    id: 'campus-gym-workout',
    position: [-142.5, gymY + 1.0, -115.0],
    radius: 5.5,
    label: 'Work out at Campus Gym',
    onInteract: () => {
      boostPlayer(60_000)
      uiChime('success')
      useGame.getState().addXp(30)
      toast({
        kind: 'xp',
        title: 'Campus Gym',
        text: 'Set complete! +28% stamina boost unlocked.',
        xp: 30,
      })
    },
  })

  // Build both grounded halls, hardwood court, badminton courts, bleachers, staircase, and gym equipment.
  const data = useMemo(() => {
    const b = new Batch()
    const colliders: BoxCollider[] = []

    // =========================================================================
    // BUILDING 1: SHUTTLE COMPLEX ([-119.1..-96.9, -117.2..-89.7], open east!)
    // =========================================================================
    const sw = sbb.x1 - sbb.x0 // 22.2
    const sd = sbb.z1 - sbb.z0 // 27.5
    // Concrete plinth (-0.20..0.06) + connecting apron to road & behind to Main Sports Complex.
    b.box('concrete', [scx, -0.07, scz], [sw + 0.8, 0.26, sd + 0.8], { color: '#d0cbc0' })
    b.quad('approach', [[-125.5, 0.046, -99.0], [-118.8, 0.046, -99.0], [-118.8, 0.046, -114.5], [-125.5, 0.046, -114.5]], { color: '#d6cfc2' })
    // Walkway east toward road 826987760 / Ladies Hostel.
    b.quad('approach', [[-97.2, 0.048, -98.0], [-88.5, 0.048, -98.0], [-88.5, 0.048, -109.0], [-97.2, 0.048, -109.0]], { color: '#d8d2c6' })

    // Back (west), North, South walls leaving wide east opening facing Ladies Hostel.
    const sh = 7.4
    b.box('stone', [sbb.x0 + 0.18, sh / 2, scz], [0.36, sh, sd], { color: CREAM })
    b.box('stone', [scx, sh / 2, sbb.z0 + 0.18], [sw, sh, 0.36], { color: CREAM })
    b.box('stone', [scx, sh / 2, sbb.z1 - 0.18], [sw, sh, 0.36], { color: CREAM })
    // East wing piers flanking wide open entrance (z = -111..-96 open!).
    b.box('stone', [sbb.x1 - 0.18, sh / 2, sbb.z0 + 3.0], [0.36, sh, 6.0], { color: CREAM })
    b.box('stone', [sbb.x1 - 0.18, sh / 2, sbb.z1 - 3.0], [0.36, sh, 6.0], { color: CREAM })
    b.box('paint', [sbb.x1 - 0.18, 6.5, scz], [0.5, 1.8, sd + 0.4], { color: SSN_BLUE })
    b.box('paint', [sbb.x1 - 0.12, 7.48, scz], [0.64, 0.18, sd + 0.6], { color: GOLD })
    // Roof slab + steel trusses.
    b.box('concrete', [scx, sh + 0.25, scz], [sw + 0.8, 0.42, sd + 0.8], { color: '#c4ccd6' })
    b.box('paint', [scx, sh + 0.56, scz], [sw + 1.0, 0.22, sd + 1.0], { color: SSN_BLUE })
    for (let z = sbb.z0 + 4.5; z <= sbb.z1 - 4.0; z += 6.2) {
      b.box('steel', [scx, sh - 0.3, z], [sw - 0.6, 0.32, 0.22], { color: '#3b424c' })
      // Overhead arena LED bar.
      b.box('lampGlow', [scx, sh - 0.48, z], [8.0, 0.08, 0.26], { color: '#f8fbff' })
    }
    // Colliders for Shuttle Complex walls (leaving east doorway & west connector clear).
    colliders.push(
      { p: [sbb.x0 + 0.18, sh / 2, scz], h: [0.22, sh / 2, sd / 2] },
      { p: [scx, sh / 2, sbb.z0 + 0.18], h: [sw / 2, sh / 2, 0.22] },
      { p: [scx, sh / 2, sbb.z1 - 0.18], h: [sw / 2, sh / 2, 0.22] },
      { p: [sbb.x1 - 0.18, sh / 2, sbb.z0 + 3.0], h: [0.22, sh / 2, 3.0] },
      { p: [sbb.x1 - 0.18, sh / 2, sbb.z1 - 3.0], h: [0.22, sh / 2, 3.0] },
    )
    // Two synthetic green badminton courts oriented E-W (`13.4 × 6.1 m`) with white lines (`y = 0.088`) & nets.
    for (const czCourt of [-108.5, -98.4]) {
      b.quad('approach', [[scx - 6.7, 0.068, czCourt + 3.05], [scx + 6.7, 0.068, czCourt + 3.05], [scx + 6.7, 0.068, czCourt - 3.05], [scx - 6.7, 0.068, czCourt - 3.05]], { color: COURT_GREEN })
      // Crisp white court boundary lines at y = 0.088.
      b.box('line', [scx, 0.088, czCourt - 3.0], [13.4, 0.01, 0.09])
      b.box('line', [scx, 0.088, czCourt + 3.0], [13.4, 0.01, 0.09])
      b.box('line', [scx - 6.66, 0.088, czCourt], [0.09, 0.01, 6.1])
      b.box('line', [scx + 6.66, 0.088, czCourt], [0.09, 0.01, 6.1])
      b.box('line', [scx - 1.98, 0.088, czCourt], [0.07, 0.01, 6.0])
      b.box('line', [scx + 1.98, 0.088, czCourt], [0.07, 0.01, 6.0])
      // Net posts + taut white top tape.
      for (const s of [-1, 1]) {
        b.tube('steel', [scx, 0.06, czCourt + s * 3.15], [scx, 1.56, czCourt + s * 3.15], 0.04, { seg: 8, caps: true, color: '#2b323b' })
      }
      b.box('paint', [scx, 1.52, czCourt], [0.04, 0.08, 6.3], { color: '#f8fafc' })
      b.box('fabric', [scx, 1.15, czCourt], [0.025, 0.68, 6.26], { color: '#dbe3ec' })
    }
    // Side player benches along north & south walls.
    for (const bz of [sbb.z0 + 1.15, sbb.z1 - 1.15]) {
      b.box('timber', [scx, 0.44, bz], [6.8, 0.08, 0.48], { color: '#8a5a34' })
      b.box('steel', [scx - 2.6, 0.22, bz], [0.1, 0.44, 0.42], { color: '#2b313a' })
      b.box('steel', [scx + 2.6, 0.22, bz], [0.1, 0.44, 0.42], { color: '#2b313a' })
    }

    // =========================================================================
    // BUILDING 2: MAIN SPORTS COMPLEX ([-160..-125, -120..-94])
    //   Ground: Indoor Basketball Stadium (hardwood court)
    //   North Top Floor (y = 4.6 m): Glass-Fronted Campus Gym
    // =========================================================================
    const iw = ibb.x1 - ibb.x0 // 35
    const id = ibb.z1 - ibb.z0 // 26
    const ih = 9.4
    b.box('concrete', [icx, -0.07, icz], [iw + 0.8, 0.26, id + 0.8], { color: '#cfc9be' })

    // Outer walls (West, North, South solid; East wide open doorway facing Shuttle Complex).
    b.box('stone', [ibb.x0 + 0.2, ih / 2, icz], [0.4, ih, id], { color: CREAM })
    b.box('stone', [icx, ih / 2, ibb.z0 + 0.2], [iw, ih, 0.4], { color: CREAM })
    b.box('stone', [icx, ih / 2, ibb.z1 - 0.2], [iw, ih, 0.4], { color: CREAM })
    // East piers flanking open entrance (z = -112..-99 open!).
    b.box('stone', [ibb.x1 - 0.2, ih / 2, ibb.z0 + 4.0], [0.4, ih, 8.0], { color: CREAM })
    b.box('stone', [ibb.x1 - 0.2, ih / 2, ibb.z1 - 2.6], [0.4, ih, 5.2], { color: CREAM })
    b.box('paint', [ibb.x1 - 0.2, 8.2, icz], [0.56, 2.4, id + 0.4], { color: SSN_BLUE })
    b.box('paint', [ibb.x1 - 0.14, 9.48, icz], [0.68, 0.2, id + 0.6], { color: GOLD })
    b.box('concrete', [icx, ih + 0.28, icz], [iw + 1.0, 0.46, id + 1.0], { color: '#c0c8d4' })
    b.box('paint', [icx, ih + 0.62, icz], [iw + 1.2, 0.22, id + 1.2], { color: SSN_DEEP })
    // Overhead arena lamps + trusses.
    for (let x = ibb.x0 + 6; x <= ibb.x1 - 5; x += 7.5) {
      b.box('steel', [x, ih - 0.3, icz], [0.24, 0.32, id - 0.8], { color: '#3b424c' })
      b.box('lampGlow', [x, ih - 0.48, -101.5], [0.3, 0.08, 7.5], { color: '#fff8ea' })
    }
    colliders.push(
      { p: [ibb.x0 + 0.2, ih / 2, icz], h: [0.24, ih / 2, id / 2] },
      { p: [icx, ih / 2, ibb.z0 + 0.2], h: [iw / 2, ih / 2, 0.24] },
      { p: [icx, ih / 2, ibb.z1 - 0.2], h: [iw / 2, ih / 2, 0.24] },
      { p: [ibb.x1 - 0.2, ih / 2, ibb.z0 + 4.0], h: [0.24, ih / 2, 4.0] },
      { p: [ibb.x1 - 0.2, ih / 2, ibb.z1 - 2.6], h: [0.24, ih / 2, 2.6] },
    )

    // Polished Hardwood Basketball Court (`24 × 13.5 m`, centered south of gym mezzanine at `z = -102.0`).
    const bcZ = -102.0
    b.quad('timber', [[icx - 12.0, 0.07, bcZ + 6.75], [icx + 12.0, 0.07, bcZ + 6.75], [icx + 12.0, 0.07, bcZ - 6.75], [icx - 12.0, 0.07, bcZ - 6.75]], { color: HARDWOOD })
    // Painted blue keys & center circle + crisp white markings (`y = 0.088`).
    for (const sx of [-1, 1]) {
      b.quad('paint', [[icx + sx * 12.0, 0.078, bcZ + 2.2], [icx + sx * 7.6, 0.078, bcZ + 2.2], [icx + sx * 7.6, 0.078, bcZ - 2.2], [icx + sx * 12.0, 0.078, bcZ - 2.2]], { color: SSN_BLUE })
    }
    b.box('line', [icx, 0.088, bcZ - 6.7], [24.0, 0.01, 0.1])
    b.box('line', [icx, 0.088, bcZ + 6.7], [24.0, 0.01, 0.1])
    b.box('line', [icx - 11.95, 0.088, bcZ], [0.1, 0.01, 13.5])
    b.box('line', [icx + 11.95, 0.088, bcZ], [0.1, 0.01, 13.5])
    b.box('line', [icx, 0.088, bcZ], [0.1, 0.01, 13.5])
    b.geometry('line', new THREE.RingGeometry(1.75, 1.85, 28).rotateX(-Math.PI / 2), [icx, 0.088, bcZ])
    // Twin indoor hoops + glass backboards (east & west ends of court).
    for (const sx of [-1, 1]) {
      const baseX = icx + sx * 12.7
      const boardX = icx + sx * 11.8
      b.tube('steel', [baseX, 0.06, bcZ], [baseX, 3.35, bcZ], 0.1, { seg: 8, caps: true, color: '#2b313a' })
      b.box('steel', [icx + sx * 12.25, 3.25, bcZ], [0.95, 0.14, 0.14], { color: '#2b313a' })
      b.box('glass', [boardX, 3.45, bcZ], [0.05, 1.05, 1.8])
      b.geometry('paint', new THREE.TorusGeometry(0.24, 0.022, 6, 16).rotateX(Math.PI / 2), [boardX - sx * 0.34, 3.05, bcZ], { color: '#ea580c' })
    }
    // Side spectator bleachers tucked cleanly along south wall (`z = -95.2..-94.2`).
    for (let row = 0; row < 2; row++) {
      b.box('paint', [icx, 0.35 + row * 0.42, ibb.z1 - 0.9 - row * 0.52], [18.0, 0.36, 0.48], { color: row === 0 ? SSN_BLUE : '#1b56b3' })
    }

    // North-side Top-Floor Glass Campus Gym Mezzanine (`z = -120..-110, x = -159..-126, y = 4.6 m`).
    b.box('concrete', [icx, gymY - 0.16, -115.0], [33.0, 0.32, 10.0], { color: '#2e3640' })
    // Subtle dark rubber gym mat surface (y = gymY + 0.02).
    b.quad('asphalt', [[-158.6, gymY + 0.02, -110.2], [-126.4, gymY + 0.02, -110.2], [-126.4, gymY + 0.02, -119.4], [-158.6, gymY + 0.02, -119.4]], { color: '#282e36' })
    // Glass mezzanine overlooking the hardwood basketball court (`z = -110.1`, open stair gap on east x = -132..-126).
    b.box('glass', [-145.5, gymY + 0.65, -110.1], [26.8, 1.15, 0.06])
    b.box('steel', [-145.5, gymY + 1.25, -110.1], [27.0, 0.07, 0.1], { color: '#3b424c' })
    // Solid upper gym floor slab collider + mezzanine safety rail collider.
    colliders.push(
      { p: [icx, gymY - 0.16, -115.0], h: [16.5, 0.16, 5.0] },
      { p: [-145.5, gymY + 0.65, -110.1], h: [13.5, 0.65, 0.12] },
    )
    // Support columns underneath mezzanine edge.
    for (const cxCol of [-156, -146, -136, -127]) {
      b.box('steel', [cxCol, gymY / 2, -110.3], [0.28, gymY, 0.28], { color: '#2f3742' })
    }

    // Walkable Staircase hugging east wall (`x = -126.9, width = 2.1`, clear of hoop post at `-129.8`!).
    const stairSteps = 22
    const stairRun = 8.4
    const stairW = 2.1
    const sx = -126.9
    for (let i = 0; i < stairSteps; i++) {
      const t = (i + 0.5) / stairSteps
      const sz = -101.8 - t * stairRun
      const sy = t * gymY
      b.box('concrete', [sx, sy / 2, sz], [stairW, sy, stairRun / stairSteps + 0.04], { color: i % 2 === 0 ? '#aeb4bd' : '#a0a6af' })
    }
    // Grounded handrails with vertical steel posts down into stair treads.
    for (const side of [-1, 1]) {
      const hx = sx + side * (stairW / 2 - 0.06)
      b.tube('steel', [hx, 0.9, -101.8], [hx, gymY + 0.9, -110.2], 0.045, { seg: 6, caps: true, color: GOLD })
      for (const t of [0.04, 0.34, 0.66, 0.96]) {
        const pz = -101.8 - t * stairRun
        const py = t * gymY
        b.tube('steel', [hx, py, pz], [hx, py + 0.9, pz], 0.032, { seg: 6, caps: true, color: '#3b424c' })
      }
    }

    // Low-poly Gym Equipment on upper deck (`y = gymY + 0.02`):
    // 3 Treadmills along west-north wall
    for (let i = 0; i < 3; i++) {
      const tx = -155.5 + i * 3.1
      b.box('steel', [tx, gymY + 0.14, -116.5], [0.95, 0.24, 1.9], { color: '#1e242b' })
      b.box('steel', [tx, gymY + 0.85, -117.3], [0.85, 1.2, 0.12], { color: '#2f3742' })
      b.box('paint', [tx, gymY + 1.38, -117.2], [0.7, 0.34, 0.08], { color: '#0b3d91' })
    }
    // 1 Squat Rack (center-north)
    for (const s of [-0.65, 0.65]) {
      b.box('steel', [-144.5 + s, gymY + 1.1, -116.8], [0.1, 2.2, 0.1], { color: '#1d2228' })
      b.box('steel', [-144.5 + s, gymY + 1.1, -115.6], [0.1, 2.2, 0.1], { color: '#1d2228' })
    }
    b.tube('steel', [-145.6, gymY + 1.48, -116.2], [-143.4, gymY + 1.48, -116.2], 0.035, { seg: 8, caps: true, color: '#cbd5e1' })
    for (const s of [-1, 1]) {
      b.tube('asphalt', [-144.5 + s * 0.95, gymY + 1.48, -116.2], [-144.5 + s * 1.08, gymY + 1.48, -116.2], 0.28, { seg: 12, caps: true, color: '#11161c' })
    }
    // 3 Dumbbell Benches along east-north bay
    for (let i = 0; i < 3; i++) {
      const bx = -139.5 + i * 2.8
      b.box('steel', [bx, gymY + 0.26, -115.2], [0.42, 0.44, 1.35], { color: '#2b323b' })
      b.box('paint', [bx, gymY + 0.5, -115.2], [0.4, 0.08, 1.3], { color: '#0b3d91' })
    }
    // Wall mirrors along north gym wall.
    b.box('glass', [-142.5, gymY + 1.45, -119.55], [28.0, 2.1, 0.06])

    return { b, colliders, stairCenter: [sx, gymY / 2, -106.0] as [number, number, number] }
  }, [sbb.x0, sbb.x1, sbb.z0, sbb.z1, scx, scz, ibb.x0, ibb.x1, ibb.z0, ibb.z1, icx, icz, gymY])

  // Drive oscillating timing bar + animated shuttlecock & basketball arcs.
  useFrame(({ clock }, dt) => {
    const step = Math.min(dt, 0.05)
    const mode = activeRef.current

    if (mode === 'shuttle' || mode === 'basketball') {
      const g = gameRef.current
      g.timingPct += g.dir * g.speed * step
      if (g.timingPct >= 100) { g.timingPct = 100; g.dir = -1 }
      if (g.timingPct <= 0) { g.timingPct = 0; g.dir = 1 }
      hudAccRef.current += step
      if (hudAccRef.current >= 0.04) {
        hudAccRef.current = 0
        const hud = useSession.getState().sportHud
        if (hud) setSportHud({ ...hud, timingPct: g.timingPct })
      }
    }

    // Shuttlecock continuous lively rally arc across the court.
    if (shuttleRef.current) {
      const sa = shuttleArc.current
      sa.t += step * 1.15
      if (sa.t > 1) {
        sa.t = 0
        const tmp = sa.fromX; sa.fromX = sa.toX; sa.toX = tmp
      }
      const x = sa.fromX + (sa.toX - sa.fromX) * sa.t
      const y = 1.65 + Math.sin(sa.t * Math.PI) * 2.4
      shuttleRef.current.position.set(x, y, sa.z)
      shuttleRef.current.rotation.z = sa.fromX < sa.toX ? -0.6 : 0.6
    }

    // Indoor basketball arc cleanly through the east hoop (or bounces off the rim on a miss!).
    if (bballRef.current) {
      const ba = bballArc.current
      if (ba.active) {
        ba.t += step * 1.15
        if (ba.t < 0.72) {
          const u = ba.t / 0.72
          bballRef.current.position.set(
            -137.0 + u * 6.0,
            1.65 + Math.sin(u * Math.PI) * 3.15 + u * 1.4,
            -102.0,
          )
        } else {
          const u = (ba.t - 0.72) / 0.45
          if (ba.made) {
            bballRef.current.position.set(-131.0, Math.max(0.25, 3.05 - u * 2.8), -102.0)
          } else {
            bballRef.current.position.set(-131.0 - u * 2.4, Math.max(0.25, 3.05 - u * 2.6 + Math.sin(u * Math.PI) * 0.9), -102.0 + u * 1.3)
          }
        }
        bballRef.current.visible = true
        if (ba.t >= 1.25) { ba.active = false }
      } else {
        bballRef.current.position.set(-137.0, 0.25 + Math.abs(Math.sin(clock.getElapsedTime() * 3.2)) * 0.35, -102.0)
        bballRef.current.visible = true
      }
    }
  })

  // Smooth rotated ramp collider for the walkable staircase to the Campus Gym.
  const stairLen = Math.hypot(8.4, gymY)
  const stairAngle = Math.atan2(gymY, 8.4)
  void kitUniforms

  return (
    <group name="ssn-sports-corridor">
      <BatchMesh batch={data.b} />
      <Colliders list={data.colliders} />

      {/* Smooth walkable staircase ramp collider flush with y = 0.06 -> 4.60 */}
      <RigidBody type="fixed" colliders={false} position={[-126.9, gymY / 2 - 0.04, -106.05]} rotation={[stairAngle, 0, 0]}>
        <CuboidCollider args={[1.05, 0.14, stairLen / 2 + 0.35]} />
      </RigidBody>

      {/* NPC badminton opponent ("Shuttle") across net facing east */}
      <group position={[-113.5, 0.06, -108.5]} rotation={[0, -Math.PI / 2, 0]}>
        <Avatar colors={{ skin: '#9d6b47', hair: '#1d1613', top: '#0b3d91', bottom: '#232933' }} pose="idle" />
      </group>

      {/* Animated Shuttlecock */}
      <group ref={shuttleRef} position={[-108, 2.5, -108.5]}>
        <mesh>
          <coneGeometry args={[0.11, 0.22, 8]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
        <mesh position={[0, -0.11, 0]}>
          <sphereGeometry args={[0.055, 8, 6]} />
          <meshStandardMaterial color="#e5e7eb" roughness={0.7} />
        </mesh>
      </group>

      {/* Animated Indoor Basketball */}
      <mesh ref={bballRef} position={[-137.0, 0.4, -102.0]} castShadow>
        <sphereGeometry args={[0.18, 12, 10]} />
        <meshStandardMaterial color="#d96b27" roughness={0.62} />
      </mesh>

      {/* Ambient Indoor Basketball NPCs on the hardwood court */}
      <group position={[-134.5, 0.07, -105.0]} rotation={[0, -Math.PI * 0.35, 0]}>
        <AvatarLite colors={{ skin: '#a9744f', hair: '#1d1613', top: '#d99b26', bottom: '#1e2a42' }} pose="idle" />
      </group>
      <group position={[-134.2, 0.07, -99.0]} rotation={[0, Math.PI * 0.65, 0]}>
        <AvatarLite colors={{ skin: '#8d5b3a', hair: '#151210', top: '#0b3d91', bottom: '#f4f1ea' }} pose="idle" />
      </group>

      {/* Readable building signboards facing Ladies Hostel & Shuttle Complex */}
      <Signboard
        position={[sbb.x1 + 0.36, 6.45, scz]}
        rotation={[0, Math.PI / 2, 0]}
        width={10.2}
        height={1.65}
        lines={['SHUTTLE COMPLEX', 'Badminton · Opposite Ladies Hostel']}
        color="#ffffff"
        background="#0b3d91"
        border
        subScale={0.4}
        glow={0.28}
      />
      <Signboard
        position={[ibb.x1 + 0.38, 8.2, icz]}
        rotation={[0, Math.PI / 2, 0]}
        width={11.4}
        height={1.85}
        lines={['INDOOR BASKETBALL & GYM', 'Ground: Court · Top Floor: Gym']}
        color="#ffffff"
        background="#072863"
        border
        subScale={0.4}
        glow={0.3}
      />
    </group>
  )
}
