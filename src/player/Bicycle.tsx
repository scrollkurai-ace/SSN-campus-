import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { BufferGeometry, Mesh } from 'three'
import type { P3 } from '../types'
import { vertexColorMaterial, paint } from './avatarRig'
import { useInteractable } from './interaction'
import { MeshBuilder } from './meshBuilder'
import { BIKE } from './pose'
import { mountBicycle, usePlayerState } from './state'

const FRAME = 0
const DARK = 1
const METAL = 2
const TAN = 3
const DEFAULT_COLOR = '#b3262e'
/** Thin tubes: from further off than this they would be less than a pixel wide. Metres. */
const SEEN_WITHIN = 80
type V = [number, number, number]

const crankAt: V = [0, BIKE.crank.y, BIKE.crank.z]
const rear: V = [0, BIKE.wheel, BIKE.rearZ]
const front: V = [0, BIKE.wheel, BIKE.frontZ]
const headLow: V = [0, 0.66, -0.4]
const headHigh: V = [0, 0.84, -0.33]
const seatTop: V = [0, 0.66, 0.205]
const BAR_Y = BIKE.grip.y

function addFrame(m: MeshBuilder, parked: boolean) {
  m.tube(crankAt, seatTop, 0.017, FRAME)
  m.tube(crankAt, headLow, 0.02, FRAME)
  m.tube([0, 0.62, 0.195], headHigh, 0.017, FRAME)
  m.tube(headLow, [0, 0.9, -0.31], 0.021, FRAME)
  m.tube(seatTop, [0, BIKE.saddle.y - 0.03, BIKE.saddle.z - 0.01], 0.012, METAL)
  for (const x of [-0.045, 0.045]) {
    m.tube([x, crankAt[1], crankAt[2]], [x, rear[1], rear[2]], 0.01, FRAME, 5)
    m.tube([x * 0.4, 0.63, 0.2], [x, rear[1], rear[2]], 0.009, FRAME, 5)
    m.tube([x * 0.7, 0.68, -0.41], [x, front[1], front[2]], 0.012, FRAME, 5)
    m.tube([x * 1.6, 0.7, 0.3], [x * 1.6, 0.7, 0.68], 0.006, METAL, 5)
    m.tube([x * 1.6, 0.7, 0.62], [x, rear[1], rear[2]], 0.006, METAL, 5)
  }
  for (const z of [0.36, 0.48, 0.6]) m.tube([-0.072, 0.7, z], [0.072, 0.7, z], 0.006, METAL, 5)
  // Saddle, wide at the back and narrow at the nose.
  m.loft([
    { y: BIKE.saddle.y - 0.035, rx: 0.05, rz: 0.1, z: BIKE.saddle.z, slot: DARK },
    { y: BIKE.saddle.y - 0.012, rx: 0.078, rz: 0.13, z: BIKE.saddle.z, slot: DARK },
    { y: BIKE.saddle.y, rx: 0.066, rz: 0.118, z: BIKE.saddle.z, slot: DARK },
  ], { segments: 12 })
  // Stem and swept-back bars.
  m.tube([0, 0.88, -0.315], [0, BAR_Y, -0.36], 0.012, METAL)
  for (const side of [-1, 1]) {
    m.tube([0, BAR_Y, -0.36], [side * 0.16, BAR_Y, -0.39], 0.011, METAL)
    m.tube([side * 0.16, BAR_Y, -0.39], [side * BIKE.grip.x, BAR_Y, BIKE.grip.z - 0.05], 0.011, METAL)
    m.tube([side * BIKE.grip.x, BAR_Y, BIKE.grip.z - 0.06], [side * (BIKE.grip.x + 0.012), BAR_Y, BIKE.grip.z + 0.07], 0.016, TAN)
  }
  m.ellipsoid([0, 0.89, -0.355], [0.036, 0.036, 0.04], { slot: METAL }, { segments: 10, rows: 6 })
  if (parked) m.tube([0.05, 0.3, 0.2], [0.17, 0.01, 0.24], 0.008, METAL, 5)
}

function addWheel(m: MeshBuilder, at: V) {
  m.wheel(at, BIKE.wheel - 0.018, 0.018, DARK, 28)
  m.wheel(at, BIKE.wheel - 0.042, 0.009, METAL, 28, 4)
  m.tube([-0.04, at[1], at[2]], [0.04, at[1], at[2]], 0.018, METAL)
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI
    const y = Math.cos(t) * (BIKE.wheel - 0.045)
    const z = Math.sin(t) * (BIKE.wheel - 0.045)
    m.tube([0, at[1] - y, at[2] - z], [0, at[1] + y, at[2] + z], 0.0028, METAL, 3)
  }
}

function addCrank(m: MeshBuilder, at: V) {
  m.wheel([0.05, at[1], at[2]], 0.075, 0.008, METAL, 18, 4)
  m.tube([-0.08, at[1], at[2]], [0.08, at[1], at[2]], 0.012, METAL)
  for (const side of [-1, 1]) {
    // The left pedal is up at zero, matching the rider's left foot.
    const y = at[1] - side * BIKE.crank.r
    m.tube([side * 0.075, at[1], at[2]], [side * 0.075, y, at[2]], 0.011, METAL, 5)
    m.loft([
      { y: y - 0.012, rx: 0.045, rz: 0.04, x: side * 0.115, z: at[2], slot: DARK },
      { y: y + 0.012, rx: 0.045, rz: 0.04, x: side * 0.115, z: at[2], slot: DARK },
    ], { segments: 8, power: 6 })
  }
}

type Part = ReturnType<MeshBuilder['build']>
const make = (fill: (m: MeshBuilder) => void): Part => {
  const m = new MeshBuilder()
  fill(m)
  return m.build(false)
}
const finish = (part: Part, color: string) => {
  paint(part.geometry, part.slots, [color, '#26272b', '#a9adb3', '#8a5a3a'])
  return part.geometry
}

let moving: { wheel: BufferGeometry; crank: BufferGeometry } | null = null
/** Wheels and cranks look the same on every bicycle, so they are built once and kept. */
const movingParts = () => (moving ??= {
  wheel: finish(make((m) => addWheel(m, [0, 0, 0])), DEFAULT_COLOR),
  crank: finish(make((m) => addCrank(m, [0, 0, 0])), DEFAULT_COLOR),
})

/** The bicycle under the rider. `phase` is the pedal cycle, `roll` the wheel angle, both in radians. */
export function RiddenBicycle({ phase, roll }: { phase: RefObject<number>; roll: RefObject<number> }) {
  const frame = useMemo(() => finish(make((m) => addFrame(m, false)), DEFAULT_COLOR), [])
  useEffect(() => () => frame.dispose(), [frame])
  const { wheel, crank } = movingParts()
  const wheels = useRef<(Mesh | null)[]>([])
  const cranks = useRef<Mesh>(null)
  useFrame(() => {
    for (let i = 0; i < 2; i++) wheels.current[i]?.rotation.set(-roll.current, 0, 0)
    cranks.current?.rotation.set(-phase.current, 0, 0)
  })
  return (
    <group dispose={null}>
      <mesh geometry={frame} material={vertexColorMaterial} castShadow />
      <mesh ref={(m) => { wheels.current[0] = m }} geometry={wheel} material={vertexColorMaterial} position={rear} castShadow />
      <mesh ref={(m) => { wheels.current[1] = m }} geometry={wheel} material={vertexColorMaterial} position={front} castShadow />
      <mesh ref={cranks} geometry={crank} material={vertexColorMaterial} position={crankAt} />
    </group>
  )
}

export interface BicycleProps {
  /** Unique per bicycle. */
  id: string
  /** Ground position. */
  position: P3
  heading?: number
  color?: string
}

/** A parked bicycle that can be ridden, one draw call. It stays wherever the rider leaves it. */
export function Bicycle({ id, position, heading = 0, color = DEFAULT_COLOR }: BicycleProps) {
  const ridden = usePlayerState((s) => s.riding === id)
  const busy = usePlayerState((s) => s.riding !== null)
  const left = usePlayerState((s) => s.parked[id])
  const at = left?.position ?? position
  const whole = useMemo(() => finish(make((m) => {
    addFrame(m, true)
    addWheel(m, rear)
    addWheel(m, front)
    addCrank(m, crankAt)
  }), color), [color])
  useEffect(() => () => whole.dispose(), [whole])
  useInteractable(busy ? null : { id: `bicycle:${id}`, position: at, radius: 1.7, label: 'Ride bicycle', onInteract: () => mountBicycle(id) })
  const mesh = useRef<Mesh>(null)
  useFrame(({ camera }) => { if (mesh.current) mesh.current.visible = Math.hypot(camera.position.x - at[0], camera.position.z - at[2]) < SEEN_WITHIN })
  if (ridden) return null
  return (
    <mesh ref={mesh} geometry={whole} material={vertexColorMaterial} position={at} rotation={[0, left?.heading ?? heading, -0.06]} dispose={null} castShadow />
  )
}
