import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  BoxGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3,
} from 'three'
import { MECH_CRICKET_SPOT, MECH_FOOTBALL_SPOT } from '../../data/ssnMapLayout'
import { env, uiChime } from '../../env'
import { cricketCheer } from '../../env/audio'
import { prefersReducedMotion, registerInteractable } from '../../player'
import { loopSeconds } from '../crowd/actors'
import { CLIPS, CLIP_START, bakeClips } from '../crowd/clips'
import { buildFigures, crowdMaterial, palette } from '../crowd/figure'
import type { Look } from '../data/npcs'
import { gainXp } from '../director'
import { setSportHud, toast } from '../session'
import { setSportHandlers } from '../sportAction'

const [CX, CZ] = MECH_CRICKET_SPOT.center // [-139, -16.5]
const [FX, FZ] = MECH_FOOTBALL_SPOT.center // [-139, 6.5]
const FB = MECH_FOOTBALL_SPOT.bbox
const PITCH_HALF = MECH_CRICKET_SPOT.pitchHalf

const WARDROBE: readonly Look[] = [
  { skin: 1, hair: 0, top: '#0b3d91', bottom: '#1f2226', cap: true, accent: '#d99b26' },
  { skin: 2, hair: 1, top: '#d99b26', bottom: '#2b3550' },
  { skin: 0, hair: 2, top: '#2b7a5e', bottom: '#1f2226' },
  { skin: 3, hair: 0, top: '#c3202f', bottom: '#34363c' },
  { skin: 4, hair: 1, top: '#f4f1ea', bottom: '#2b3550', cap: true, accent: '#0b3d91' },
  { skin: 5, hair: 2, top: '#1a5cc8', bottom: '#1f2226' },
  { skin: 1, hair: 0, top: '#9c3a5a', bottom: '#34363c', long: true },
  { skin: 2, hair: 1, top: '#4a5a6a', bottom: '#1f2226' },
  { skin: 3, hair: 2, top: '#e8b93a', bottom: '#2b3550', glasses: true },
  { skin: 4, hair: 0, top: '#3c7a5a', bottom: '#34363c' },
  { skin: 0, hair: 1, top: '#7a4a22', bottom: '#1f2226' },
  { skin: 5, hair: 2, top: '#2f5d8a', bottom: '#2b3550', long: true },
  { skin: 1, hair: 0, top: '#b87914', bottom: '#1f2226' },
  { skin: 2, hair: 1, top: '#8c3b5f', bottom: '#34363c' },
  { skin: 3, hair: 0, top: '#0b3d91', bottom: '#f4f1ea' },
  { skin: 4, hair: 2, top: '#e8589a', bottom: '#1f2226' },
  { skin: 0, hair: 1, top: '#15803d', bottom: '#2b3550' },
  { skin: 5, hair: 0, top: '#ca8a04', bottom: '#1f2226' },
]

const BOWLER_START: [number, number] = [-11.0, 0]
const BOWLER_RELEASE: [number, number] = [-6.6, 0]
const BATSMAN: [number, number] = [6.6, 0]
const KEEPER: [number, number] = [9.2, 0.2]
const FIELDERS: readonly [number, number][] = [[-2, -9.5], [4, -10.5], [12, -7.5], [11.5, 7.5], [-1, 9.5]]
const SIDELINE: readonly [number, number][] = [[-8, 12.2], [-4.8, 12.6], [-1.5, 12.3], [2.2, 12.6], [5.8, 12.2]]

const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), UP = new Vector3(0, 1, 0)
const isGolden = (h: number) => h >= 16.5 && h <= 19.2
const CONFETTI_COUNT = 80
const CONFETTI_COLORS = ['#ffe066', '#4cc9f0', '#2b9e6d', '#f72585', '#ffffff', '#0b3d91']

type ActiveMode = 'none' | 'cricket' | 'football'

/**
 * Dual-Sport Mech Grounds:
 * - North (`[-139, -16.5]`): Playable 6-ball tennis-ball cricket (visible ALL day, livelier at Golden Hour!).
 * - South (`[-139, 6.5]`): Playable 5-a-side football with twin netted goalposts & diving goalkeeper.
 */
export function EveningCricket() {
  const res = useMemo(() => {
    // 3 cricket core + 5 fielders + 5 sideline + 4 football NPCs (keeper-W, keeper-E, 2 defenders) = 17 unified figures.
    const cCount = 3 + FIELDERS.length + SIDELINE.length
    const total = cCount + 4
    const figures = buildFigures()
    const poses = bakeClips()
    const colors = palette(WARDROBE.slice(0, total), figures.fixed)
    const mat = crowdMaterial(poses, colors)
    const anim = new InstancedBufferAttribute(new Float32Array(total * 4), 4).setUsage(DynamicDrawUsage)
    figures.near.setAttribute('aAnim', anim)
    const players = new InstancedMesh(figures.near, mat, total)
    players.instanceMatrix.setUsage(DynamicDrawUsage)
    players.frustumCulled = false
    players.name = 'mech-dual-sport-players'

    const batGeo = new BoxGeometry(0.12, 0.85, 0.05).translate(0, 0.32, 0)
    const batMat = new MeshStandardMaterial({ color: '#d8b072', roughness: 0.7 })
    const bat = new Mesh(batGeo, batMat)

    const cBallGeo = new SphereGeometry(0.12, 10, 8)
    const cBallMat = new MeshStandardMaterial({ color: '#c8f028', emissive: '#6a8208', emissiveIntensity: 0.45, roughness: 0.5 })
    const cBall = new Mesh(cBallGeo, cBallMat)

    const fBallGeo = new SphereGeometry(0.22, 12, 10)
    const fBallMat = new MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 })
    const fBall = new Mesh(fBallGeo, fBallMat)

    const stumpGeo = new CylinderGeometry(0.035, 0.035, 0.76, 6).translate(0, 0.38, 0)
    const stumpMat = new MeshStandardMaterial({ color: '#f2e8cf', roughness: 0.65 })
    const stumps = new InstancedMesh(stumpGeo, stumpMat, 6)
    for (const [si, sx] of ([-PITCH_HALF, PITCH_HALF] as const).entries()) {
      for (let k = 0; k < 3; k++) {
        m.makeTranslation(CX + sx, 0, CZ + (k - 1) * 0.14)
        stumps.setMatrixAt(si * 3 + k, m)
      }
    }
    stumps.instanceMatrix.needsUpdate = true

    // Twin 5-a-side goal frames + translucent net panels (`x = -153` & `-125`).
    const postGeo = new CylinderGeometry(0.055, 0.055, 1.0, 8)
    const postMat = new MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35, metalness: 0.4 })
    const netMat = new MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.36, side: DoubleSide })
    const goalBoxGeo = new BoxGeometry(1.1, 2.0, 3.6)

    // Goal celebration confetti burst.
    const cfGeo = new BoxGeometry(0.14, 0.02, 0.2)
    const cfMat = new MeshBasicMaterial({ side: DoubleSide })
    const confetti = new InstancedMesh(cfGeo, cfMat, CONFETTI_COUNT)
    confetti.instanceMatrix.setUsage(DynamicDrawUsage)
    confetti.frustumCulled = false
    const col = new Color()
    const seeds = Array.from({ length: CONFETTI_COUNT }, (_, i) => {
      col.set(CONFETTI_COLORS[i % CONFETTI_COLORS.length])
      confetti.setColorAt(i, col)
      return {
        x: FB.x1 - 2 + (((i * 37) % 100) / 100 - 0.5) * 8,
        z: FZ + (((i * 61) % 100) / 100 - 0.5) * 8,
        y0: 1.0 + (i % 8) * 0.55,
        sp: 0.9 + (i % 5) * 0.25,
        rot: i * 0.65,
      }
    })
    if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true

    return {
      players, anim, bat, cBall, fBall, stumps, cCount, postGeo, postMat, netMat, goalBoxGeo, confetti, seeds,
      dispose: () => {
        for (const d of [figures.near, figures.far, poses, colors, mat, batGeo, batMat, cBallGeo, cBallMat, fBallGeo, fBallMat, stumpGeo, stumpMat, postGeo, postMat, netMat, goalBoxGeo, cfGeo, cfMat, players, stumps, confetti]) d.dispose()
      },
    }
  }, [])
  useEffect(() => res.dispose, [res])

  const state = useRef({
    mode: 'none' as ActiveMode,
    timing: 0, dir: 1,
    score: 0, left: 0, outs: 0, status: '',
    cycle: 0, shotT: -1, shotPower: 0,
    goalT: -1, goalScored: false, confettiT: 0,
    diveDir: 0,
  }).current

  const stopMode = () => {
    state.mode = 'none'
    setSportHandlers(null, null)
    setSportHud(null)
  }

  const pushCricketHud = () => setSportHud({
    id: 'mech-cricket',
    title: 'Mech Grounds Cricket',
    subtitle: '6-ball batting challenge · Hit green/gold sweet spot!',
    score: state.score,
    target: 'SIX / FOUR / 2 / 1',
    shotsLeft: state.left,
    status: state.status,
    timingPct: state.timing,
    actionLabel: 'Swing Bat!',
    zone: [40, 60],
  })

  const pushFootballHud = () => setSportHud({
    id: 'mech-football',
    title: 'Mech 5-a-Side Football',
    subtitle: '5-shot strike challenge vs goalkeeper',
    score: state.score,
    target: '5 shots',
    shotsLeft: state.left,
    status: state.status,
    timingPct: state.timing,
    actionLabel: 'Shoot Goal!',
    zone: [40, 60],
  })

  const actCricket = () => {
    if (state.mode !== 'cricket' || state.left <= 0) return
    const d = Math.abs(state.timing - 50)
    let runs = 0, label = 'DOT BALL'
    if (d <= 3.5) { runs = 6; label = 'SIX! Over the neem canopy!' }
    else if (d <= 10) { runs = 4; label = 'FOUR! Cracked past cover!' }
    else if (d <= 18) { runs = 2; label = '2 runs — quick sprint!' }
    else if (d <= 27) { runs = 1; label = '1 run — nudge to mid-on.' }
    else if (d > 38) { state.outs++; label = 'BOWLED! Timber!' }
    state.score += runs
    state.left--
    state.shotT = 0
    state.shotPower = runs
    state.status = `${label} (${state.score} runs)`
    if (runs >= 4) { cricketCheer(runs === 6 ? 1 : 0.75); uiChime('success') }
    else uiChime('tap')
    if (state.left <= 0) {
      const xp = Math.max(10, state.score * 2)
      gainXp(xp, `Mech Grounds: ${state.score} runs`, `${state.outs} wicket${state.outs === 1 ? '' : 's'} in 6 balls.`)
      toast({ kind: 'note', title: `Innings complete: ${state.score} runs!`, text: runs >= 4 ? 'What a finish at Mech Grounds!' : 'Come back for another over.' })
      setTimeout(() => { if (state.mode === 'cricket') stopMode() }, 1400)
    }
    pushCricketHud()
  }

  const actFootball = () => {
    if (state.mode !== 'football' || state.left <= 0) return
    const d = Math.abs(state.timing - 50)
    const scored = d <= 16
    state.left--
    state.goalT = 0
    state.goalScored = scored
    state.diveDir = state.timing < 50 ? -1 : 1
    if (scored) {
      state.score++
      state.confettiT = 2.6
      state.status = d <= 4 ? 'TOP BINS!! Unstoppable!' : 'GOAL! Past the diving keeper!'
      cricketCheer(0.9)
      uiChime('success')
    } else {
      state.status = d <= 26 ? 'SAVED by the keeper!' : 'Wide of the post!'
      uiChime('tap')
    }
    if (state.left <= 0) {
      const xp = Math.max(10, state.score * 10)
      gainXp(xp, `5-a-Side: ${state.score}/5 goals`, 'Mech Grounds south pitch.')
      toast({ kind: 'note', title: `Full time: ${state.score}/5 goals!`, text: state.score >= 3 ? 'Clinical finishing!' : 'Warm up and shoot again!' })
      setTimeout(() => { if (state.mode === 'football') stopMode() }, 1400)
    }
    pushFootballHud()
  }

  useEffect(() => {
    const offCricket = registerInteractable({
      id: 'mech:sixer',
      position: [CX + BATSMAN[0], 1.1, CZ + BATSMAN[1]],
      radius: 5.5,
      pull: 1.0,
      label: 'Play Cricket at Mech Grounds',
      onInteract: () => {
        state.mode = 'cricket'; state.score = 0; state.left = 6; state.outs = 0; state.timing = 15; state.dir = 1; state.status = 'Watch the bar — swing on green!'
        setSportHandlers(actCricket, stopMode)
        pushCricketHud()
        uiChime('tap')
      },
    })
    const offFootball = registerInteractable({
      id: 'mech:football',
      position: [FX, 1.1, FZ],
      radius: 7.5,
      pull: 0.8,
      label: 'Play 5-a-Side Football',
      onInteract: () => {
        state.mode = 'football'; state.score = 0; state.left = 5; state.timing = 20; state.dir = 1; state.status = 'Time your kick past the keeper!'
        setSportHandlers(actFootball, stopMode)
        pushFootballHud()
        uiChime('tap')
      },
    })
    const offMysore = registerInteractable({
      id: 'cricket:mysore-pak',
      position: [CX + SIDELINE[0][0], 1.1, CZ + SIDELINE[0][1]],
      radius: 3.4,
      pull: 0.8,
      label: 'Talk to Mysore Pak',
      onInteract: () => toast({ kind: 'note', title: 'Mysore Pak', text: 'Bro, last over—need 12 off 6!' }),
    })
    return () => { offCricket(); offFootball(); offMysore(); stopMode() }
  }, [state])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const calm = prefersReducedMotion()
    state.cycle = calm ? 1.8 : (state.cycle + dt) % 4.4
    const t = state.cycle
    const golden = isGolden(env.hour)

    // Advance active timing meter (~30 Hz HUD sync).
    if (state.mode !== 'none' && state.left > 0) {
      const speed = state.mode === 'cricket' ? 112 : 104
      state.timing += state.dir * speed * dt
      if (state.timing >= 98) { state.timing = 98; state.dir = -1 }
      if (state.timing <= 2) { state.timing = 2; state.dir = 1 }
      if (state.mode === 'cricket') pushCricketHud()
      else pushFootballHud()
    }

    const put = (idx: number, x: number, z: number, ry: number, clip: keyof typeof CLIPS, time: number, y = 0) => {
      m.compose(p.set(x, y, z), q.setFromAxisAngle(UP, ry), s.set(1, 1, 1))
      res.players.setMatrixAt(idx, m)
      const { frames } = CLIPS[clip]
      const phase = calm ? 0 : ((time / loopSeconds(clip)) % 1) * frames
      const frame = Math.floor(phase) % frames
      res.anim.setXYZW(idx, CLIP_START[clip] + frame, CLIP_START[clip] + ((frame + 1) % frames), phase - Math.floor(phase), idx)
    }

    // ---- Cricket NPCs (visible all day, extra energy at Golden Hour!) ----
    const runU = Math.min(1, t / 1.15)
    const bx = BOWLER_START[0] + (BOWLER_RELEASE[0] - BOWLER_START[0]) * runU
    put(0, CX + bx, CZ + BOWLER_START[1], -Math.PI / 2, t < 1.15 ? 'run' : 'idle', t * 2.2)
    const swinging = state.shotT >= 0 || (t > 1.75 && t < 2.4)
    put(1, CX + BATSMAN[0], CZ + BATSMAN[1], Math.PI / 2, swinging ? 'shoot' : 'idle', t)
    put(2, CX + KEEPER[0], CZ + KEEPER[1], Math.PI / 2, 'idle', t + 0.5)
    FIELDERS.forEach(([fx, fz], i) => {
      put(3 + i, CX + fx + (calm ? 0 : Math.sin(t * 1.4 + i) * 0.35), CZ + fz, Math.atan2(-fx, -fz), golden ? 'cheer' : 'idle', t + i * 0.7)
    })
    const cheering = state.shotT >= 0 || golden || (t > 2.35 && t < 3.6)
    SIDELINE.forEach(([sx, sz], i) => {
      put(3 + FIELDERS.length + i, CX + sx, CZ + sz, Math.PI, cheering ? 'cheer' : 'talk', t + i * 0.45)
    })

    // ---- 5-a-Side Football NPCs (2 keepers + 2 defenders) ----
    const fbBase = res.cCount
    const diveOff = state.goalT >= 0 ? state.diveDir * Math.sin(Math.min(1, state.goalT * 1.8) * Math.PI) * 1.65 : (calm ? 0 : Math.sin(t * 1.6) * 0.9)
    put(fbBase + 0, FB.x0 + 1.0, FZ + (calm ? 0 : Math.sin(t * 1.4) * 0.8), -Math.PI / 2, 'idle', t)
    put(fbBase + 1, FB.x1 - 1.0, FZ + diveOff, Math.PI / 2, state.goalT >= 0 ? 'leap' : 'idle', t + 0.4)
    put(fbBase + 2, FX - 4.5, FZ - 2.6 + (calm ? 0 : Math.sin(t * 1.9) * 1.2), -Math.PI / 2, 'run', t * 1.5)
    put(fbBase + 3, FX + 4.5, FZ + 2.4 + (calm ? 0 : Math.cos(t * 1.7) * 1.2), Math.PI / 2, 'run', t * 1.5)
    res.players.instanceMatrix.needsUpdate = res.anim.needsUpdate = true

    // Bat tucked in batsman's hands & realistic tennis ball arc (zero floating idle ball).
    const swing = state.shotT >= 0
      ? Math.min(1.7, state.shotT * 6)
      : swinging ? Math.sin(((t - 1.75) / 0.65) * Math.PI) * 1.55 : -0.25
    res.bat.position.set(CX + BATSMAN[0] - 0.20, 0.72, CZ + BATSMAN[1] + 0.14)
    res.bat.rotation.set(0, 0, swing)
    if (state.shotT >= 0) {
      state.shotT += dt
      const u = state.shotT / 2.0
      if (u >= 1) state.shotT = -1
      else {
        const reach = state.shotPower === 6 ? 44 : state.shotPower === 4 ? 28 : state.shotPower > 0 ? 15 : 6
        const lift = state.shotPower === 6 ? 16 : state.shotPower === 4 ? 7.5 : 3.2
        res.cBall.position.set(CX + BATSMAN[0] - u * reach, 1.0 + Math.sin(u * Math.PI) * lift, CZ + BATSMAN[1] - u * reach * 0.35)
      }
    } else if (t < 1.15) res.cBall.position.set(CX + bx + 0.18, 1.02, CZ + 0.16)
    else if (t < 1.95) {
      const u = (t - 1.15) / 0.8
      res.cBall.position.set(CX + BOWLER_RELEASE[0] + (BATSMAN[0] - BOWLER_RELEASE[0]) * u, u < 0.75 ? 1.55 - 1.45 * (u / 0.75) ** 2 : 0.1 + 0.82 * ((u - 0.75) / 0.25), CZ)
    } else if (t < 3.45) {
      const u = (t - 1.95) / 1.5
      res.cBall.position.set(CX + BATSMAN[0] - u * 20, 0.92 + Math.sin(u * Math.PI) * 5.2, CZ - u * 9)
    } else res.cBall.position.set(CX + BOWLER_START[0] + 0.18, 1.02, CZ + 0.16)

    // Football arc.
    if (state.goalT >= 0) {
      state.goalT += dt
      const u = state.goalT / 1.15
      if (u >= 1) state.goalT = -1
      else {
        const tx = state.goalScored ? FB.x1 + 0.3 : FB.x1 - 1.2
        const tz = FZ + (state.goalScored ? state.diveDir * 1.1 : state.diveDir * 2.3)
        res.fBall.position.set(FX + (tx - FX) * u, 0.22 + Math.sin(u * Math.PI) * 2.2, FZ + (tz - FZ) * u)
      }
    } else {
      res.fBall.position.set(FX + (calm ? 0 : Math.sin(t * 1.5) * 4.2), 0.22 + (calm ? 0 : Math.abs(Math.sin(t * 3.1)) * 0.2), FZ + (calm ? 0 : Math.cos(t * 1.2) * 1.8))
    }

    // Goal confetti.
    if (state.confettiT > 0) {
      state.confettiT = Math.max(0, state.confettiT - dt)
      res.confetti.visible = true
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const cf = res.seeds[i]
        const cy = 0.4 + (((cf.y0 - (2.6 - state.confettiT) * cf.sp) % 5.5) + 5.5) % 5.5
        q.setFromAxisAngle(UP, cf.rot + state.confettiT * 3)
        m.compose(p.set(cf.x, cy, cf.z), q, s.set(1, 1, 1))
        res.confetti.setMatrixAt(i, m)
      }
      res.confetti.instanceMatrix.needsUpdate = true
    } else res.confetti.visible = false
  })

  return (
    <group name="mech-dual-sport" dispose={null}>
      <primitive object={res.stumps} />
      <primitive object={res.players} />
      <primitive object={res.bat} />
      <primitive object={res.cBall} />
      <primitive object={res.fBall} />
      <primitive object={res.confetti} visible={false} />

      {/* Twin 5-a-side netted goal frames (west x = -153, east x = -125) */}
      {([FB.x0, FB.x1] as const).map((gx, gi) => (
        <group key={gx} position={[gx, 0, FZ]}>
          <mesh position={[0, 1.0, -1.8]} geometry={res.postGeo} material={res.postMat} scale={[1, 2.0, 1]} />
          <mesh position={[0, 1.0, 1.8]} geometry={res.postGeo} material={res.postMat} scale={[1, 2.0, 1]} />
          <mesh position={[0, 2.0, 0]} rotation={[Math.PI / 2, 0, 0]} geometry={res.postGeo} material={res.postMat} scale={[1, 3.6, 1]} />
          <mesh position={[gi === 0 ? -0.55 : 0.55, 1.0, 0]} geometry={res.goalBoxGeo} material={res.netMat} />
        </group>
      ))}
    </group>
  )
}
