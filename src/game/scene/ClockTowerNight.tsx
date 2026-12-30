import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, CylinderGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, Quaternion, SphereGeometry, Vector3, type PointLight,
} from 'three'
import { env, nightFactor } from '../../env'
import { prefersReducedMotion, registerInteractable } from '../../player'
import { useGame } from '../../state/store'
import { loopSeconds } from '../crowd/actors'
import { CLIPS, CLIP_START, bakeClips } from '../crowd/clips'
import { buildFigures, crowdMaterial, palette } from '../crowd/figure'
import type { Look } from '../data/npcs'
import { toast } from '../session'

const FIREFLIES = 42
const FRIENDS = 7
const CIRCLE: readonly [number, number] = [23.5, -52.5]
const RADIUS = 3.4
const m = new Matrix4(), p = new Vector3(), q = new Quaternion(), s = new Vector3(), UP = new Vector3(0, 1, 0)
const WARDROBE: readonly Look[] = [
  { skin: 1, hair: 0, top: '#0b3d91', bottom: '#1f2226', long: true },
  { skin: 2, hair: 1, top: '#d99b26', bottom: '#2b3550', glasses: true },
  { skin: 0, hair: 2, top: '#2b7a5e', bottom: '#34363c' },
  { skin: 3, hair: 0, top: '#9c3a5a', bottom: '#2b3550', kurta: true, long: true },
  { skin: 4, hair: 1, top: '#f4f1ea', bottom: '#34363c' },
  { skin: 5, hair: 2, top: '#1a5cc8', bottom: '#1f2226' },
  { skin: 1, hair: 0, top: '#c97b1e', bottom: '#2b3550' },
]

/**
 * Clock Tower Night Fun (open lawn SW of the moved Clock Tower monolith `[38.9, -65.4]`, clear of apron & Ashwins):
 * warm golden fireflies, seated circle of friends using the exact unified player AvatarRig,
 * and acoustic campfire lantern glow.
 */
export function ClockTowerNight() {
  const quality = useGame((g) => g.quality)
  const light = useRef<PointLight | null>(null)
  const seeds = useMemo(() => Array.from({ length: FIREFLIES }, (_, i) => ({
    a: (i / FIREFLIES) * Math.PI * 2 + (i % 5) * 0.37,
    r: 1.8 + (i % 7) * 0.72,
    y: 1.1 + (i % 5) * 0.7,
    sp: 0.25 + (i % 4) * 0.14,
  })), [])

  const res = useMemo(() => {
    const flyGeo = new SphereGeometry(0.085, 6, 6)
    const flyMat = new MeshBasicMaterial({ color: '#ffd97a', transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false })
    const flies = new InstancedMesh(flyGeo, flyMat, FIREFLIES)
    flies.instanceMatrix.setUsage(DynamicDrawUsage)
    flies.frustumCulled = false

    const figures = buildFigures()
    const poses = bakeClips()
    const colors = palette(WARDROBE, figures.fixed)
    const mat = crowdMaterial(poses, colors)
    const anim = new InstancedBufferAttribute(new Float32Array(FRIENDS * 4), 4).setUsage(DynamicDrawUsage)
    figures.near.setAttribute('aAnim', anim)
    const friends = new InstancedMesh(figures.near, mat, FRIENDS)
    friends.instanceMatrix.setUsage(DynamicDrawUsage)
    for (let i = 0; i < FRIENDS; i++) {
      const ang = (i / FRIENDS) * Math.PI * 2 + 0.35
      const fx = CIRCLE[0] + Math.cos(ang) * RADIUS
      const fz = CIRCLE[1] + Math.sin(ang) * RADIUS
      m.compose(p.set(fx, 0.02, fz), q.setFromAxisAngle(UP, Math.atan2(fx - CIRCLE[0], fz - CIRCLE[1])), s.set(1, 1, 1))
      friends.setMatrixAt(i, m)
    }
    friends.instanceMatrix.needsUpdate = true
    friends.frustumCulled = false

    const lanternGeo = new CylinderGeometry(0.18, 0.22, 0.34, 8)
    const lanternMat = new MeshBasicMaterial({ color: '#ffcf6b', transparent: true, opacity: 0.95 })
    const lantern = new InstancedMesh(lanternGeo, lanternMat, 1)
    lantern.setMatrixAt(0, m.makeTranslation(CIRCLE[0], 0.22, CIRCLE[1]))
    lantern.instanceMatrix.needsUpdate = true

    return {
      flies, friends, anim, lantern,
      dispose: () => {
        for (const d of [flyGeo, flyMat, figures.near, figures.far, poses, colors, mat, lanternGeo, lanternMat, flies, friends, lantern]) d.dispose()
      },
    }
  }, [])
  useEffect(() => res.dispose, [res])

  const jalebiPos = useMemo<[number, number, number]>(() => [CIRCLE[0] + Math.cos(0.35) * RADIUS, -1e4, CIRCLE[1] + Math.sin(0.35) * RADIUS], [])
  useEffect(() => registerInteractable({
    id: 'night:jalebi',
    position: jalebiPos,
    radius: 3.4,
    pull: 0.8,
    label: 'Talk to Jalebi',
    onInteract: () => {
      toast({ kind: 'note', title: 'Jalebi', text: "One more song, then we're definitely going back to the hostel." })
    },
  }), [jalebiPos])

  const clock = useRef(0)
  useFrame((_, delta) => {
    const active = env.hour >= 18.75 || env.hour < 4.5
    jalebiPos[1] = active ? 0.9 : -1e4
    res.flies.visible = res.friends.visible = res.lantern.visible = active
    if (light.current) light.current.intensity = active ? 26 * Math.max(0.35, nightFactor.current) : 0
    if (!active) return
    const calm = prefersReducedMotion()
    if (!calm) clock.current += Math.min(delta, 0.05)
    const t = clock.current
    seeds.forEach((f, i) => {
      const a = f.a + t * f.sp * 0.25
      const x = CIRCLE[0] + Math.cos(a) * f.r
      const z = CIRCLE[1] + Math.sin(a) * f.r
      const y = f.y + (calm ? 0 : Math.sin(t * 1.4 + i) * 0.45)
      const sc = calm ? 0.85 : 0.6 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3.1 + i * 1.7))
      m.compose(p.set(x, y, z), q.identity(), s.setScalar(sc))
      res.flies.setMatrixAt(i, m)
    })
    res.flies.instanceMatrix.needsUpdate = true

    const { frames } = CLIPS.ground
    const base = CLIP_START.ground
    for (let i = 0; i < FRIENDS; i++) {
      const phase = calm ? 0 : (((t + i * 0.6) / loopSeconds('ground')) % 1) * frames
      const frame = Math.floor(phase) % frames
      res.anim.setXYZW(i, base + frame, base + ((frame + 1) % frames), phase - Math.floor(phase), i)
    }
    res.anim.needsUpdate = true
  })

  return (
    <group name="clock-tower-night" dispose={null}>
      <primitive object={res.flies} />
      <primitive object={res.friends} />
      <primitive object={res.lantern} />
      {quality !== 'low' && <pointLight ref={light} position={[CIRCLE[0], 1.8, CIRCLE[1]]} color="#ffcb7a" intensity={0} distance={28} decay={1.3} />}
    </group>
  )
}
