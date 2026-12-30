import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import { BatchMesh, Flagpole, Props, Signboard } from '../kit'
import { Bicycle, sitAt, useInteractable } from '../player'
import { Later } from './Later'
import { buildSite } from './site/build'
import { AlumniTree } from './site/AlumniTree'
import { BougainvilleaGarden } from './site/BougainvilleaGarden'
import { GanapathyTemple } from './site/GanapathyTemple'
import { FLAG_SPOT } from './site/data'
import { Fountain } from './site/Fountain'
import { Ground } from './site/Ground'
import { Horizon } from './site/Horizon'
import { netMaterial, type Nets } from './site/nets'
import { OSM_SIGNS } from './site/osmCampus'
import { cars } from './site/parking'
import { BICYCLES, farTrees, plants } from './site/planting'
import { Plants } from './site/Plants'
import { Signs } from './site/Signs'
import { StreetLights } from './site/StreetLights'
import { SEATS, type Seat } from './site/structures'
import { ClockFaces } from './site/tower'
import { FOUNTAIN } from './ssnLandmarks'

function SeatSpot({ seat }: { seat: Seat }) {
  useInteractable({
    id: `site:${seat.id}`,
    position: seat.p,
    radius: 1.6,
    label: 'Sit on the bench',
    onInteract: () => sitAt(seat.p, seat.heading),
  })
  return null
}

function NetMesh({ nets }: { nets: Nets }) {
  const mesh = useMemo(() => {
    const m = new THREE.Mesh(nets.toGeometry(), netMaterial() as THREE.MeshLambertMaterial)
    m.name = 'nets'
    m.renderOrder = 2
    m.matrixAutoUpdate = false
    return m
  }, [nets])
  useEffect(() => () => {
    mesh.geometry.dispose()
    mesh.material.map?.dispose()
    mesh.material.dispose()
  }, [mesh])
  return <primitive object={mesh} dispose={null} />
}

function Near({ x, z, within, children }: { x: number; z: number; within: number; children: ReactNode }) {
  const group = useRef<THREE.Group>(null)
  useFrame(({ camera }) => {
    if (group.current) group.current.visible = Math.hypot(camera.position.x - x, camera.position.z - z) < within
  })
  return <group ref={group}>{children}</group>
}

function Grounds() {
  const { campus, beyond, nets } = useMemo(buildSite, [])
  return (
    <>
      <Later><BatchMesh batch={campus} /></Later>
      <Later><BatchMesh batch={beyond} castShadow={false} /></Later>
      <Later><NetMesh nets={nets} /></Later>
    </>
  )
}

export default function Site() {
  const items = useMemo(() => ({ plants: plants(), far: farTrees(), cars: cars() }), [])
  return (
    <group name="site">
      <Later><Ground /></Later>
      <Later><Grounds /></Later>
      <Later><Horizon /></Later>
      <Later><ClockFaces /></Later>
      <Later><Signs /></Later>
      <Later>
        {OSM_SIGNS.map((s) => (
          <Signboard
            key={s.id}
            position={s.p}
            rotation={[0, s.ry, 0]}
            width={s.w}
            height={s.h}
            lines={s.lines}
            color="#ffffff"
            background={s.bg}
            border
            subScale={0.44}
            glow={0.26}
          />
        ))}
      </Later>
      <Later><BougainvilleaGarden /></Later>
      <Later><AlumniTree /></Later>
      <Later><GanapathyTemple /></Later>
      <Later><Near x={FOUNTAIN.center[0]} z={FOUNTAIN.center[1]} within={340}><Fountain /></Near></Later>
      <Later><Plants items={items.plants} cell={[140, 140]} /></Later>
      <Later><Plants items={items.far} cell={[800, 900]} shadows={false} collide={false} distant /></Later>
      <Later>
        <StreetLights />
        <Near x={455} z={-56} within={260}><Props kind="car" items={items.cars} castShadow={false} /></Near>
        <Flagpole position={[FLAG_SPOT[0], 0, FLAG_SPOT[1]]} height={18} />
        {SEATS.map((s) => <SeatSpot key={s.id} seat={s} />)}
        {BICYCLES.map((b) => <Bicycle key={b.id} id={`site:${b.id}`} position={b.p} heading={b.heading} color={b.color} />)}
      </Later>
    </group>
  )
}
