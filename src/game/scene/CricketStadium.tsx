import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type Mesh,
  type PointLight,
} from 'three'
import { CRICKET_FIELD_ANCHOR } from '../../data/ssnMapLayout'
import { nightFactor } from '../../env'
import { cricketCheer, uiChime } from '../../env/audio'
import { AvatarLite, registerInteractable, teleport } from '../../player'
import type { AvatarPose } from '../../player/pose'
import { useGame } from '../../state/store'
import { loopSeconds } from '../crowd/actors'
import { CLIPS, CLIP_START, bakeClips } from '../crowd/clips'
import { buildFigures, crowdMaterial, palette } from '../crowd/figure'
import type { Look } from '../data/npcs'
import { setSportHud, toast } from '../session'
import { setSportHandlers } from '../sportAction'

const [CX, CZ] = CRICKET_FIELD_ANCHOR.centroid // [-352, -27.6]
const RX = 42.3
const FLOODLIGHTS: readonly [number, number][] = [
  [CX - 34, CZ - 34],
  [CX + 34, CZ - 34],
  [CX - 26, CZ + 38],
  [CX + 34, CZ + 34],
]

const WARDROBE: readonly Look[] = [
  { skin: 1, hair: 0, top: '#0b3d91', bottom: '#f4f1ea' },
  { skin: 2, hair: 1, top: '#f4f1ea', bottom: '#0b3d91', long: true },
  { skin: 0, hair: 2, top: '#d99b26', bottom: '#2b3550' },
  { skin: 3, hair: 0, top: '#1a5cc8', bottom: '#f4f1ea' },
  { skin: 4, hair: 1, top: '#a5523f', bottom: '#34363c' },
  { skin: 5, hair: 2, top: '#2d6e52', bottom: '#2b3550' },
]

// 8 active cricketers (bowler, batsman, keeper + 5 fielders) + 28 stadium spectators
const PLAYER_POS: readonly { x: number; z: number; h: number; clip: 'idle' | 'cheer' }[] = [
  { x: CX - 11.2, z: CZ, h: -Math.PI / 2, clip: 'idle' }, // bowler
  { x: CX + 9.2, z: CZ, h: Math.PI / 2, clip: 'idle' },   // batsman
  { x: CX + 13.4, z: CZ, h: Math.PI / 2, clip: 'idle' },  // wicket-keeper
  { x: CX - 4, z: CZ - 21, h: 0, clip: 'idle' },
  { x: CX + 2, z: CZ + 22, h: Math.PI, clip: 'idle' },
  { x: CX - 26, z: CZ - 14, h: -Math.PI / 3, clip: 'idle' },
  { x: CX + 24, z: CZ - 18, h: Math.PI * 0.7, clip: 'idle' },
  { x: CX + 24, z: CZ + 18, h: Math.PI * 0.3, clip: 'idle' },
]

const m = new Matrix4()
const pos = new Vector3()
const rot = new Quaternion()
const scl = new Vector3(1, 1, 1)
const UP = new Vector3(0, 1, 0)

function makeOutfieldTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  // Alternating mowed grass stripes
  for (let i = 0; i < 16; i++) {
    g.fillStyle = i % 2 === 0 ? '#3e8446' : '#4a9351'
    g.fillRect((i * 512) / 16, 0, 512 / 16 + 1, 512)
  }
  // 30-yard dashed inner circle & outer white boundary rope
  g.strokeStyle = 'rgba(248, 250, 248, 0.85)'
  g.lineWidth = 4
  g.setLineDash([12, 10])
  g.beginPath(); g.ellipse(256, 256, 128, 128, 0, 0, Math.PI * 2); g.stroke()
  g.setLineDash([])
  g.strokeStyle = '#ffffff'
  g.lineWidth = 7
  g.beginPath(); g.ellipse(256, 256, 244, 244, 0, 0, Math.PI * 2); g.stroke()
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function drawScoreboard(canvas: HTMLCanvasElement, runs: number, wickets: number, balls: number, msg: string) {
  const g = canvas.getContext('2d')!
  g.fillStyle = '#071c42'
  g.fillRect(0, 0, 512, 192)
  g.strokeStyle = '#d99b26'
  g.lineWidth = 10
  g.strokeRect(5, 5, 502, 182)
  g.textAlign = 'center'
  g.fillStyle = '#f6d27a'
  g.font = '700 28px "Segoe UI", system-ui, sans-serif'
  g.fillText('SSN vs ALUMNI  ·  SUPER OVER', 256, 46)
  g.fillStyle = '#ffffff'
  g.font = '800 66px "Segoe UI", system-ui, sans-serif'
  g.fillText(`${runs}/${wickets}  (${balls}/6)`, 256, 122)
  g.fillStyle = '#7de6a6'
  g.font = '700 24px "Segoe UI", system-ui, sans-serif'
  g.fillText(msg, 256, 166)
}

interface StandSpec { x: number; z: number; len: number; ry: number; rows: number; covered?: boolean }
const STANDS: readonly StandSpec[] = [
  // North arc pavilion stand (clear of all buildings!)
  { x: CX, z: CZ - 46.5, len: 36, ry: 0, rows: 4, covered: true },
  // West arc stand (stays well north of osm-bldg-765612826 at z >= 2.7!)
  { x: CX - 46.0, z: CZ - 8.0, len: 34, ry: Math.PI / 2, rows: 3 },
  // East arc stand
  { x: CX + 46.0, z: CZ, len: 34, ry: -Math.PI / 2, rows: 3 },
]

/**
 * Top-class SSN Cricket Stadium on exact `CRICKET_FIELD_ANCHOR` (`[-352, -27.6]`):
 * mowed oval outfield, 22-yard clay pitch, creases/stumps/sightscreens, tiered Pavilion & stands
 * w/ InstancedMesh seats + spectators, illuminated live scoreboard, 4 floodlight towers,
 * and playable 6-ball "Alumni Super Over" challenge via `sportHud`.
 */
export function CricketStadium() {
  const quality = useGame((s) => s.quality)
  const ballRef = useRef<Mesh | null>(null)
  const bowlerGroupRef = useRef<any>(null)
  const batsmanGroupRef = useRef<any>(null)
  const bowlerPoseRef = useRef<AvatarPose>('run')
  const finishTimer = useRef<number | null>(null)
  const glowMats = useRef<(MeshBasicMaterial | null)[]>([])
  const floodLight = useRef<PointLight | null>(null)
  const match = useRef({
    active: false,
    runs: 0,
    wickets: 0,
    balls: 0,
    phase: 0,
    dir: 1,
    ballArc: 0,
    ballVel: new Vector3(),
    ballStart: new Vector3(),
    hudAcc: 0,
    status: 'Time the swing inside green/gold!',
  })

  const res = useMemo(() => {
    const outfieldTex = makeOutfieldTexture()
    const scoreCanvas = document.createElement('canvas')
    scoreCanvas.width = 512
    scoreCanvas.height = 192
    drawScoreboard(scoreCanvas, 0, 0, 0, 'KALAVAKKAM OVAL · PRESS E TO PLAY')
    const scoreTex = new CanvasTexture(scoreCanvas)
    scoreTex.colorSpace = SRGBColorSpace

    // Instanced seats & spectators across all 3 tiered stands
    const seatGeo = new BoxGeometry(0.54, 0.24, 0.44)
    const seatBlue = new MeshStandardMaterial({ color: '#0b3d91', roughness: 0.72 })
    const seatWhite = new MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.78 })
    const seatPosBlue: { x: number; y: number; z: number; ry: number }[] = []
    const seatPosWhite: { x: number; y: number; z: number; ry: number }[] = []
    const spectators: { x: number; y: number; z: number; ry: number }[] = []

    STANDS.forEach((st) => {
      const cos = Math.cos(st.ry), sin = Math.sin(st.ry)
      const cols = Math.floor(st.len / 0.85)
      for (let r = 0; r < st.rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lx = -st.len / 2 + 0.8 + c * 0.85
          const lz = -1.6 + r * 1.15 * -1 // step back outward away from pitch
          const sy = 0.72 + r * 0.78
          const wx = st.x + lx * cos + lz * sin
          const wz = st.z - lx * sin + lz * cos
          if ((r + c) % 4 === 0) seatPosWhite.push({ x: wx, y: sy, z: wz, ry: st.ry })
          else seatPosBlue.push({ x: wx, y: sy, z: wz, ry: st.ry })
          if ((c * 3 + r * 5) % 9 === 0 && spectators.length < 28) {
            spectators.push({ x: wx, y: sy - 0.36, z: wz, ry: st.ry })
          }
        }
      }
    })

    const blueSeats = new InstancedMesh(seatGeo, seatBlue, Math.max(1, seatPosBlue.length))
    seatPosBlue.forEach((s, i) => {
      pos.set(s.x, s.y, s.z); rot.setFromAxisAngle(UP, s.ry)
      blueSeats.setMatrixAt(i, m.compose(pos, rot, scl))
    })
    blueSeats.instanceMatrix.needsUpdate = true

    const whiteSeats = new InstancedMesh(seatGeo, seatWhite, Math.max(1, seatPosWhite.length))
    seatPosWhite.forEach((s, i) => {
      pos.set(s.x, s.y, s.z); rot.setFromAxisAngle(UP, s.ry)
      whiteSeats.setMatrixAt(i, m.compose(pos, rot, scl))
    })
    whiteSeats.instanceMatrix.needsUpdate = true

    const totalActors = PLAYER_POS.length + spectators.length
    const figures = buildFigures()
    const poses = bakeClips()
    const looks = Array.from({ length: totalActors }, (_, i) => WARDROBE[i % WARDROBE.length])
    const colors = palette(looks, figures.fixed)
    const actorMat = crowdMaterial(poses, colors)
    const anim = new InstancedBufferAttribute(new Float32Array(totalActors * 4), 4).setUsage(DynamicDrawUsage)
    figures.near.setAttribute('aAnim', anim)
    const actors = new InstancedMesh(figures.near, actorMat, totalActors)
    actors.instanceMatrix.setUsage(DynamicDrawUsage)
    actors.castShadow = true
    actors.receiveShadow = true
    actors.frustumCulled = false

    PLAYER_POS.forEach((pl, i) => {
      pos.set(pl.x, 0.06, pl.z); rot.setFromAxisAngle(UP, pl.h)
      actors.setMatrixAt(i, m.compose(pos, rot, scl))
    })
    spectators.forEach((sp, i) => {
      pos.set(sp.x, sp.y, sp.z); rot.setFromAxisAngle(UP, sp.ry)
      actors.setMatrixAt(PLAYER_POS.length + i, m.compose(pos, rot, scl))
    })
    actors.instanceMatrix.needsUpdate = true

    const dispose = () => {
      for (const d of [outfieldTex, scoreTex, seatGeo, seatBlue, seatWhite, blueSeats, whiteSeats, figures.near, figures.far, poses, colors, actorMat, actors]) d.dispose()
    }
    return { outfieldTex, scoreCanvas, scoreTex, blueSeats, whiteSeats, actors, anim, spectators, totalActors, dispose }
  }, [])

  const updateBoard = (msg: string) => {
    const st = match.current
    drawScoreboard(res.scoreCanvas, st.runs, st.wickets, st.balls, msg)
    res.scoreTex.needsUpdate = true
  }

  const endMatch = (msg: string) => {
    if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
    const st = match.current
    st.active = false
    setSportHandlers(null, null)
    setSportHud(null)
    toast({ kind: 'note', title: `Alumni Super Over: ${st.runs}/${st.wickets}`, text: msg, xp: Math.max(10, st.runs * 3) })
  }

  const swing = () => {
    const st = match.current
    if (!st.active || st.balls >= 6 || st.wickets >= 2 || st.ballArc > 0.65) return
    const p = st.phase
    const dist = Math.abs(p - 50)
    let added = 0
    let label = 'Dot ball!'
    let isOut = false
    if (dist <= 3.5) { added = 6; label = 'SIX! Massive into the stands!'; cricketCheer(1.2) }
    else if (dist <= 9) { added = 4; label = 'FOUR! Cracked past the rope!'; cricketCheer(0.95) }
    else if (dist <= 16) { added = 2; label = 'Two runs — quick calling!'; uiChime('collect') }
    else if (dist <= 24) { added = 1; label = 'Single taken.'; uiChime('tap') }
    else if (dist > 34) { isOut = true; label = 'Bowled! Timber!'; uiChime('tap') }
    else uiChime('tap')

    st.balls++
    if (isOut) st.wickets++
    else st.runs += added
    st.status = label
    st.ballArc = 1.0
    st.ballStart.set(CX + 9.2, 1.0, CZ)
    st.ballVel.set(added >= 4 ? -30 : added >= 1 ? -14 : 3.5, added === 6 ? 19 : added === 4 ? 7 : 3.5, isOut ? 0 : (Math.random() - 0.5) * 16)
    updateBoard(label.toUpperCase().slice(0, 32))

    setSportHud({
      id: 'cricket-stadium',
      title: 'Alumni Super Over',
      subtitle: `SSN Cricket Field · ${st.runs}/${st.wickets}`,
      score: st.runs,
      target: '18',
      shotsLeft: 6 - st.balls,
      status: label,
      timingPct: p,
      actionLabel: 'Swing Bat!',
    })
    if (st.balls >= 6 || st.wickets >= 2) {
      const fin = st.runs >= 18 ? 'Legend! Alumni pavilion erupts!' : 'Great Super Over knock!'
      finishTimer.current = window.setTimeout(() => endMatch(fin), 1650)
    }
  }

  const startMatch = () => {
    if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
    const st = match.current
    st.active = true
    st.runs = 0
    st.wickets = 0
    st.balls = 0
    st.phase = 10
    st.dir = 1
    st.ballArc = 0
    st.status = 'Time the swing inside green/gold!'
    updateBoard('MATCH LIVE · GOOD LUCK!')
    // Snap batter cleanly onto east crease facing WEST directly toward bowler & stumps!
    teleport([CX + 9.2, 0.068, CZ], Math.PI / 2)
    setSportHandlers(swing, () => endMatch('Left the pitch. Come back anytime!'), {
      from: [CX + 14.5, 3.05, CZ + 2.8],
      to: [CX - 9.2, 1.05, CZ],
    })
    setSportHud({
      id: 'cricket-stadium',
      title: 'Alumni Super Over',
      subtitle: 'SSN Cricket Field · 6-Ball Challenge',
      score: 0,
      target: '18',
      shotsLeft: 6,
      status: st.status,
      timingPct: st.phase,
      actionLabel: 'Swing Bat!',
    })
  }

  useEffect(() => {
    const off = registerInteractable({
      id: 'cricket-stadium-match',
      position: [CX, 1.1, CZ],
      radius: 11.5,
      label: 'Play Alumni Super Over (6 Balls)',
      onInteract: startMatch,
    })
    return () => {
      off()
      if (finishTimer.current !== null) window.clearTimeout(finishTimer.current)
      if (match.current.active) {
        setSportHandlers(null, null)
        setSportHud(null)
      }
    }
  }, [])

  const idleClip = CLIPS.idle, idleBase = CLIP_START.idle, idleDur = loopSeconds('idle')
  const sitClip = CLIPS.sit, sitBase = CLIP_START.sit, sitDur = loopSeconds('sit')
  const cheerClip = CLIPS.cheer, cheerBase = CLIP_START.cheer, cheerDur = loopSeconds('cheer')

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const st = match.current
    const cheer = st.ballArc > 0.2

    // Animate live AvatarLite bowler run-up + hide instanced duplicates 0 & 1
    const runU = ((t * 0.45) % 1)
    if (bowlerGroupRef.current) {
      bowlerGroupRef.current.position.set(CX - 15.0 + Math.min(1, runU * 1.4) * 5.2, 0.068, CZ)
    }
    bowlerPoseRef.current = runU < 0.72 ? 'run' : 'idle'
    if (batsmanGroupRef.current) batsmanGroupRef.current.visible = !st.active
    pos.set(CX, -50, CZ)
    res.actors.setMatrixAt(0, m.compose(pos, rot, scl))
    res.actors.setMatrixAt(1, m.compose(pos, rot, scl))
    res.actors.instanceMatrix.needsUpdate = true

    // Players (2..7 fielders + keeper)
    for (let i = 0; i < PLAYER_POS.length; i++) {
      const c = cheer && i !== 1 ? cheerClip : idleClip
      const b = cheer && i !== 1 ? cheerBase : idleBase
      const d = cheer && i !== 1 ? cheerDur : idleDur
      const u = ((t + i * 0.45) % d) / d * c.frames
      const f0 = Math.floor(u) % c.frames
      res.anim.setXYZW(i, b + f0, b + ((f0 + 1) % c.frames), u - Math.floor(u), i)
    }
    // Spectators
    for (let i = 0; i < res.spectators.length; i++) {
      const c = cheer ? cheerClip : sitClip
      const b = cheer ? cheerBase : sitBase
      const d = cheer ? cheerDur : sitDur
      const u = ((t + i * 0.61) % d) / d * c.frames
      const f0 = Math.floor(u) % c.frames
      res.anim.setXYZW(PLAYER_POS.length + i, b + f0, b + ((f0 + 1) % c.frames), u - Math.floor(u), PLAYER_POS.length + i)
    }
    res.anim.needsUpdate = true

    // Floodlight glow at Golden Hour & Night
    const glow = 0.05 + nightFactor.current * 0.85
    glowMats.current.forEach((mat) => { if (mat) mat.opacity = glow })
    if (floodLight.current) floodLight.current.intensity = nightFactor.current * 45

    if (st.active) {
      st.phase += st.dir * dt * 112
      if (st.phase >= 98) { st.phase = 98; st.dir = -1 }
      if (st.phase <= 2) { st.phase = 2; st.dir = 1 }
      st.hudAcc += dt
      if (st.hudAcc >= 0.04) {
        st.hudAcc = 0
        setSportHud({
          id: 'cricket-stadium',
          title: 'Alumni Super Over',
          subtitle: `SSN Cricket Field · ${st.runs}/${st.wickets}`,
          score: st.runs,
          target: '18',
          shotsLeft: 6 - st.balls,
          status: st.status,
          timingPct: st.phase,
          actionLabel: 'Swing Bat!',
        })
      }
    }

    if (ballRef.current) {
      if (st.ballArc > 0) {
        st.ballArc = Math.max(0, st.ballArc - dt * 0.72)
        const s = 1 - st.ballArc
        ballRef.current.visible = true
        ballRef.current.position.set(
          st.ballStart.x + st.ballVel.x * s,
          Math.max(0.08, st.ballStart.y + st.ballVel.y * s - 9.8 * s * s * 0.5),
          st.ballStart.z + st.ballVel.z * s,
        )
      } else {
        ballRef.current.visible = false
      }
    }
  })

  return (
    <group name="cricket-stadium">
      {/* Mowed oval outfield (y = 0.044, strictly separated from terrain 0.00 & pitch 0.060) */}
      <mesh position={[CX, 0.044, CZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[RX, 48]} />
        <meshStandardMaterial map={res.outfieldTex} roughness={0.90} />
      </mesh>
      {/* 22-yard clay pitch */}
      <mesh position={[CX, 0.060, CZ]} receiveShadow>
        <boxGeometry args={[20.5, 0.014, 3.2]} />
        <meshStandardMaterial color="#d4bc91" roughness={0.92} />
      </mesh>
      {/* Crease lines */}
      {[-9.2, 9.2].map((dx) => (
        <mesh key={dx} position={[CX + dx, 0.072, CZ]}>
          <boxGeometry args={[0.08, 0.008, 2.7]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
      {/* Wooden stumps & bails */}
      {[-10.05, 10.05].map((dx) => (
        <group key={dx} position={[CX + dx, 0.065, CZ]}>
          {[-0.11, 0, 0.11].map((dz) => (
            <mesh key={dz} position={[0, 0.36, dz]} castShadow>
              <cylinderGeometry args={[0.018, 0.018, 0.72, 6]} />
              <meshStandardMaterial color="#e6be6c" roughness={0.72} />
            </mesh>
          ))}
          <mesh position={[0, 0.73, 0]}>
            <boxGeometry args={[0.03, 0.025, 0.25]} />
            <meshStandardMaterial color="#f2cf7c" roughness={0.72} />
          </mesh>
        </group>
      ))}
      {/* White sightscreens east & west */}
      {[-39.0, 39.0].map((dx) => (
        <group key={dx} position={[CX + dx, 0, CZ]}>
          <mesh position={[0, 2.1, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.28, 4.4, 11.2]} />
            <meshStandardMaterial color="#f4f6f8" roughness={0.82} />
          </mesh>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[0.45, 0.8, 11.6]} />
            <meshStandardMaterial color="#0b3d91" roughness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Tiered Pavilion & Spectator Stands grounded to y = -0.20 */}
      {STANDS.map((st, idx) => (
        <group key={idx} position={[st.x, 0, st.z]} rotation={[0, st.ry, 0]}>
          {Array.from({ length: st.rows }).map((_, r) => {
            const h = 0.65 + r * 0.78
            return (
              <mesh key={r} position={[0, h / 2 - 0.1, -1.6 - r * 1.15]} castShadow receiveShadow>
                <boxGeometry args={[st.len, h + 0.2, 1.12]} />
                <meshStandardMaterial color={r % 2 === 0 ? '#dcd7cc' : '#cbc4b8'} roughness={0.84} />
              </mesh>
            )
          })}
          {st.covered && (
            <>
              <mesh position={[0, 4.8, -3.5]} castShadow receiveShadow>
                <boxGeometry args={[st.len + 1.4, 0.28, 6.4]} />
                <meshStandardMaterial color="#0b3d91" roughness={0.74} />
              </mesh>
              <mesh position={[0, 4.58, -0.35]}>
                <boxGeometry args={[st.len + 1.4, 0.22, 0.16]} />
                <meshStandardMaterial color="#d99b26" roughness={0.62} />
              </mesh>
              {[-15, 0, 15].map((px) => (
                <mesh key={px} position={[px, 2.3, -5.8]} castShadow>
                  <cylinderGeometry args={[0.16, 0.18, 5.0, 8]} />
                  <meshStandardMaterial color="#3c4654" metalness={0.65} roughness={0.38} />
                </mesh>
              ))}
            </>
          )}
        </group>
      ))}

      {/* Team dugouts */}
      {[-14, 14].map((dx) => (
        <group key={`dug-${dx}`} position={[CX + dx, 0, CZ - 41.2]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[4.8, 0.9, 1.6]} />
            <meshStandardMaterial color="#0b3d91" roughness={0.78} />
          </mesh>
          <mesh position={[0, 1.9, 0]} castShadow>
            <boxGeometry args={[5.0, 0.16, 2.2]} />
            <meshStandardMaterial color="#f4f1ea" roughness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Illuminated live digital scoreboard ("SSN vs ALUMNI") facing north toward oval */}
      <group position={[CX, 0, CZ + 44.5]} rotation={[0, Math.PI, 0]}>
        <mesh position={[-5.2, 2.6, 0]} castShadow><boxGeometry args={[0.36, 5.6, 0.36]} /><meshStandardMaterial color="#2b333d" metalness={0.68} roughness={0.38} /></mesh>
        <mesh position={[5.2, 2.6, 0]} castShadow><boxGeometry args={[0.36, 5.6, 0.36]} /><meshStandardMaterial color="#2b333d" metalness={0.68} roughness={0.38} /></mesh>
        <mesh position={[0, 5.6, 0]} castShadow>
          <boxGeometry args={[11.6, 4.4, 0.42]} />
          <meshStandardMaterial color="#0b244d" roughness={0.68} />
        </mesh>
        <mesh position={[0, 5.6, 0.24]}>
          <planeGeometry args={[11.0, 4.0]} />
          <meshBasicMaterial map={res.scoreTex} />
        </mesh>
      </group>

      {/* 4 tall lattice floodlight towers */}
      {FLOODLIGHTS.map(([lx, lz], i) => (
        <group key={`fl-${i}`} position={[lx, 0, lz]}>
          <mesh position={[0, 10.5, 0]} castShadow>
            <cylinderGeometry args={[0.26, 0.48, 21.4, 8]} />
            <meshStandardMaterial color="#586370" metalness={0.66} roughness={0.42} />
          </mesh>
          <group position={[0, 21.2, 0]} rotation={[0, Math.atan2(CX - lx, CZ - lz), 0]}>
            <mesh>
              <boxGeometry args={[4.8, 1.8, 0.55]} />
              <meshStandardMaterial color="#2a313a" metalness={0.65} roughness={0.4} />
            </mesh>
            <mesh position={[0, 0, 0.3]}>
              <planeGeometry args={[4.4, 1.4]} />
              <meshBasicMaterial
                ref={(el) => { glowMats.current[i] = el }}
                color="#fff4cc"
                transparent
                opacity={0.18}
                blending={AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>
      ))}
      {quality !== 'low' && (
        <pointLight ref={floodLight} position={[CX, 22, CZ]} color="#fff1d0" intensity={0} distance={110} decay={1.6} />
      )}

      {/* Animated cricket ball */}
      <mesh ref={ballRef} visible={false}>
        <sphereGeometry args={[0.14, 10, 8]} />
        <meshStandardMaterial color="#d42b2b" roughness={0.4} />
      </mesh>

      {/* Live AvatarLite Bowler & Batsman (always visible & StrictMode-safe!) */}
      <group ref={bowlerGroupRef} position={[CX - 11.2, 0.068, CZ]} rotation={[0, -Math.PI / 2, 0]}>
        <AvatarLite colors={{ skin: '#a9744f', hair: '#1d1613', top: '#0b3d91', bottom: '#f4f1ea' }} pose={bowlerPoseRef} speed={3.2} />
      </group>
      <group ref={batsmanGroupRef} position={[CX + 9.2, 0.068, CZ]} rotation={[0, Math.PI / 2, 0]}>
        <AvatarLite colors={{ skin: '#8d5b3a', hair: '#151210', top: '#d99b26', bottom: '#f4f1ea' }} pose="idle" />
      </group>

      <primitive object={res.blueSeats} />
      <primitive object={res.whiteSeats} />
      <primitive object={res.actors} />

      <RigidBody type="fixed" colliders={false}>
        {STANDS.map((st, idx) => (
          <CuboidCollider key={`sc-${idx}`} args={[st.len / 2, 1.8, (st.rows * 1.15) / 2]} position={[st.x - Math.sin(st.ry) * 2.8, 1.6, st.z - Math.cos(st.ry) * 2.8]} rotation={[0, st.ry, 0]} />
        ))}
        <CuboidCollider args={[5.8, 3.0, 0.4]} position={[CX, 2.8, CZ + 44.5]} />
      </RigidBody>
    </group>
  )
}
