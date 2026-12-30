import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import {
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
  type PointLight,
} from 'three'
import { HOSTEL_MESS_ANCHOR } from '../../data/ssnMapLayout'
import { nightFactor } from '../../env'
import { AvatarRig } from '../../player/avatarRig'
import { registerInteractable } from '../../player/interaction'
import { setPlayerBoostUntil, setPlayerEating, sitAt } from '../../player/state'
import { useGame } from '../../state/store'
import { loopSeconds } from '../crowd/actors'
import { CLIPS, CLIP_START, bakeClips } from '../crowd/clips'
import { buildFigures, crowdMaterial, palette } from '../crowd/figure'
import type { Look } from '../data/npcs'
import { clearMeal, openMessMenu, toast, useSession } from '../session'

const B = HOSTEL_MESS_ANCHOR.bbox
const CX = (B.x0 + B.x1) / 2 // 258.5
const CZ = (B.z0 + B.z1) / 2 // 116.45
const W = B.x1 - B.x0 // 33.4
const D = B.z1 - B.z0 // 13.1
const ROOF_Y = 4.65
const FLOOR_Y = 0.06

/** 6 long steel & granite dining tables arranged cleanly in 2 rows × 3 columns inside UG Mess. */
const TABLES: readonly [number, number][] = [
  [247.6, 113.6], [255.6, 113.6], [263.6, 113.6],
  [247.6, 119.3], [255.6, 119.3], [263.6, 119.3],
]
const FAN_SPOTS: readonly [number, number][] = [
  [247.6, 113.6], [255.6, 113.6], [263.6, 113.6],
  [247.6, 119.3], [255.6, 119.3], [263.6, 119.3],
]

const HOSTELERS: readonly { x: number; z: number; heading: number; look: Look }[] = [
  { x: 255.6, z: 112.4, heading: Math.PI, look: { skin: 1, hair: 0, top: '#0b3d91', bottom: '#2b3550' } },
  { x: 263.6, z: 114.8, heading: 0, look: { skin: 2, hair: 2, top: '#d99b26', bottom: '#34363c' } },
  { x: 247.6, z: 120.5, heading: 0, look: { skin: 3, hair: 1, top: '#2d6e52', bottom: '#1f2226' } },
]

const m = new Matrix4()
const pos = new Vector3()
const rot = new Quaternion()
const scl = new Vector3(1, 1, 1)
const UP = new Vector3(0, 1, 0)

function MealPlate({ mealId, x, z }: { mealId: string; x: number; z: number }) {
  const isPongal = mealId === 'pongal'
  const isSambar = mealId === 'sambar'
  const isChapati = mealId === 'chapati'
  return (
    <group position={[x, 0.824, z]}>
      {/* Stainless steel mess plate */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.21, 0.19, 0.024, 18]} />
        <meshStandardMaterial color="#cfd6de" metalness={0.78} roughness={0.26} />
      </mesh>
      {/* Food mounds tailored to meal */}
      {isPongal && (
        <>
          <mesh position={[-0.04, 0.035, 0]}>
            <sphereGeometry args={[0.085, 10, 8]} />
            <meshStandardMaterial color="#f5dc8f" roughness={0.72} />
          </mesh>
          <mesh position={[0.09, 0.028, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.042, 0.018, 6, 12]} />
            <meshStandardMaterial color="#a66424" roughness={0.78} />
          </mesh>
          <mesh position={[0.07, 0.026, -0.08]}>
            <cylinderGeometry args={[0.04, 0.03, 0.03, 10]} />
            <meshStandardMaterial color="#d9a12b" roughness={0.5} />
          </mesh>
        </>
      )}
      {isSambar && (
        <>
          <mesh position={[-0.05, 0.038, 0]}>
            <sphereGeometry args={[0.09, 10, 8]} />
            <meshStandardMaterial color="#c97d1d" roughness={0.55} />
          </mesh>
          <mesh position={[0.08, 0.034, 0.02]}>
            <sphereGeometry args={[0.07, 10, 8]} />
            <meshStandardMaterial color="#f8f6f0" roughness={0.48} />
          </mesh>
        </>
      )}
      {isChapati && (
        <>
          <mesh position={[-0.04, 0.024, 0]}>
            <cylinderGeometry args={[0.10, 0.10, 0.012, 14]} />
            <meshStandardMaterial color="#c99b5d" roughness={0.82} />
          </mesh>
          <mesh position={[-0.02, 0.036, 0.02]}>
            <cylinderGeometry args={[0.095, 0.095, 0.012, 14]} />
            <meshStandardMaterial color="#d6aa6b" roughness={0.82} />
          </mesh>
          <mesh position={[0.09, 0.032, -0.06]}>
            <cylinderGeometry args={[0.042, 0.034, 0.04, 10]} />
            <meshStandardMaterial color="#b0521e" roughness={0.5} />
          </mesh>
        </>
      )}
      {!isPongal && !isSambar && !isChapati && (
        <>
          <mesh position={[0, 0.042, 0]}>
            <sphereGeometry args={[0.11, 12, 8]} />
            <meshStandardMaterial color="#d68b24" roughness={0.62} />
          </mesh>
          <mesh position={[0.11, 0.026, -0.06]}>
            <cylinderGeometry args={[0.038, 0.03, 0.034, 10]} />
            <meshStandardMaterial color="#f4efe4" roughness={0.45} />
          </mesh>
        </>
      )}
      {/* Steel tumbler */}
      <mesh position={[0.28, 0.045, -0.06]}>
        <cylinderGeometry args={[0.038, 0.032, 0.09, 10]} />
        <meshStandardMaterial color="#d3dae2" metalness={0.8} roughness={0.22} />
      </mesh>
    </group>
  )
}

/**
 * Open, airy walk-in SSN Hostel Mess (UG Mess) on exact real-world footprint `HOSTEL_MESS_ANCHOR.bbox`.
 * Wide colonnade openings on west & north, spinning ceiling fans, warm pendant lamps, 6 dining tables,
 * steaming east-end stainless-steel serving counter, friendly AvatarRig worker + 3 eating hostelers.
 */
export function HostelMess() {
  const eatingMeal = useSession((s) => s.eatingMeal)
  const mealBuffUntil = useSession((s) => s.mealBuffUntil)
  const quality = useGame((g) => g.quality)
  const fanRefs = useRef<(Group | null)[]>([])
  const lampLight = useRef<PointLight | null>(null)
  const lastMealId = useRef<string | null>(null)

  const worker = useMemo(() => {
    const rig = new AvatarRig('high', false)
    rig.setColors({ skin: '#8a5a3c', hair: '#1d1613', top: '#f4f1ea', bottom: '#2b3550' })
    return rig
  }, [])

  const eaters = useMemo(() => {
    const figures = buildFigures()
    const poses = bakeClips()
    const colors = palette(HOSTELERS.map((h) => h.look), figures.fixed)
    const mat = crowdMaterial(poses, colors)
    const anim = new InstancedBufferAttribute(new Float32Array(HOSTELERS.length * 4), 4).setUsage(DynamicDrawUsage)
    figures.near.setAttribute('aAnim', anim)
    const mesh = new InstancedMesh(figures.near, mat, HOSTELERS.length)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.frustumCulled = false
    HOSTELERS.forEach((h, i) => {
      rot.setFromAxisAngle(UP, h.heading)
      pos.set(h.x, FLOOR_Y, h.z)
      mesh.setMatrixAt(i, m.compose(pos, rot, scl))
    })
    mesh.instanceMatrix.needsUpdate = true
    return {
      mesh,
      anim,
      dispose: () => {
        for (const d of [figures.near, figures.far, poses, colors, mat, mesh]) d.dispose()
      },
    }
  }, [])

  useEffect(() => {
    const off = registerInteractable({
      id: 'mess-counter',
      position: [270.0, 1.1, 116.45],
      radius: 4.5,
      label: 'Hostel Mess — Pick a meal',
      onInteract: () => openMessMenu(),
    })
    return () => {
      off()
      worker.dispose()
      eaters.dispose()
    }
  }, [worker, eaters])

  // Sync session meal & speed boost into player-level flags (zero circular imports in src/player).
  useEffect(() => {
    setPlayerBoostUntil(mealBuffUntil)
    if (!eatingMeal) {
      lastMealId.current = null
      if (!useSession.getState().activeSnack) setPlayerEating(false)
      return
    }
    setPlayerEating(true)
    if (lastMealId.current !== `${eatingMeal.id}-${eatingMeal.until}`) {
      lastMealId.current = `${eatingMeal.id}-${eatingMeal.until}`
      const [tx, tz] = TABLES[eatingMeal.tableIdx] ?? TABLES[0]
      sitAt([tx, FLOOR_Y + 0.44, tz + 0.92], 0)
      toast({ kind: 'note', title: eatingMeal.label, text: eatingMeal.quote })
    }
    const left = Math.max(0, eatingMeal.until - Date.now())
    const timer = setTimeout(() => {
      clearMeal()
      setPlayerEating(false)
    }, left)
    return () => clearTimeout(timer)
  }, [eatingMeal, mealBuffUntil])

  const eatClip = CLIPS.eat
  const eatBase = CLIP_START.eat
  const eatDur = loopSeconds('eat')

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    for (let i = 0; i < fanRefs.current.length; i++) {
      const f = fanRefs.current[i]
      if (f) f.rotation.y += dt * (4.8 + (i % 2) * 0.5)
    }
    worker.update(dt, 'idle', 0, false)
    const t = clock.elapsedTime
    for (let i = 0; i < HOSTELERS.length; i++) {
      const u = ((t + i * 0.9) % eatDur) / eatDur * eatClip.frames
      const f0 = Math.floor(u) % eatClip.frames
      const f1 = (f0 + 1) % eatClip.frames
      eaters.anim.setXYZW(i, eatBase + f0, eatBase + f1, u - Math.floor(u), i)
    }
    eaters.anim.needsUpdate = true
    if (lampLight.current) lampLight.current.intensity = 4.5 + nightFactor.current * 18.0
  })

  const [plateTx, plateTz] = eatingMeal ? (TABLES[eatingMeal.tableIdx] ?? TABLES[0]) : TABLES[0]

  return (
    <group name="ug-hostel-mess">
      {/* Grounded cream stone plinth reaching y = -0.20 */}
      <mesh position={[CX, -0.07, CZ]} receiveShadow castShadow>
        <boxGeometry args={[W + 0.4, 0.26, D + 0.4]} />
        <meshStandardMaterial color="#e6dfd2" roughness={0.82} />
      </mesh>
      {/* Low royal-blue floor trim border */}
      <mesh position={[CX, FLOOR_Y + 0.005, CZ]} receiveShadow>
        <boxGeometry args={[W - 0.6, 0.015, D - 0.6]} />
        <meshStandardMaterial color="#efe8dc" roughness={0.78} />
      </mesh>

      {/* Solid east wall behind serving counter + partial south back wall (west & north wide open colonnades!) */}
      <mesh position={[B.x1 - 0.16, ROOF_Y / 2, CZ]} castShadow receiveShadow>
        <boxGeometry args={[0.32, ROOF_Y, D]} />
        <meshStandardMaterial color="#f2eadc" roughness={0.85} />
      </mesh>
      <mesh position={[CX + 4.5, 1.05, B.z1 - 0.16]} castShadow receiveShadow>
        <boxGeometry args={[W - 9.0, 2.1, 0.3]} />
        <meshStandardMaterial color="#f2eadc" roughness={0.85} />
      </mesh>

      {/* Open colonnade pillars along north & west sides (clear wide entryways!) */}
      {[242.1, 249.4, 256.8, 264.2, 271.5].map((px) => (
        <mesh key={`n-${px}`} position={[px, ROOF_Y / 2, B.z0 + 0.22]} castShadow receiveShadow>
          <boxGeometry args={[0.42, ROOF_Y + 0.2, 0.42]} />
          <meshStandardMaterial color="#ece5d8" roughness={0.82} />
        </mesh>
      ))}
      {[242.1].map((px) => (
        <mesh key={`w-${px}`} position={[px, ROOF_Y / 2, B.z1 - 0.22]} castShadow receiveShadow>
          <boxGeometry args={[0.42, ROOF_Y + 0.2, 0.42]} />
          <meshStandardMaterial color="#ece5d8" roughness={0.82} />
        </mesh>
      ))}

      {/* Terracotta & cream overhanging roof + royal-blue fascia */}
      <mesh position={[CX, ROOF_Y + 0.16, CZ]} castShadow receiveShadow>
        <boxGeometry args={[W + 1.2, 0.34, D + 1.2]} />
        <meshStandardMaterial color="#a5523f" roughness={0.84} />
      </mesh>
      <mesh position={[CX, ROOF_Y - 0.12, B.z0 - 0.56]} castShadow>
        <boxGeometry args={[W + 1.26, 0.32, 0.12]} />
        <meshStandardMaterial color="#0b3d91" roughness={0.72} />
      </mesh>
      <mesh position={[CX, ROOF_Y - 0.12, B.z1 + 0.56]} castShadow>
        <boxGeometry args={[W + 1.26, 0.32, 0.12]} />
        <meshStandardMaterial color="#0b3d91" roughness={0.72} />
      </mesh>

      {/* 6 Spinning ceiling fans */}
      {FAN_SPOTS.map(([fx, fz], i) => (
        <group key={`fan-${i}`} position={[fx, ROOF_Y - 0.52, fz]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.56, 6]} />
            <meshStandardMaterial color="#2b313a" metalness={0.68} roughness={0.35} />
          </mesh>
          <group ref={(el) => { fanRefs.current[i] = el }}>
            <mesh>
              <cylinderGeometry args={[0.14, 0.14, 0.08, 10]} />
              <meshStandardMaterial color="#0b3d91" metalness={0.5} roughness={0.4} />
            </mesh>
            {[0, (Math.PI * 2) / 3, (Math.PI * 4) / 3].map((a) => (
              <mesh key={a} position={[Math.sin(a) * 0.42, 0, Math.cos(a) * 0.42]} rotation={[0, a, 0]}>
                <boxGeometry args={[0.12, 0.018, 0.72]} />
                <meshStandardMaterial color="#f4f1ea" metalness={0.3} roughness={0.45} />
              </mesh>
            ))}
          </group>
        </group>
      ))}

      {/* Warm pendant lights */}
      {[249.6, 258.5, 267.4].map((lx) => (
        <group key={`lamp-${lx}`} position={[lx, ROOF_Y - 0.85, CZ]}>
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[0.018, 0.018, 0.84, 6]} />
            <meshStandardMaterial color="#232830" roughness={0.5} />
          </mesh>
          <mesh>
            <coneGeometry args={[0.26, 0.20, 12]} />
            <meshStandardMaterial color="#0b3d91" roughness={0.45} metalness={0.4} />
          </mesh>
          <mesh position={[0, -0.06, 0]}>
            <sphereGeometry args={[0.08, 8, 8]} />
            <meshBasicMaterial color="#ffe4a0" />
          </mesh>
        </group>
      ))}
      {quality !== 'low' && (
        <pointLight ref={lampLight} position={[CX, 3.2, CZ]} color="#ffdca0" intensity={2.2} distance={36} decay={2} />
      )}

      {/* 6 long steel & granite dining tables + benches */}
      {TABLES.map(([tx, tz], i) => (
        <group key={`tbl-${i}`} position={[tx, FLOOR_Y, tz]}>
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <boxGeometry args={[4.4, 0.06, 0.96]} />
            <meshStandardMaterial color="#d2d6dc" metalness={0.62} roughness={0.36} />
          </mesh>
          {[-1.7, 1.7].map((lx) => (
            <mesh key={lx} position={[lx, 0.35, 0]}>
              <boxGeometry args={[0.08, 0.70, 0.76]} />
              <meshStandardMaterial color="#2e3744" metalness={0.68} roughness={0.38} />
            </mesh>
          ))}
          {[-0.86, 0.86].map((bz) => (
            <mesh key={bz} position={[0, 0.42, bz]} castShadow receiveShadow>
              <boxGeometry args={[4.4, 0.05, 0.34]} />
              <meshStandardMaterial color="#9c9890" roughness={0.8} />
            </mesh>
          ))}
        </group>
      ))}

      {/* East-end stainless-steel serving counter + steaming vessels */}
      <group position={[272.2, FLOOR_Y, CZ]}>
        <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.35, 0.96, 8.6]} />
          <meshStandardMaterial color="#c4ccd4" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[-0.72, 0.88, 0]}>
          <boxGeometry args={[0.16, 0.14, 8.6]} />
          <meshStandardMaterial color="#d99b26" metalness={0.5} roughness={0.35} />
        </mesh>
        {[-3.0, -1.5, 0, 1.5, 3.0].map((vz, idx) => (
          <group key={vz} position={[0, 1.04, vz]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.36, 0.34, 0.24, 14]} />
              <meshStandardMaterial color="#dce2e8" metalness={0.82} roughness={0.22} />
            </mesh>
            <mesh position={[0, 0.12, 0]}>
              <cylinderGeometry args={[0.31, 0.31, 0.02, 12]} />
              <meshStandardMaterial color={['#f2d67c', '#c97d1d', '#b84f1c', '#f4efe2', '#d68b24'][idx]} roughness={0.5} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Friendly mess worker behind counter + 3 eating hostelers */}
      <group position={[273.5, FLOOR_Y, CZ]} rotation={[0, Math.PI / 2, 0]}>
        <primitive object={worker.mesh} castShadow receiveShadow />
        {/* Worker apron & white cap accents */}
        <mesh position={[0, 1.02, -0.14]}>
          <boxGeometry args={[0.28, 0.48, 0.03]} />
          <meshStandardMaterial color="#0b3d91" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.69, 0]}>
          <cylinderGeometry args={[0.12, 0.13, 0.08, 12]} />
          <meshStandardMaterial color="#ffffff" roughness={0.75} />
        </mesh>
      </group>
      <primitive object={eaters.mesh} />

      {/* Active player meal plate on their assigned table */}
      {eatingMeal && <MealPlate mealId={eatingMeal.id} x={plateTx} z={plateTz + 0.30} />}

      {/* Tight colliders on east/south walls, serving counter & dining tables (walkways wide open!) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[0.18, ROOF_Y / 2, D / 2]} position={[B.x1 - 0.16, ROOF_Y / 2, CZ]} />
        <CuboidCollider args={[(W - 9.0) / 2, 1.05, 0.16]} position={[CX + 4.5, 1.05, B.z1 - 0.16]} />
        <CuboidCollider args={[0.72, 0.5, 4.3]} position={[272.2, FLOOR_Y + 0.5, CZ]} />
        {TABLES.map(([tx, tz], i) => (
          <CuboidCollider key={`tc-${i}`} args={[2.2, 0.38, 0.48]} position={[tx, FLOOR_Y + 0.38, tz]} />
        ))}
      </RigidBody>
    </group>
  )
}
