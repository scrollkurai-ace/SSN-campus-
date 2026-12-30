import { useFrame } from '@react-three/fiber'
import { CylinderCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BoxGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type PointLight,
} from 'three'
import { env, nightFactor } from '../../env'
import { playerPose } from '../../player'
import { useGame } from '../../state/store'
import { STREET_LAMPS } from './streetLampData'

const POOL_SIZE_HIGH = 6
const POOL_SIZE_LOW = 2
const GROUND_POOL_Y = 0.068 // Cleanly above highway (0.032), ring/primary (0.042), walkway (0.052), boulevard (0.060), Alumni Ave (0.064)

function makeRadialPoolTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 62)
  grad.addColorStop(0.0, 'rgba(255, 224, 150, 0.95)')
  grad.addColorStop(0.32, 'rgba(255, 196, 102, 0.58)')
  grad.addColorStop(0.68, 'rgba(255, 168, 72, 0.18)')
  grad.addColorStop(1.0, 'rgba(255, 150, 50, 0.0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

function makeConeTexture(): CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 16
  c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createLinearGradient(0, 0, 0, 128)
  grad.addColorStop(0.0, 'rgba(255, 228, 160, 0.95)')
  grad.addColorStop(0.28, 'rgba(255, 204, 118, 0.36)')
  grad.addColorStop(0.75, 'rgba(255, 184, 92, 0.09)')
  grad.addColorStop(1.0, 'rgba(255, 170, 80, 0.0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 16, 128)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  return tex
}

/** 0 = Morning OFF, ~0.32 = Golden Hour warm-up, 1 = Night FULLY ON. */
function lampWarmth(hour: number, nf: number): number {
  const h = ((hour % 24) + 24) % 24
  if (h >= 19.0 || h < 5.4) return 1.0
  if (h >= 16.2 && h < 19.0) {
    const t = (h - 16.2) / 2.8
    return Math.min(1.0, Math.max(nf, 0.22 + t * 0.78))
  }
  if (h >= 5.4 && h < 6.4) return Math.max(0, 1.0 - (h - 5.4))
  return Math.max(0, Math.min(1, nf))
}

/**
 * Campus-wide low-poly street light network built entirely with `InstancedMesh` (7 draw calls)
 * + a small pooled set of 2–6 dynamic `PointLight`s that track the player at dusk/night for steady 60 FPS.
 */
export function StreetLights() {
  const quality = useGame((s) => s.quality)
  const poolCount = quality === 'low' ? POOL_SIZE_LOW : POOL_SIZE_HIGH
  const lightRefs = useRef<(PointLight | null)[]>([])
  const nearest = useRef({ lastX: Infinity, lastZ: Infinity, timer: 0, indices: Array<number>(POOL_SIZE_HIGH).fill(-1) }).current
  const scratch = useMemo(() => STREET_LAMPS.map((_, i) => ({ i, d2: 0 })), [])

  const res = useMemo(() => {
    const count = STREET_LAMPS.length
    const metalMat = new MeshStandardMaterial({ color: '#2b3038', metalness: 0.7, roughness: 0.35 })
    const bulbMat = new MeshStandardMaterial({
      color: '#dce2ea',
      emissive: '#ffd27a',
      emissiveIntensity: 0,
      roughness: 0.32,
      metalness: 0.05,
    })

    const poleGeo = new CylinderGeometry(0.058, 0.11, 6.2, 8).translate(0, 2.92, 0) // -0.18..6.02
    const baseGeo = new CylinderGeometry(0.16, 0.24, 0.56, 8).translate(0, 0.10, 0) // -0.18..0.38
    const armCurve = new CatmullRomCurve3([
      new Vector3(0, 5.45, 0),
      new Vector3(0, 6.12, -0.35),
      new Vector3(0, 6.28, -0.95),
      new Vector3(0, 6.16, -1.48),
    ])
    const armGeo = new TubeGeometry(armCurve, 10, 0.045, 6, false)
    const headGeo = new BoxGeometry(0.32, 0.12, 0.66).translate(0, 6.18, -1.46)
    const bulbGeo = new BoxGeometry(0.24, 0.06, 0.52).translate(0, 6.10, -1.48)

    const poolTex = makeRadialPoolTexture()
    const coneTex = makeConeTexture()
    const poolGeo = new PlaneGeometry(10.8, 10.8).rotateX(-Math.PI / 2)
    const poolMat = new MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    const coneGeo = new ConeGeometry(3.2, 6.0, 12, 1, true).translate(0, -3.0, 0)
    const coneMat = new MeshBasicMaterial({
      map: coneTex,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
    })

    const poles = new InstancedMesh(poleGeo, metalMat, count)
    const bases = new InstancedMesh(baseGeo, metalMat, count)
    const arms = new InstancedMesh(armGeo, metalMat, count)
    const heads = new InstancedMesh(headGeo, metalMat, count)
    const bulbs = new InstancedMesh(bulbGeo, bulbMat, count)
    const pools = new InstancedMesh(poolGeo, poolMat, count)
    const cones = new InstancedMesh(coneGeo, coneMat, count)

    poles.castShadow = false
    bases.castShadow = arms.castShadow = heads.castShadow = bulbs.castShadow = false
    pools.renderOrder = 3
    cones.renderOrder = 4
    pools.frustumCulled = cones.frustumCulled = false

    const m = new Matrix4()
    const pos = new Vector3()
    const rot = new Quaternion()
    const scl = new Vector3(1, 1, 1)
    const UP = new Vector3(0, 1, 0)

    STREET_LAMPS.forEach((l, i) => {
      rot.setFromAxisAngle(UP, l.heading)
      pos.set(l.x, 0, l.z)
      m.compose(pos, rot, scl)
      poles.setMatrixAt(i, m)
      bases.setMatrixAt(i, m)
      arms.setMatrixAt(i, m)
      heads.setMatrixAt(i, m)
      bulbs.setMatrixAt(i, m)

      pos.set(l.bulbX, GROUND_POOL_Y, l.bulbZ)
      m.compose(pos, rot.identity(), scl)
      pools.setMatrixAt(i, m)

      pos.set(l.bulbX, 6.08, l.bulbZ)
      m.compose(pos, rot.identity(), scl)
      cones.setMatrixAt(i, m)
    })

    for (const im of [poles, bases, arms, heads, bulbs, pools, cones]) {
      im.instanceMatrix.needsUpdate = true
    }

    const dispose = () => {
      for (const d of [
        metalMat, bulbMat, poleGeo, baseGeo, armGeo, headGeo, bulbGeo,
        poolTex, coneTex, poolGeo, poolMat, coneGeo, coneMat,
        poles, bases, arms, heads, bulbs, pools, cones,
      ]) d.dispose()
    }
    return { poles, bases, arms, heads, bulbs, pools, cones, bulbMat, poolMat, coneMat, dispose }
  }, [])

  useEffect(() => res.dispose, [res])

  useFrame((_, delta) => {
    const warmth = lampWarmth(env.hour, nightFactor.current)
    const on = warmth > 0.02

    res.bulbMat.emissiveIntensity = warmth * 2.2
    res.bulbMat.color.set(warmth > 0.5 ? '#fff0c8' : warmth > 0.08 ? '#ffe2ad' : '#dce2ea')
    res.poolMat.opacity = warmth * 0.44
    res.coneMat.opacity = warmth * 0.14
    res.pools.visible = res.cones.visible = on

    if (!on) {
      for (let k = 0; k < poolCount; k++) {
        const pl = lightRefs.current[k]
        if (pl) pl.intensity = 0
      }
      return
    }

    // Re-pick closest N lamps only when player moves > 3 m or every 0.25 s (zero GC churn).
    const px = playerPose.position.x, pz = playerPose.position.z
    nearest.timer += Math.min(delta, 0.1)
    if (Math.hypot(px - nearest.lastX, pz - nearest.lastZ) > 3.0 || nearest.timer > 0.25) {
      nearest.lastX = px
      nearest.lastZ = pz
      nearest.timer = 0
      for (let i = 0; i < STREET_LAMPS.length; i++) {
        const l = STREET_LAMPS[i]
        scratch[i].i = i
        scratch[i].d2 = (l.bulbX - px) ** 2 + (l.bulbZ - pz) ** 2
      }
      scratch.sort((a, b) => a.d2 - b.d2)
      for (let k = 0; k < poolCount; k++) {
        nearest.indices[k] = scratch[k]?.i ?? -1
      }
    }

    const intensity = warmth * 30
    for (let k = 0; k < poolCount; k++) {
      const pl = lightRefs.current[k]
      const idx = nearest.indices[k]
      if (!pl) continue
      if (idx >= 0 && idx < STREET_LAMPS.length) {
        const l = STREET_LAMPS[idx]
        pl.position.set(l.bulbX, 5.75, l.bulbZ)
        pl.intensity = intensity
      } else {
        pl.intensity = 0
      }
    }
  })

  return (
    <group name="ssn-street-lights" dispose={null}>
      <primitive object={res.poles} />
      <primitive object={res.bases} />
      <primitive object={res.arms} />
      <primitive object={res.heads} />
      <primitive object={res.bulbs} />
      <primitive object={res.pools} />
      <primitive object={res.cones} />

      {/* Pooled real PointLights (2 on low, 6 on medium/high) following nearest street lamps to player */}
      {Array.from({ length: poolCount }, (_, k) => (
        <pointLight
          key={k}
          ref={(el) => { lightRefs.current[k] = el }}
          color="#ffcf87"
          distance={26}
          decay={1.7}
          intensity={0}
        />
      ))}

      {/* Slim fixed cylinder colliders at pole feet so scooters/players never clip straight through poles */}
      <RigidBody type="fixed" colliders={false}>
        {STREET_LAMPS.map((l, i) => (
          <CylinderCollider key={i} args={[2.8, 0.13]} position={[l.x, 2.8, l.z]} />
        ))}
      </RigidBody>
    </group>
  )
}
