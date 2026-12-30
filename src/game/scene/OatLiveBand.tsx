import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide,
  DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3,
  type Mesh,
} from 'three'
import { OAT_ANCHOR } from '../../data/ssnMapLayout'
import { uiChime } from '../../env'
import { Batch, BatchMesh, beam, kitUniforms, useKitClock } from '../../kit'
import { makeCanvas } from '../../kit/textures'
import { playerPose, prefersReducedMotion, registerInteractable, usePlayerState } from '../../player'
import { AvatarRig } from '../../player/avatarRig'
import { setPlayerDance } from '../../player/state'
import { useSave } from '../save'
import { loopSeconds } from '../crowd/actors'
import { CLIPS, CLIP_START, bakeClips } from '../crowd/clips'
import { buildFigures, crowdMaterial, palette } from '../crowd/figure'
import type { Look } from '../data/npcs'
import { setDancing, useSession } from '../session'

const SSN_BLUE = '#0b3d91'
const SSN_DEEP = '#072863'
const GOLD = '#d99b26'
const PENNANTS = ['#0b3d91', '#d99b26', '#1a75cf', '#e8589a', '#2b9e6d', '#f5f2eb']
const SPOT_COLORS = ['#ffe066', '#4cc9f0', '#f72585', '#ff9f1c', '#72efdd', '#ffd166']
const CONFETTI_COLORS = ['#ffe066', '#f72585', '#4cc9f0', '#2b9e6d', '#ff9f1c', '#ffffff']
const DECK_Y = 0.5
const BEAT_RAD = (122 / 60) * Math.PI * 2
const STAGE_CENTER: readonly [number, number] = [OAT_ANCHOR.center[0], 50]
const FLOOR_CENTER: readonly [number, number] = [OAT_ANCHOR.center[0], OAT_ANCHOR.center[1]]

const DANCER_COUNT = 14
const CONFETTI_COUNT = 140
const DANCER_SPOTS: readonly [number, number][] = [
  [116.4, 57.6], [119.2, 56.8], [122.0, 56.5], [124.8, 56.8], [127.6, 57.6],
  [115.2, 61.5], [118.4, 61.2], [122.0, 61.0], [125.6, 61.2], [128.8, 61.5],
  [117.0, 65.8], [120.4, 66.2], [123.6, 66.2], [127.0, 65.8],
]
const DANCER_WARDROBE: readonly Look[] = [
  { skin: 0, hair: 0, top: '#e8589a', bottom: '#1f2226', long: true },
  { skin: 1, hair: 1, top: '#0b3d91', bottom: '#2b3550', glasses: true },
  { skin: 2, hair: 2, top: '#f5b82e', bottom: '#34363c' },
  { skin: 3, hair: 0, top: '#2b9e6d', bottom: '#1f2226', kurta: true, long: true },
  { skin: 4, hair: 1, top: '#f4f1ea', bottom: '#0b3d91' },
  { skin: 5, hair: 2, top: '#f72585', bottom: '#2b3550', long: true },
  { skin: 1, hair: 0, top: '#4cc9f0', bottom: '#1f2226' },
  { skin: 2, hair: 1, top: '#c97b1e', bottom: '#34363c' },
  { skin: 0, hair: 2, top: '#7e1f7b', bottom: '#2b3550', kurta: true },
  { skin: 3, hair: 0, top: '#1a75cf', bottom: '#1f2226', glasses: true },
  { skin: 4, hair: 1, top: '#ff9f1c', bottom: '#34363c', long: true },
  { skin: 5, hair: 2, top: '#0b3d91', bottom: '#f4f1ea' },
  { skin: 2, hair: 0, top: '#e83e91', bottom: '#1f2226', long: true },
  { skin: 1, hair: 1, top: '#2b7a5e', bottom: '#2b3550' },
]

const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), UP = new Vector3(0, 1, 0)

function buildStageBatch(): Batch {
  const b = new Batch()
  const W = 16.4, D = 7.2, T = 6.8
  b.at([STAGE_CENTER[0], 0, STAGE_CENTER[1]], 0, () => {
    // 4 black aluminum corner truss towers grounded cleanly to y = -0.20 / stage deck.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (W / 2 - 0.2), z = sz * (D / 2 - 0.2)
      for (const [dx, dz] of [[-0.14, -0.14], [0.14, -0.14], [0.14, 0.14], [-0.14, 0.14]]) {
        b.tube('steel', [x + dx, DECK_Y, z + dz], [x + dx, T, z + dz], 0.032, { seg: 5, color: '#222831' })
      }
      b.collider([x, T / 2, z], [0.36, T, 0.36])
    }
    for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) {
      for (const y of [T - 0.32, T]) b.box('steel', [0, y, z], [W, 0.065, 0.065], { color: '#222831' })
      for (let i = 0; i < 20; i++) {
        beam(b, 'steel', [-W / 2 + (i * W) / 20, i % 2 ? T : T - 0.32, z], [-W / 2 + ((i + 1) * W) / 20, i % 2 ? T - 0.32 : T, z], 0.022, 0.022, { color: '#2c333e' })
      }
    }
    for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) b.box('steel', [x, T, 0], [0.065, 0.065, D], { color: '#222831' })
    b.box('fabric', [0, T + 0.1, 0], [W + 0.8, 0.08, D + 0.8], { color: '#141926' })
    b.box('fabric', [0, 3.6, -D / 2 + 0.35], [W - 0.8, 5.2, 0.08], { color: SSN_DEEP })

    // Twin large speaker stacks + subwoofers + side wing banners (grounded y = -0.20).
    for (const sx of [-1, 1]) {
      b.box('paint', [sx * 9.8, 0.5, 2.2], [1.9, 1.4, 1.5], { color: '#161a22', collide: true })
      b.box('paint', [sx * 9.8, 2.0, 2.2], [1.7, 1.6, 1.2], { color: '#1e2430', collide: true })
      for (const y of [0.55, 1.7, 2.45]) {
        b.geometry('steel', new CylinderGeometry(0.32, 0.32, 0.08, 12).rotateX(Math.PI / 2), [sx * 9.8, y, 2.9], { color: '#2b313a' })
        b.geometry('paint', new CylinderGeometry(0.11, 0.11, 0.1, 10).rotateX(Math.PI / 2), [sx * 9.8, y, 2.92], { color: GOLD })
      }
      b.box('paint', [sx * 6.8, DECK_Y + 0.75, D / 2 - 0.85], [0.95, 1.5, 0.78], { color: '#171b22', collide: true })
      b.box('paint', [sx * 10.6, 4.1, D / 2 - 0.5], [3.6, 2.0, 0.16], { color: '#141820' })
    }

    // Overhead spotlight cans + stage rim LED strip.
    for (let i = 0; i < 6; i++) {
      const lx = -6.0 + i * 2.4
      b.box('paint', [lx, T - 0.52, D / 2 - 0.12], [0.28, 0.34, 0.28], { rot: [0.55, 0, 0], color: '#1a1e26' })
      b.box('lampGlow', [lx, T - 0.68, D / 2 - 0.24], [0.22, 0.05, 0.22], { rot: [0.55, 0, 0], color: SPOT_COLORS[i] })
    }
    b.box('lampGlow', [0, DECK_Y + 0.04, D / 2 - 0.1], [W - 1.0, 0.07, 0.07], { color: GOLD })

    // Drum riser (back center) + full drum kit!
    b.box('concrete', [0, DECK_Y + 0.2, -1.35], [3.6, 0.4, 2.4], { color: '#1c222d', collide: true })
    const dy = DECK_Y + 0.4
    b.geometry('gloss', new CylinderGeometry(0.46, 0.46, 0.52, 16).rotateX(Math.PI / 2), [0, dy + 0.46, -0.78], { color: SSN_BLUE })
    b.geometry('paint', new CylinderGeometry(0.44, 0.44, 0.04, 16).rotateX(Math.PI / 2), [0, dy + 0.46, -0.51], { color: '#f4f1ea' })
    // Snare, rack toms, floor tom.
    b.geometry('gloss', new CylinderGeometry(0.2, 0.2, 0.16, 12), [-0.52, dy + 0.72, -1.18], { color: '#e5e7eb' })
    b.tube('steel', [-0.52, dy, -1.18], [-0.52, dy + 0.66, -1.18], 0.02, { seg: 5 })
    b.geometry('gloss', new CylinderGeometry(0.18, 0.18, 0.22, 12), [-0.22, dy + 0.98, -0.82], { color: SSN_BLUE })
    b.geometry('gloss', new CylinderGeometry(0.2, 0.2, 0.24, 12), [0.24, dy + 0.98, -0.82], { color: SSN_BLUE })
    b.geometry('gloss', new CylinderGeometry(0.24, 0.24, 0.42, 12), [0.58, dy + 0.58, -1.18], { color: SSN_BLUE })
    // Brass cymbals on chrome stands.
    for (const [cx, cy, cz, cr, tilt] of [[-0.86, dy + 1.05, -0.92, 0.22, 0], [-0.72, dy + 1.48, -0.58, 0.28, 0.24], [0.84, dy + 1.44, -0.62, 0.32, -0.22]] as const) {
      b.tube('steel', [cx, dy, cz], [cx, cy, cz], 0.018, { seg: 5, color: '#cbd5e1' })
      b.geometry('gloss', new CylinderGeometry(cr, cr * 1.02, 0.02, 14), [cx, cy, cz], { rot: [0.1, 0, tilt], color: '#eab308' })
    }

    // Lead vocalist chrome mic stand (front center).
    b.geometry('steel', new CylinderGeometry(0.2, 0.22, 0.04, 10), [0, DECK_Y + 0.02, 2.25], { color: '#94a3b8' })
    b.tube('steel', [0, DECK_Y + 0.02, 2.25], [0, DECK_Y + 1.42, 2.25], 0.016, { seg: 6, color: '#e2e8f0' })
    b.box('paint', [0, DECK_Y + 1.45, 2.2], [0.07, 0.07, 0.14], { color: '#1e293b' })

    // Keyboardist synth keyboard on X-stand (stage right `+X`).
    b.at([3.2, DECK_Y, 1.38], 0, () => {
      beam(b, 'steel', [-0.45, 0, -0.2], [0.45, 0.85, 0.2], 0.024, 0.024, { color: '#2b313a' })
      beam(b, 'steel', [0.45, 0, -0.2], [-0.45, 0.85, 0.2], 0.024, 0.024, { color: '#2b313a' })
      b.box('paint', [0, 0.86, 0], [1.28, 0.1, 0.42], { color: '#111827' })
      b.box('lampGlow', [0, 0.92, 0.08], [1.14, 0.025, 0.22], { color: '#e0f2fe' })
      b.box('paint', [0, 0.92, -0.14], [0.55, 0.03, 0.06], { color: '#f72585' })
    })

    // Soft dance floor light pool.
    b.quad('lampPool', [[-14, 0.055, 24], [14, 0.055, 24], [14, 0.055, 3.6], [-14, 0.055, 3.6]], {
      uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
      color: '#ffd09c',
    })
  })
  return b
}

function paintBanner(): CanvasTexture {
  const W = 1536, H = 768, [canvas, g] = makeCanvas(W, H)
  const grad = g.createLinearGradient(0, 0, W, H)
  grad.addColorStop(0, '#071b4a')
  grad.addColorStop(0.5, SSN_BLUE)
  grad.addColorStop(1, '#123e7d')
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  PENNANTS.forEach((c, i) => {
    g.fillStyle = c
    g.fillRect((i * W) / PENNANTS.length, 0, W / PENNANTS.length, 52)
    g.fillRect(((PENNANTS.length - 1 - i) * W) / PENNANTS.length, H - 52, W / PENNANTS.length, 52)
  })
  g.fillStyle = 'rgba(217, 155, 38, 0.26)'
  g.beginPath()
  g.arc(W / 2, H / 2, 270, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = GOLD
  g.lineWidth = 10
  g.strokeRect(48, 84, W - 96, H - 168)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#ffe59c'
  g.font = '800 185px "Helvetica Neue", Arial, sans-serif'
  g.fillText('INSTINCTS', W / 2, H * 0.43, W * 0.84)
  g.fillStyle = '#ffffff'
  g.font = '600 60px "Helvetica Neue", Arial, sans-serif'
  g.fillText('LIVE AT OAT  ·  SSN KALAVAKKAM', W / 2, H * 0.68, W * 0.82)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

export function OatLiveBand() {
  useKitClock()
  const dancing = useSession((s) => s.dancing)
  const fest = useSave((s) => s.fest)

  const stageBatch = useMemo(buildStageBatch, [])
  const banner = useMemo(() => {
    const tex = paintBanner()
    const mat = new MeshStandardMaterial({ map: tex, roughness: 0.62 })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNight = kitUniforms.uNight
      sh.fragmentShader = `uniform float uNight;\n${sh.fragmentShader}`.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (0.34 + 0.95 * uNight);',
      )
    }
    mat.customProgramCacheKey = () => 'ssn-oat-live-banner'
    return { tex, mat }
  }, [])

  // 4-piece student band built with unified AvatarRig.
  const band = useMemo(() => {
    const vocalist = new AvatarRig('high', false)
    vocalist.setColors({ skin: '#a9744f', hair: '#1d1613', top: '#f72585', bottom: '#1f2226' })
    const guitarist = new AvatarRig('high', false)
    guitarist.setColors({ skin: '#8a5a3c', hair: '#120f0e', top: '#0b3d91', bottom: '#2b3550' })
    const keyboardist = new AvatarRig('high', false)
    keyboardist.setColors({ skin: '#c08a63', hair: '#2a1c15', top: '#d99b26', bottom: '#1f2226' })
    const drummer = new AvatarRig('high', false)
    drummer.setColors({ skin: '#6f452e', hair: '#1d1613', top: '#f4f1ea', bottom: '#34363c' })
    return { vocalist, guitarist, keyboardist, drummer }
  }, [])

  // 14 lively dancing NPCs on the OAT lawn (single unified InstancedMesh!).
  const crowd = useMemo(() => {
    const figures = buildFigures()
    const poses = bakeClips()
    const colors = palette(DANCER_WARDROBE, figures.fixed)
    const mat = crowdMaterial(poses, colors)
    const anim = new InstancedBufferAttribute(new Float32Array(DANCER_COUNT * 4), 4).setUsage(DynamicDrawUsage)
    figures.near.setAttribute('aAnim', anim)
    const mesh = new InstancedMesh(figures.near, mat, DANCER_COUNT)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    return { mesh, anim, dispose: () => { for (const d of [figures.near, figures.far, poses, colors, mat, mesh]) d.dispose() } }
  }, [])

  // Sweeping colorful spotlight cones.
  const spotRefs = useRef<(Mesh | null)[]>([])
  const spotGeo = useMemo(() => {
    const g = new ConeGeometry(3.2, 14.5, 16, 1, true)
    g.translate(0, -7.25, 0)
    return g
  }, [])
  const spotMats = useMemo(() => SPOT_COLORS.map((c) => new MeshBasicMaterial({
    color: c, transparent: true, opacity: 0.14, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  })), [])

  // InstancedMesh confetti burst when player dances.
  const confetti = useMemo(() => {
    const geo = new BoxGeometry(0.16, 0.02, 0.24)
    const mat = new MeshBasicMaterial({ side: DoubleSide })
    const mesh = new InstancedMesh(geo, mat, CONFETTI_COUNT)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    const col = new Color()
    const seeds = Array.from({ length: CONFETTI_COUNT }, (_, i) => {
      col.set(CONFETTI_COLORS[i % CONFETTI_COLORS.length])
      mesh.setColorAt(i, col)
      return {
        x: FLOOR_CENTER[0] + (((i * 73) % 100) / 100 - 0.5) * 18,
        z: FLOOR_CENTER[1] + (((i * 41) % 100) / 100 - 0.5) * 18,
        y0: 1.5 + (i % 9) * 0.85,
        sp: 0.85 + (i % 5) * 0.25,
        rot: i * 0.7,
      }
    })
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return { mesh, seeds, dispose: () => { geo.dispose(); mat.dispose(); mesh.dispose() } }
  }, [])

  useEffect(() => () => {
    banner.tex.dispose()
    banner.mat.dispose()
    spotGeo.dispose()
    spotMats.forEach((mat) => mat.dispose())
    Object.values(band).forEach((r) => r.dispose())
    crowd.dispose()
    confetti.dispose()
    setPlayerDance(false)
    setDancing(false)
  }, [banner, band, confetti, crowd, spotGeo, spotMats])

  // Player Dance toggle via E interactable or G hotkey inside OAT.
  const toggleDance = () => {
    const next = !useSession.getState().dancing
    setDancing(next)
    setPlayerDance(next)
    uiChime('tap')
  }
  useEffect(() => registerInteractable({
    id: 'oat-dance',
    position: [FLOOR_CENTER[0], 1.0, FLOOR_CENTER[1]],
    radius: 15.5,
    pull: 0,
    label: dancing ? 'Stop dancing' : 'Dance at Instincts! (E / G)',
    onInteract: toggleDance,
  }), [dancing])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyG' || e.repeat) return
      const ui = usePlayerState.getState(), sess = useSession.getState()
      if (ui.inputBlocked || sess.panel !== null || sess.talk !== null) return
      if (Math.hypot(playerPose.position.x - FLOOR_CENTER[0], playerPose.position.z - FLOOR_CENTER[1]) < 16) {
        toggleDance()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const clock = useRef(0)

  useFrame((_, delta) => {
    const calm = prefersReducedMotion()
    if (!calm) clock.current += Math.min(delta, 0.05)
    const t = clock.current
    const beat = calm ? 0 : t * BEAT_RAD
    const activeDance = useSession.getState().dancing
    const night = kitUniforms.uNight.value
    const beamOp = activeDance ? 0.28 + 0.1 * night + (calm ? 0 : Math.abs(Math.sin(beat)) * 0.08) : (0.065 + 0.2 * night + (fest ? 0.06 : 0))

    // Animate 4 band members with unified AvatarRig dance pose.
    band.vocalist.update(delta, 'dance', 0, calm)
    band.guitarist.update(delta, 'dance', 0, calm)
    band.keyboardist.update(delta, 'idle', 0, calm)
    band.drummer.update(delta, 'dance', 0, calm)

    // Sweeping spotlights.
    spotRefs.current.forEach((mesh, i) => {
      if (!mesh) return
      mesh.rotation.z = calm ? (i - 2.5) * 0.16 : Math.sin(t * (0.75 + (i % 3) * 0.22) + i * 1.1) * 0.42
      mesh.rotation.x = calm ? 0.35 : 0.38 + Math.cos(t * 0.9 + i * 0.8) * 0.22
      spotMats[i].opacity = beamOp
    })

    // 14 lively dancing crowd NPCs facing north toward stage `[122, 50]`.
    const clipId = activeDance ? 'leap' : 'cheer'
    const { frames } = CLIPS[clipId]
    const base = CLIP_START[clipId]
    const loop = loopSeconds(clipId)
    for (let i = 0; i < DANCER_COUNT; i++) {
      const [dx, dz] = DANCER_SPOTS[i]
      const hop = calm ? 0 : Math.abs(Math.sin(beat * 0.5 + i * 0.7)) * (activeDance ? 0.24 : 0.14)
      const facing = Math.atan2(dx - STAGE_CENTER[0], dz - STAGE_CENTER[1])
      m.compose(p.set(dx, 0.02 + hop, dz), q.setFromAxisAngle(UP, facing), s.set(1, 1, 1))
      crowd.mesh.setMatrixAt(i, m)
      const ph = calm ? 0 : (((t + i * 0.31) / loop) % 1) * frames
      const fr = Math.floor(ph) % frames
      crowd.anim.setXYZW(i, base + fr, base + ((fr + 1) % frames), ph - Math.floor(ph), i)
    }
    crowd.mesh.instanceMatrix.needsUpdate = true
    crowd.anim.needsUpdate = true

    // Confetti burst drifting while dancing.
    confetti.mesh.visible = activeDance
    if (activeDance) {
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const cf = confetti.seeds[i]
        const cy = 1.0 + (((cf.y0 - t * cf.sp) % 8) + 8) % 8
        const cx = cf.x + (calm ? 0 : Math.sin(t * 1.9 + cf.rot) * 0.85)
        const cz = cf.z + (calm ? 0 : Math.cos(t * 1.6 + cf.rot) * 0.65)
        q.setFromAxisAngle(UP, cf.rot + (calm ? 0 : t * 2.5))
        m.compose(p.set(cx, cy, cz), q, s.set(1, 1, 1))
        confetti.mesh.setMatrixAt(i, m)
      }
      confetti.mesh.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group name="oat-live-band" dispose={null}>
      <BatchMesh batch={stageBatch} />

      {/* Crisp illuminated INSTINCTS stage backdrop */}
      <mesh position={[STAGE_CENTER[0], 3.8, STAGE_CENTER[1] - 3.15]} material={banner.mat}>
        <planeGeometry args={[14.8, 4.9]} />
      </mesh>

      {/* 4-piece student band on stage (AvatarRig faces -Z, rotate PI to face lawn +Z) */}
      <group position={[STAGE_CENTER[0], DECK_Y, STAGE_CENTER[1] + 1.75]} rotation={[0, Math.PI, 0]}>
        <primitive object={band.vocalist.mesh} castShadow />
      </group>
      <group position={[STAGE_CENTER[0] - 3.2, DECK_Y, STAGE_CENTER[1] + 1.1]} rotation={[0, Math.PI - 0.15, 0]}>
        <primitive object={band.guitarist.mesh} castShadow />
        {/* Low-poly electric guitar slung across torso */}
        <mesh position={[0.04, 1.02, -0.24]} rotation={[0.1, 0, -0.55]}>
          <boxGeometry args={[0.32, 0.44, 0.06]} />
          <meshStandardMaterial color="#d99b26" roughness={0.4} metalness={0.25} />
        </mesh>
        <mesh position={[-0.28, 1.24, -0.24]} rotation={[0, 0, -0.55]}>
          <boxGeometry args={[0.065, 0.56, 0.04]} />
          <meshStandardMaterial color="#2b1e16" roughness={0.65} />
        </mesh>
      </group>
      <group position={[STAGE_CENTER[0] + 3.2, DECK_Y, STAGE_CENTER[1] + 0.85]} rotation={[0, Math.PI + 0.12, 0]}>
        <primitive object={band.keyboardist.mesh} castShadow />
      </group>
      <group position={[STAGE_CENTER[0], DECK_Y + 0.4, STAGE_CENTER[1] - 1.45]} rotation={[0, Math.PI, 0]}>
        <primitive object={band.drummer.mesh} castShadow />
      </group>

      {/* 6 animated sweeping spotlights */}
      {SPOT_COLORS.map((_, i) => (
        <mesh
          key={i}
          ref={(el) => { spotRefs.current[i] = el }}
          geometry={spotGeo}
          material={spotMats[i]}
          position={[STAGE_CENTER[0] - 6.0 + i * 2.4, 6.2, STAGE_CENTER[1] + 3.2]}
        />
      ))}

      {/* 14 lively dancing Sweets & Snacks NPCs */}
      <primitive object={crowd.mesh} />

      {/* Confetti burst when dancing */}
      <primitive object={confetti.mesh} visible={false} />
    </group>
  )
}
