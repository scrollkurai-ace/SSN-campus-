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
import { TRACK_OVAL_ANCHOR } from '../../data/ssnMapLayout'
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

const FB = TRACK_OVAL_ANCHOR.footballBbox // x: [-296.4..-257.6], z: [-79.3..-28.1]
const CX = (FB.x0 + FB.x1) / 2 // -277
const CZ = (FB.z0 + FB.z1) / 2 // -53.7
const PW = FB.x1 - FB.x0 // 38.8
const PL = FB.z1 - FB.z0 // 51.2
const PEN_Z = FB.z0 + 11.3 // -68

const FLOODLIGHTS: readonly [number, number][] = [
  [CX - 28, FB.z0 - 18],
  [CX + 28, FB.z0 - 18],
  [CX - 28, FB.z1 + 18],
  [CX + 28, FB.z1 + 18],
]

const WARDROBE: readonly Look[] = [
  { skin: 1, hair: 0, top: '#0b3d91', bottom: '#f4f1ea' },
  { skin: 2, hair: 1, top: '#d99b26', bottom: '#1e2a42' },
  { skin: 0, hair: 2, top: '#187a82', bottom: '#f4f1ea' },
  { skin: 3, hair: 0, top: '#a5523f', bottom: '#34363c' },
  { skin: 4, hair: 1, top: '#f4f1ea', bottom: '#0b3d91' },
]

const m = new Matrix4()
const pos = new Vector3()
const rot = new Quaternion()
const scl = new Vector3(1, 1, 1)
const UP = new Vector3(0, 1, 0)

function makePitchTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 640
  const g = c.getContext('2d')!
  // FIFA-style alternating mowed grass stripes
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 === 0 ? '#2f7c40' : '#3a8c4c'
    g.fillRect(0, (i * 640) / 12, 512, 640 / 12 + 1)
  }
  g.strokeStyle = '#ffffff'
  g.lineWidth = 6
  g.strokeRect(18, 18, 476, 604)
  // Halfway line & center circle
  g.beginPath(); g.moveTo(18, 320); g.lineTo(494, 320); g.stroke()
  g.beginPath(); g.arc(256, 320, 62, 0, Math.PI * 2); g.stroke()
  g.fillStyle = '#ffffff'
  g.beginPath(); g.arc(256, 320, 7, 0, Math.PI * 2); g.fill()
  // Penalty boxes & goal areas
  for (const top of [true, false]) {
    const yEdge = top ? 18 : 622
    const dir = top ? 1 : -1
    g.strokeRect(118, top ? yEdge : yEdge - 110, 276, 110)
    g.strokeRect(184, top ? yEdge : yEdge - 42, 144, 42)
    g.beginPath(); g.arc(256, yEdge + dir * 78, 6, 0, Math.PI * 2); g.fill()
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function makeTrackTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#a64d3b'
  g.fillRect(0, 0, 512, 512)
  g.strokeStyle = 'rgba(248, 245, 240, 0.72)'
  g.lineWidth = 4
  for (let i = 0; i < 6; i++) {
    const pad = 16 + i * 26
    g.strokeRect(pad, pad, 512 - pad * 2, 512 - pad * 2)
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

/**
 * Top-class SSN Football & Athletics Stadium on `TRACK_OVAL_ANCHOR` (`[-277, -53.7]`):
 * 6-lane red-clay running track oval, FIFA-mowed pitch with crisp markings, netted goalposts,
 * covered North Main Grandstand + West sideline stand w/ InstancedMesh seats & spectators,
 * royal-blue/gold perimeter LED boards, 4 floodlight towers, and playable 5-kick Penalty Shootout!
 */
export function FootballStadium() {
  const quality = useGame((s) => s.quality)
  const ballRef = useRef<Mesh | null>(null)
  const northNetRef = useRef<Mesh | null>(null)
  const northNetMatRef = useRef<MeshBasicMaterial | null>(null)
  const keeperGroupRef = useRef<any>(null)
  const keeperPoseRef = useRef<AvatarPose>('idle')
  const outfieldPoseRef = useRef<AvatarPose>('run')
  const outfieldRefs = useRef<(any | null)[]>([])
  const finishTimer = useRef<number | null>(null)
  const floodLight = useRef<PointLight | null>(null)
  const glowMats = useRef<(MeshBasicMaterial | null)[]>([])
  const game = useRef({
    active: false,
    goals: 0,
    kicks: 0,
    phase: 15,
    dir: 1,
    keeperX: CX,
    keeperTarget: CX,
    diveDir: 1,
    scoredLast: false,
    netFlashT: 0,
    ballT: 0,
    ballStart: new Vector3(CX, 0.195, PEN_Z),
    ballEnd: new Vector3(CX, 1.5, FB.z0),
    hudAcc: 0,
    status: 'Aim for green corners — beat the keeper!',
  })

  const res = useMemo(() => {
    const pitchTex = makePitchTexture()
    const trackTex = makeTrackTexture()
    const seatGeo = new BoxGeometry(0.54, 0.24, 0.44)
    const seatBlue = new MeshStandardMaterial({ color: '#0b3d91', roughness: 0.72 })
    const seatGold = new MeshStandardMaterial({ color: '#d99b26', roughness: 0.68 })
    const bluePos: { x: number; y: number; z: number; ry: number }[] = []
    const goldPos: { x: number; y: number; z: number; ry: number }[] = []
    const specPos: { x: number; y: number; z: number; ry: number }[] = []

    const populate = (sx: number, sz: number, len: number, rows: number, ry: number) => {
      const cos = Math.cos(ry), sin = Math.sin(ry)
      const cols = Math.floor(len / 0.88)
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lx = -len / 2 + 0.8 + c * 0.88
          const lz = -1.4 - r * 1.15
          const sy = 0.72 + r * 0.78
          const wx = sx + lx * cos + lz * sin
          const wz = sz - lx * sin + lz * cos
          if (r === 1 && c % 3 === 0) goldPos.push({ x: wx, y: sy, z: wz, ry })
          else bluePos.push({ x: wx, y: sy, z: wz, ry })
          if ((c * 3 + r * 4) % 10 === 0 && specPos.length < 24) {
            specPos.push({ x: wx, y: sy - 0.36, z: wz, ry })
          }
        }
      }
    }
    populate(CX, -102.0, 38, 4, 0)              // Covered North Main Grandstand (faces south toward pitch)
    populate(-305.5, CZ, 26, 3, Math.PI / 2)   // West sideline stand

    const blueSeats = new InstancedMesh(seatGeo, seatBlue, Math.max(1, bluePos.length))
    bluePos.forEach((s, i) => { pos.set(s.x, s.y, s.z); rot.setFromAxisAngle(UP, s.ry); blueSeats.setMatrixAt(i, m.compose(pos, rot, scl)) })
    blueSeats.instanceMatrix.needsUpdate = true

    const goldSeats = new InstancedMesh(seatGeo, seatGold, Math.max(1, goldPos.length))
    goldPos.forEach((s, i) => { pos.set(s.x, s.y, s.z); rot.setFromAxisAngle(UP, s.ry); goldSeats.setMatrixAt(i, m.compose(pos, rot, scl)) })
    goldSeats.instanceMatrix.needsUpdate = true

    // Index 0 = live diving goalkeeper; rest = spectators
    const total = 1 + specPos.length
    const figures = buildFigures()
    const poses = bakeClips()
    const looks: Look[] = [{ skin: 1, hair: 0, top: '#d99b26', bottom: '#121c2e', cap: true }, ...Array.from({ length: specPos.length }, (_, i) => WARDROBE[i % WARDROBE.length])]
    const colors = palette(looks, figures.fixed)
    const actorMat = crowdMaterial(poses, colors)
    const anim = new InstancedBufferAttribute(new Float32Array(total * 4), 4).setUsage(DynamicDrawUsage)
    figures.near.setAttribute('aAnim', anim)
    const actors = new InstancedMesh(figures.near, actorMat, total)
    actors.instanceMatrix.setUsage(DynamicDrawUsage)
    actors.castShadow = true
    actors.receiveShadow = true
    actors.frustumCulled = false

    pos.set(CX, 0.05, FB.z0 + 1.0); rot.setFromAxisAngle(UP, Math.PI)
    actors.setMatrixAt(0, m.compose(pos, rot, scl))
    specPos.forEach((sp, i) => {
      pos.set(sp.x, sp.y, sp.z); rot.setFromAxisAngle(UP, sp.ry)
      actors.setMatrixAt(1 + i, m.compose(pos, rot, scl))
    })
    actors.instanceMatrix.needsUpdate = true

    const dispose = () => {
      for (const d of [pitchTex, trackTex, seatGeo, seatBlue, seatGold, blueSeats, goldSeats, figures.near, figures.far, poses, colors, actorMat, actors]) d.dispose()
    }
    return { pitchTex, trackTex, blueSeats, goldSeats, actors, anim, specPos, dispose }
  }, [])

  const finishShootout = (msg: string) => {
    if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
    const st = game.current
    st.active = false
    setSportHandlers(null, null)
    setSportHud(null)
    toast({ kind: 'note', title: `Penalty Shootout: ${st.goals}/5`, text: msg, xp: 12 + st.goals * 8 })
  }

  const kick = () => {
    const st = game.current
    if (!st.active || st.kicks >= 5 || st.ballT > 0.6) return
    const p = st.phase
    const dist = Math.abs(p - 50)
    const scored = dist <= 14
    const wide = dist > 28
    st.kicks++
    st.scoredLast = scored
    const side = p < 50 ? -1 : 1
    st.diveDir = side
    if (scored) {
      st.goals++
      st.netFlashT = 0.9
      st.status = dist <= 4 ? 'TOP BINS! Unstoppable!' : 'GOAL! Sends the keeper wrong way!'
      cricketCheer(1.0)
    } else if (wide) {
      st.status = 'Wide of the post! Keep it inside green.'
      uiChime('tap')
    } else {
      st.status = 'SAVED! Brilliant dive by the keeper!'
      uiChime('tap')
    }
    st.ballT = 1.0
    st.ballStart.set(CX, 0.195, PEN_Z)
    if (scored) st.ballEnd.set(CX + side * 2.85, 1.75, FB.z0 - 1.0)
    else if (wide) st.ballEnd.set(CX + side * 5.2, 2.0, FB.z0 - 0.6)
    else st.ballEnd.set(CX + side * 1.15, 0.85, FB.z0 + 0.6)
    st.keeperTarget = CX + (scored ? -side * 2.2 : side * 1.15)

    setSportHud({
      id: 'football-stadium',
      title: 'Penalty Shootout',
      subtitle: `Football Stadium · ${st.goals}/${st.kicks} scored`,
      score: st.goals,
      target: '4',
      shotsLeft: 5 - st.kicks,
      status: st.status,
      timingPct: p,
      actionLabel: 'Shoot!',
    })
    if (st.kicks >= 5) {
      finishTimer.current = window.setTimeout(() => {
        finishShootout(st.goals >= 4 ? 'Striker of the batch! Crowd goes wild!' : 'Solid shootout at Kalavakkam!')
      }, 1600)
    }
  }

  const startShootout = () => {
    if (finishTimer.current !== null) { window.clearTimeout(finishTimer.current); finishTimer.current = null }
    const st = game.current
    st.active = true
    st.goals = 0
    st.kicks = 0
    st.phase = 12
    st.dir = 1
    st.keeperX = CX
    st.keeperTarget = CX
    st.ballT = 0
    st.status = 'Aim for green corners — beat the keeper!'
    // Snap striker squarely behind penalty spot facing NORTH directly at the netted goal!
    teleport([CX, 0.055, PEN_Z + 1.05], 0)
    setSportHandlers(kick, () => finishShootout('Left the penalty spot.'), {
      from: [CX + 2.1, 2.85, PEN_Z + 5.9],
      to: [CX, 1.25, FB.z0],
    })
    setSportHud({
      id: 'football-stadium',
      title: 'Penalty Shootout',
      subtitle: 'Football Stadium · 5-Kick Challenge',
      score: 0,
      target: '4',
      shotsLeft: 5,
      status: st.status,
      timingPct: st.phase,
      actionLabel: 'Shoot!',
    })
  }

  useEffect(() => {
    const off = registerInteractable({
      id: 'football-stadium-penalty',
      position: [CX, 1.1, PEN_Z],
      radius: 9.0,
      label: 'Play Penalty Shootout (5 Kicks)',
      onInteract: startShootout,
    })
    return () => {
      off()
      if (finishTimer.current !== null) window.clearTimeout(finishTimer.current)
      if (game.current.active) {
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
    const st = game.current
    const cheer = st.ballT > 0.25

    // Live AvatarLite goalkeeper dive + 4 ambient outfield players warming up!
    if (st.ballT <= 0.01 && st.active) {
      st.keeperTarget = CX + Math.sin(t * 2.1) * 1.4
    }
    st.keeperX += (st.keeperTarget - st.keeperX) * Math.min(1, dt * 8)
    if (keeperGroupRef.current) {
      keeperGroupRef.current.position.set(st.keeperX, 0.055, FB.z0 + 0.9)
      const tilt = st.ballT > 0.15 ? (st.scoredLast ? -st.diveDir : st.diveDir) * Math.sin((1 - st.ballT) * Math.PI) * 0.72 : 0
      keeperGroupRef.current.rotation.z = tilt
    }
    keeperPoseRef.current = st.ballT > 0.15 ? 'jump' : 'idle'
    outfieldPoseRef.current = st.active ? (st.ballT > 0.2 && st.scoredLast ? 'dance' : 'idle') : 'run'
    outfieldRefs.current.forEach((g, i) => {
      if (!g) return
      if (st.active) {
        g.position.set(CX + (i < 2 ? -10 - i * 2.5 : 10 + (i - 2) * 2.5), 0.055, PEN_Z + 2.5)
        g.rotation.y = i < 2 ? -Math.PI / 2 : Math.PI / 2
      } else {
        const a = t * 0.55 + i * 1.57
        g.position.set(CX + Math.cos(a) * 10, 0.055, CZ + Math.sin(a) * 12)
        g.rotation.y = -a
      }
    })

    if (st.netFlashT > 0) st.netFlashT = Math.max(0, st.netFlashT - dt)
    if (northNetMatRef.current) {
      const f = st.netFlashT > 0 ? Math.abs(Math.sin(st.netFlashT * 24)) : 0
      northNetMatRef.current.color.set(f > 0.3 ? '#ffe066' : '#e8eef4')
      northNetMatRef.current.opacity = 0.42 + f * 0.42
    }
    if (northNetRef.current) {
      const rip = st.netFlashT > 0 ? Math.sin(st.netFlashT * 30) * 0.14 : 0
      northNetRef.current.scale.set(1 + rip * 0.2, 1, 1 + rip)
    }

    // Hide instanced duplicate slot 0 (replaced by crisp AvatarLite goalkeeper)
    pos.set(CX, -50, FB.z0 + 1.0); rot.setFromAxisAngle(UP, Math.PI)
    res.actors.setMatrixAt(0, m.compose(pos, rot, scl))
    res.actors.instanceMatrix.needsUpdate = true

    const kU = ((t * 1.4) % idleDur) / idleDur * idleClip.frames
    const kf0 = Math.floor(kU) % idleClip.frames
    res.anim.setXYZW(0, idleBase + kf0, idleBase + ((kf0 + 1) % idleClip.frames), kU - Math.floor(kU), 0)

    for (let i = 0; i < res.specPos.length; i++) {
      const c = cheer ? cheerClip : sitClip
      const b = cheer ? cheerBase : sitBase
      const d = cheer ? cheerDur : sitDur
      const u = ((t + i * 0.57) % d) / d * c.frames
      const f0 = Math.floor(u) % c.frames
      res.anim.setXYZW(1 + i, b + f0, b + ((f0 + 1) % c.frames), u - Math.floor(u), 1 + i)
    }
    res.anim.needsUpdate = true

    const glow = 0.05 + nightFactor.current * 0.85
    glowMats.current.forEach((mat) => { if (mat) mat.opacity = glow })
    if (floodLight.current) floodLight.current.intensity = nightFactor.current * 42

    if (st.active) {
      st.phase += st.dir * dt * 108
      if (st.phase >= 98) { st.phase = 98; st.dir = -1 }
      if (st.phase <= 2) { st.phase = 2; st.dir = 1 }
      st.hudAcc += dt
      if (st.hudAcc >= 0.04) {
        st.hudAcc = 0
        setSportHud({
          id: 'football-stadium',
          title: 'Penalty Shootout',
          subtitle: `Football Stadium · ${st.goals}/${st.kicks} scored`,
          score: st.goals,
          target: '4',
          shotsLeft: 5 - st.kicks,
          status: st.status,
          timingPct: st.phase,
          actionLabel: 'Shoot!',
        })
      }
    }

    if (ballRef.current) {
      if (st.ballT > 0) {
        st.ballT = Math.max(0, st.ballT - dt * 1.65)
        const s = 1 - st.ballT
        ballRef.current.position.set(
          st.ballStart.x + (st.ballEnd.x - st.ballStart.x) * s,
          st.ballStart.y + (st.ballEnd.y - st.ballStart.y) * s + Math.sin(s * Math.PI) * 1.6,
          st.ballStart.z + (st.ballEnd.z - st.ballStart.z) * s,
        )
      } else {
        ballRef.current.position.set(CX, 0.14, PEN_Z)
      }
    }
  })

  return (
    <group name="football-stadium">
      {/* Red-clay 6-lane athletics track surround (y = 0.036, strictly below pitch 0.048) */}
      <mesh position={[CX, 0.036, CZ]} receiveShadow>
        <boxGeometry args={[PW + 14.5, 0.012, PL + 16.5]} />
        <meshStandardMaterial map={res.trackTex} roughness={0.88} />
      </mesh>
      {/* FIFA mowed-stripe green pitch (y = 0.048) */}
      <mesh position={[CX, 0.048, CZ]} receiveShadow>
        <boxGeometry args={[PW, 0.014, PL]} />
        <meshStandardMaterial map={res.pitchTex} roughness={0.90} />
      </mesh>

      {/* Netted goalposts north & south */}
      {[FB.z0, FB.z1].map((gz) => (
        <group key={gz} position={[CX, 0.05, gz]}>
          <mesh position={[-3.66, 1.22, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 2.44, 8]} /><meshStandardMaterial color="#f4f6f8" metalness={0.4} roughness={0.35} /></mesh>
          <mesh position={[3.66, 1.22, 0]} castShadow><cylinderGeometry args={[0.07, 0.07, 2.44, 8]} /><meshStandardMaterial color="#f4f6f8" metalness={0.4} roughness={0.35} /></mesh>
          <mesh position={[0, 2.44, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.07, 0.07, 7.46, 8]} /><meshStandardMaterial color="#f4f6f8" metalness={0.4} roughness={0.35} /></mesh>
          <mesh ref={gz === FB.z0 ? northNetRef : undefined} position={[0, 1.22, gz === FB.z0 ? -1.1 : 1.1]}>
            <boxGeometry args={[7.32, 2.44, 2.0]} />
            <meshBasicMaterial ref={gz === FB.z0 ? northNetMatRef : undefined} color="#e8eef4" wireframe transparent opacity={0.42} />
          </mesh>
        </group>
      ))}

      {/* Corner flags */}
      {[[FB.x0, FB.z0], [FB.x1, FB.z0], [FB.x0, FB.z1], [FB.x1, FB.z1]].map(([fx, fz], i) => (
        <group key={`cf-${i}`} position={[fx, 0.05, fz]}>
          <mesh position={[0, 0.75, 0]}><cylinderGeometry args={[0.025, 0.025, 1.5, 6]} /><meshStandardMaterial color="#f4f1ea" roughness={0.6} /></mesh>
          <mesh position={[0.18, 1.38, 0]}><boxGeometry args={[0.36, 0.24, 0.02]} /><meshStandardMaterial color="#d99b26" roughness={0.6} /></mesh>
        </group>
      ))}

      {/* Royal-blue/gold perimeter LED ad boards */}
      {[-PW / 2 - 1.2, PW / 2 + 1.2].map((dx) => (
        <mesh key={`ad-${dx}`} position={[CX + dx, 0.42, CZ]} castShadow>
          <boxGeometry args={[0.24, 0.84, PL]} />
          <meshStandardMaterial color="#0b3d91" roughness={0.65} />
        </mesh>
      ))}
      <mesh position={[CX, 0.42, FB.z0 - 1.8]}>
        <boxGeometry args={[PW, 0.84, 0.24]} />
        <meshStandardMaterial color="#d99b26" roughness={0.62} />
      </mesh>

      {/* Covered North Main Grandstand (faces south toward pitch, clear of roads/buildings) */}
      <group position={[CX, 0, -102.0]} rotation={[0, 0, 0]}>
        {[0, 1, 2, 3].map((r) => (
          <mesh key={r} position={[0, (0.65 + r * 0.78) / 2 - 0.1, -1.4 - r * 1.15]} castShadow receiveShadow>
            <boxGeometry args={[38, 0.85 + r * 0.78, 1.12]} />
            <meshStandardMaterial color={r % 2 === 0 ? '#dcd7cc' : '#cbc4b8'} roughness={0.84} />
          </mesh>
        ))}
        <mesh position={[0, 4.9, -3.5]} castShadow><boxGeometry args={[39.4, 0.28, 6.4]} /><meshStandardMaterial color="#0b3d91" roughness={0.74} /></mesh>
        <mesh position={[0, 4.68, -0.35]}><boxGeometry args={[39.4, 0.22, 0.16]} /><meshStandardMaterial color="#d99b26" roughness={0.62} /></mesh>
        {[-16, 0, 16].map((px) => (
          <mesh key={px} position={[px, 2.35, -5.8]} castShadow>
            <cylinderGeometry args={[0.16, 0.18, 5.1, 8]} />
            <meshStandardMaterial color="#3c4654" metalness={0.65} roughness={0.38} />
          </mesh>
        ))}
      </group>

      {/* West sideline stand */}
      <group position={[-305.5, 0, CZ]} rotation={[0, Math.PI / 2, 0]}>
        {[0, 1, 2].map((r) => (
          <mesh key={r} position={[0, (0.65 + r * 0.78) / 2 - 0.1, -1.4 - r * 1.15]} castShadow receiveShadow>
            <boxGeometry args={[26, 0.85 + r * 0.78, 1.12]} />
            <meshStandardMaterial color={r % 2 === 0 ? '#dcd7cc' : '#cbc4b8'} roughness={0.84} />
          </mesh>
        ))}
      </group>

      {/* 4 tall stadium floodlight towers */}
      {FLOODLIGHTS.map(([lx, lz], i) => (
        <group key={`ffl-${i}`} position={[lx, 0, lz]}>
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

      {/* Grounded football on penalty spot (`y = 0.055 + 0.14 = 0.195`) */}
      <mesh ref={ballRef} position={[CX, 0.195, PEN_Z]} castShadow>
        <sphereGeometry args={[0.14, 12, 10]} />
        <meshStandardMaterial color="#f8f9fa" roughness={0.5} />
      </mesh>

      {/* Live AvatarLite Goalkeeper & 4 Ambient Outfield Warmup Players */}
      <group ref={keeperGroupRef} position={[CX, 0.055, FB.z0 + 0.9]} rotation={[0, Math.PI, 0]}>
        <AvatarLite colors={{ skin: '#9d6b47', hair: '#1d1613', top: '#d99b26', bottom: '#121c2e' }} pose={keeperPoseRef} />
      </group>
      {[0, 1, 2, 3].map((i) => (
        <group key={`of-${i}`} ref={(el) => { outfieldRefs.current[i] = el }} position={[CX + (i - 1.5) * 6, 0.055, CZ]}>
          <AvatarLite
            colors={{
              skin: i % 2 === 0 ? '#a9744f' : '#855336',
              hair: '#1b1411',
              top: i < 2 ? '#0b3d91' : '#f4f1ea',
              bottom: i < 2 ? '#f4f1ea' : '#0b3d91',
            }}
            pose={outfieldPoseRef}
            speed={2.8}
          />
        </group>
      ))}

      <primitive object={res.blueSeats} />
      <primitive object={res.goldSeats} />
      <primitive object={res.actors} />

      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[19, 1.8, 2.5]} position={[CX, 1.6, -104.8]} />
        <CuboidCollider args={[2.0, 1.5, 13]} position={[-308.0, 1.5, CZ]} />
      </RigidBody>
    </group>
  )
}
