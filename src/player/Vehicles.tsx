import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group, Mesh } from 'three'
import type { P3 } from '../types'
import { paint, vertexColorMaterial } from './avatarRig'
import { ride } from './drive'
import { useInteractable } from './interaction'
import { MeshBuilder } from './meshBuilder'
import { SCOOT } from './pose'
import { mountBicycle, usePlayerState } from './state'

const PAINT = 0, DARK = 1, METAL = 2, SEAT = 3, LIGHT = 4, TAIL = 5
type V = [number, number, number]
/** The steering turns about this line. */
const COLUMN: V = [0, 0, -0.42]
const SEEN_WITHIN = 130

function wheel(m: MeshBuilder, z: number) {
  const { r } = SCOOT.wheel
  m.wheel([0, r, z], r - 0.055, 0.055, DARK, 22, 8)
  m.wheel([0, r, z], r - 0.12, 0.022, METAL, 18, 5)
  m.tube([-0.05, r, z], [0.05, r, z], r - 0.13, METAL, 14)
}
/** Body, floorboard, seat and back wheel. No maker's shape or badge: it is a scooter in general. */
function addBody(m: MeshBuilder) {
  const { rearZ } = SCOOT.wheel, { y: seat, z } = SCOOT.seat
  wheel(m, rearZ)
  m.loft([
    { y: 0.27, rx: 0.1, rz: 0.26, z: 0.36, slot: PAINT }, { y: 0.36, rx: 0.165, rz: 0.37, z: 0.4, slot: PAINT },
    { y: 0.52, rx: 0.175, rz: 0.4, z: 0.42, slot: PAINT }, { y: seat - 0.08, rx: 0.14, rz: 0.38, z: 0.38, slot: PAINT },
  ], { segments: 20, power: 2.6 })
  m.loft([
    { y: seat - 0.09, rx: 0.13, rz: 0.36, z: z + 0.14, slot: SEAT }, { y: seat - 0.03, rx: 0.155, rz: 0.39, z: z + 0.14, slot: SEAT }, { y: seat, rx: 0.13, rz: 0.36, z: z + 0.15, slot: SEAT },
  ], { segments: 18, power: 2.8 })
  m.loft([{ y: 0.2, rx: 0.15, rz: 0.3, z: -0.13, slot: DARK }, { y: SCOOT.board.y, rx: 0.18, rz: 0.32, z: -0.13, slot: PAINT }], { segments: 16, power: 5 })
  // The leg shield.
  m.loft([
    { y: 0.2, rx: 0.15, rz: 0.03, z: -0.4, slot: PAINT }, { y: 0.42, rx: 0.215, rz: 0.035, z: -0.44, slot: PAINT },
    { y: 0.68, rx: 0.2, rz: 0.035, z: -0.42, slot: PAINT }, { y: 0.86, rx: 0.11, rz: 0.04, z: -0.38, slot: PAINT },
  ], { segments: 16, power: 3 })
  m.ellipsoid([0, 0.6, 0.8], [0.09, 0.045, 0.03], { slot: TAIL }, { segments: 10, rows: 5 })
  m.tube([0.15, 0.2, 0.3], [0.17, 0.25, 0.82], 0.045, METAL, 9)
  for (const x of [-0.13, 0.13]) m.tube([x, seat - 0.02, 0.6], [x * 0.8, seat + 0.07, 0.76], 0.012, METAL, 6)
  m.tube([-0.104, seat + 0.07, 0.76], [0.104, seat + 0.07, 0.76], 0.012, METAL, 6)
}
/** Everything that turns with the bars. */
function addSteering(m: MeshBuilder) {
  const { frontZ, r } = SCOOT.wheel, { grip } = SCOOT
  wheel(m, frontZ)
  m.ellipsoid([0, r + 0.02, frontZ], [0.085, r + 0.05, r + 0.07], { slot: PAINT }, { segments: 14, rows: 6, from: 0.25 })
  for (const x of [-0.075, 0.075]) m.tube([x, r, frontZ], [x * 0.6, 0.56, -0.47], 0.016, METAL, 6)
  m.ellipsoid([0, 0.95, -0.4], [0.13, 0.085, 0.1], { slot: PAINT }, { segments: 14, rows: 8 })
  m.ellipsoid([0, 0.955, -0.48], [0.062, 0.055, 0.035], { slot: LIGHT }, { segments: 12, rows: 6 })
  for (const s of [-1, 1]) {
    m.tube([s * 0.08, 0.96, -0.38], [s * (grip.x - 0.07), grip.y, grip.z - 0.02], 0.02, PAINT)
    m.tube([s * (grip.x - 0.07), grip.y, grip.z - 0.02], [s * (grip.x + 0.06), grip.y, grip.z + 0.01], 0.019, DARK)
    m.tube([s * 0.16, 0.99, -0.36], [s * 0.25, 1.14, -0.38], 0.007, METAL, 5)
    m.ellipsoid([s * 0.27, 1.17, -0.38], [0.055, 0.04, 0.014], { slot: DARK }, { segments: 10, rows: 5 })
  }
}
const make = (color: string, fill: (m: MeshBuilder) => void) => {
  const m = new MeshBuilder()
  fill(m)
  const part = m.build(false)
  paint(part.geometry, part.slots, [color, '#222327', '#aeb3b8', '#3a2620', '#fff6d8', '#d3202c'])
  return part.geometry
}

const colors = new Map<string, string>()

/** The scooter under the rider. */
export function RiddenScooter({ id }: { id: string }) {
  const color = colors.get(id) ?? '#c3202f'
  const parts = useMemo(() => ({ body: make(color, addBody), front: make(color, addSteering).translate(-COLUMN[0], 0, -COLUMN[2]) }), [color])
  useEffect(() => () => { parts.body.dispose(); parts.front.dispose() }, [parts])
  const front = useRef<Group>(null)
  useFrame(() => { if (front.current) front.current.rotation.y = -ride.steer * 0.42 - ride.slip * 0.5 })
  return (
    <group dispose={null}>
      <mesh geometry={parts.body} material={vertexColorMaterial} castShadow />
      <group ref={front} position={COLUMN}><mesh geometry={parts.front} material={vertexColorMaterial} castShadow /></group>
    </group>
  )
}

/** A parked scooter, one draw call. It stays wherever the rider leaves it. */
export function Scooter({ id, position, heading, color }: { id: string; position: P3; heading: number; color: string }) {
  colors.set(id, color)
  const ridden = usePlayerState((s) => s.riding === id), busy = usePlayerState((s) => s.riding !== null), left = usePlayerState((s) => s.parked[id])
  const at = left?.position ?? position
  const whole = useMemo(() => make(color, (m) => { addBody(m); addSteering(m); m.tube([-0.1, 0.2, 0.12], [-0.2, 0.01, 0.16], 0.012, METAL, 5) }), [color])
  useEffect(() => () => whole.dispose(), [whole])
  useInteractable(busy ? null : { id: `ride:${id}`, position: at, radius: 3.4, label: 'Ride the scooter', onInteract: () => mountBicycle(id) })
  const mesh = useRef<Mesh>(null)
  useFrame(({ camera }) => { if (mesh.current) mesh.current.visible = Math.hypot(camera.position.x - at[0], camera.position.z - at[2]) < SEEN_WITHIN })
  if (ridden) return null
  return <mesh ref={mesh} name="scooter" geometry={whole} material={vertexColorMaterial} position={at} rotation={[0, left?.heading ?? heading, 0.09]} dispose={null} castShadow />
}
