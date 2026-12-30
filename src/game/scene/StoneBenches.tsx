import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo } from 'react'
import {
  BoxGeometry,
  CanvasTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { setSeatCheck } from '../../player/state'
import { loopSeconds } from '../crowd/actors'
import { CLIPS, CLIP_START, bakeClips } from '../crowd/clips'
import { buildFigures, crowdMaterial, palette } from '../crowd/figure'
import { SEATED_BENCH_NPCS, STONE_BENCHES, benchSlotPos, nearestEmptyBenchSeat } from '../data/stoneBenches'

const m = new Matrix4()
const pos = new Vector3()
const rot = new Quaternion()
const scale = new Vector3(1, 1, 1)
const UP = new Vector3(0, 1, 0)

function makeGraniteTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#aba7a0'
  g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 1800; i++) {
    const x = (i * 53) % 128
    const y = (i * 97 + ((i >> 4) * 19)) % 128
    const r = i % 3 === 0 ? 2 : 1
    g.fillStyle = i % 5 === 0 ? '#d8d4cc' : i % 3 === 0 ? '#6e6a64' : '#8d8982'
    g.fillRect(x, y, r, r)
  }
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(2, 1)
  return tex
}

/**
 * 30 carved granite pathway benches rendered via InstancedMesh (2 draw calls total)
 * with 10 seated "Sweets & Snacks" NPCs built from the unified crowd AvatarRig pipeline.
 */
export function StoneBenches() {
  const res = useMemo(() => {
    const tex = makeGraniteTexture()
    const mat = new MeshStandardMaterial({ map: tex, roughness: 0.84, metalness: 0.0 })
    const slabGeo = new BoxGeometry(1.9, 0.08, 0.56)
    const lipGeo = new BoxGeometry(1.94, 0.035, 0.6)
    const legGeo = new BoxGeometry(0.18, 0.60, 0.44)

    const count = STONE_BENCHES.length
    const slabs = new InstancedMesh(slabGeo, mat, count)
    const lips = new InstancedMesh(lipGeo, mat, count)
    const legs = new InstancedMesh(legGeo, mat, count * 2)
    slabs.castShadow = lips.castShadow = legs.castShadow = true
    slabs.receiveShadow = lips.receiveShadow = legs.receiveShadow = true

    STONE_BENCHES.forEach((b, i) => {
      rot.setFromAxisAngle(UP, b.heading)
      const rx = Math.cos(b.heading), rz = -Math.sin(b.heading)

      pos.set(b.p[0], 0.42, b.p[2])
      slabs.setMatrixAt(i, m.compose(pos, rot, scale))

      pos.set(b.p[0], 0.46, b.p[2])
      lips.setMatrixAt(i, m.compose(pos, rot, scale))

      // Twin carved stone leg pedestals grounded solidly to y = -0.18
      for (let side = 0; side < 2; side++) {
        const dx = side === 0 ? -0.68 : 0.68
        pos.set(b.p[0] + rx * dx, 0.12, b.p[2] + rz * dx)
        legs.setMatrixAt(i * 2 + side, m.compose(pos, rot, scale))
      }
    })
    slabs.instanceMatrix.needsUpdate = true
    lips.instanceMatrix.needsUpdate = true
    legs.instanceMatrix.needsUpdate = true

    // 10 seated Sweets & Snacks NPCs
    const figures = buildFigures()
    const poses = bakeClips()
    const colors = palette(SEATED_BENCH_NPCS.map((n) => n.look), figures.fixed)
    const npcMat = crowdMaterial(poses, colors)
    const anim = new InstancedBufferAttribute(new Float32Array(SEATED_BENCH_NPCS.length * 4), 4).setUsage(DynamicDrawUsage)
    figures.near.setAttribute('aAnim', anim)
    const npcs = new InstancedMesh(figures.near, npcMat, SEATED_BENCH_NPCS.length)
    npcs.instanceMatrix.setUsage(DynamicDrawUsage)
    npcs.castShadow = true
    npcs.receiveShadow = true
    npcs.frustumCulled = false
    SEATED_BENCH_NPCS.forEach((n, i) => {
      const bench = STONE_BENCHES[n.benchIndex]
      const seat = benchSlotPos(bench, n.slotOffset)
      rot.setFromAxisAngle(UP, bench.heading)
      // Feet sit at ground (seatY - SEAT_HEIGHT = 0.04) so thighs rest directly on top of granite slab
      pos.set(seat[0], 0.04, seat[2])
      npcs.setMatrixAt(i, m.compose(pos, rot, scale))
    })
    npcs.instanceMatrix.needsUpdate = true

    const dispose = () => {
      for (const d of [tex, mat, slabGeo, lipGeo, legGeo, slabs, lips, legs, figures.near, figures.far, poses, colors, npcMat, npcs]) {
        d.dispose()
      }
    }
    return { slabs, lips, legs, npcs, anim, dispose }
  }, [])

  useEffect(() => {
    setSeatCheck((x, y, z) => nearestEmptyBenchSeat(x, y, z, 2.7))
    return () => {
      setSeatCheck(null)
      res.dispose()
    }
  }, [res])

  const clip = CLIPS.sit
  const base = CLIP_START.sit
  const dur = loopSeconds('sit')

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    for (let i = 0; i < SEATED_BENCH_NPCS.length; i++) {
      const u = ((t + i * 0.73) % dur) / dur * clip.frames
      const f0 = Math.floor(u) % clip.frames
      const f1 = (f0 + 1) % clip.frames
      res.anim.setXYZW(i, base + f0, base + f1, u - Math.floor(u), i)
    }
    res.anim.needsUpdate = true
  })

  return (
    <group name="stone-benches">
      <primitive object={res.slabs} />
      <primitive object={res.lips} />
      <primitive object={res.legs} />
      <primitive object={res.npcs} />
      <RigidBody type="fixed" colliders={false}>
        {STONE_BENCHES.map((b) => (
          <CuboidCollider
            key={b.id}
            args={[0.95, 0.24, 0.28]}
            position={[b.p[0], 0.24, b.p[2]]}
            rotation={[0, b.heading, 0]}
          />
        ))}
      </RigidBody>
    </group>
  )
}
