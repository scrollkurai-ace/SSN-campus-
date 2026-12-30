import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import type * as THREE from 'three'
import { GATE_SECURITY_ANCHOR } from '../../data/ssnMapLayout'
import { uiChime } from '../../env'
import { Avatar, useInteractable } from '../../player'
import { flashIdCard, toast, useSession } from '../session'

const OPEN_ANGLE = (78 * Math.PI) / 180
const STRIPES = 9

function SecurityCapAndBadge() {
  return (
    <group>
      {/* Peaked SSN Security Cap (#0b3d91) */}
      <mesh position={[0, 1.69, 0.0]} castShadow>
        <cylinderGeometry args={[0.145, 0.14, 0.09, 14]} />
        <meshStandardMaterial color="#0b3d91" roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.655, -0.1]} rotation={[0.12, 0, 0]} castShadow>
        <boxGeometry args={[0.2, 0.018, 0.14]} />
        <meshStandardMaterial color="#071f4d" roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.71, -0.135]}>
        <boxGeometry args={[0.055, 0.04, 0.012]} />
        <meshStandardMaterial color="#d99b26" metalness={0.75} roughness={0.28} />
      </mesh>
      {/* Chest badge & khaki pocket accent facing -Z */}
      <mesh position={[0.08, 1.24, -0.12]}>
        <boxGeometry args={[0.05, 0.055, 0.015]} />
        <meshStandardMaterial color="#d99b26" metalness={0.78} roughness={0.26} />
      </mesh>
    </group>
  )
}

function StripedBoomArm({ dir }: { dir: 1 | -1 }) {
  const len = GATE_SECURITY_ANCHOR.armLen
  const segLen = len / STRIPES
  return (
    <group>
      {/* Pivot counterweight */}
      <mesh position={[0, 0, -dir * 0.45]} castShadow>
        <boxGeometry args={[0.22, 0.22, 0.9]} />
        <meshStandardMaterial color="#2a313a" roughness={0.55} metalness={0.5} />
      </mesh>
      {/* Red & white striped boom */}
      {Array.from({ length: STRIPES }, (_, i) => {
        const z = dir * (i + 0.5) * segLen
        return (
          <mesh key={i} position={[0, 0, z]} castShadow>
            <boxGeometry args={[0.1, 0.11, segLen + 0.002]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#dc2626' : '#f8fafc'} roughness={0.48} />
          </mesh>
        )
      })}
      {/* Tip amber reflector */}
      <mesh position={[0, 0, dir * len]}>
        <boxGeometry args={[0.12, 0.12, 0.08]} />
        <meshStandardMaterial color="#fbbf24" emissive="#f59e0b" emissiveIntensity={0.45} roughness={0.3} />
      </mesh>
    </group>
  )
}

function BarrierPedestal({ p }: { p: readonly [number, number, number] }) {
  return (
    <group position={[p[0], 0, p[2]]}>
      {/* Yellow/black hazard base plate grounded to y = -0.20 */}
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[0.88, 0.28, 0.88]} />
        <meshStandardMaterial color="#e6b422" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[0.9, 0.08, 0.9]} />
        <meshStandardMaterial color="#1f242b" roughness={0.78} />
      </mesh>
      {/* Sturdy cream & SSN-blue steel pedestal */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.98, 0.52]} />
        <meshStandardMaterial color="#f0ebe0" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.62, 0]} castShadow>
        <boxGeometry args={[0.54, 0.28, 0.54]} />
        <meshStandardMaterial color="#0b3d91" roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.07, 0]} castShadow>
        <boxGeometry args={[0.58, 0.08, 0.58]} />
        <meshStandardMaterial color="#d99b26" metalness={0.5} roughness={0.38} />
      </mesh>
    </group>
  )
}

/**
 * Main Gate security check-post right west of player spawn (`[444, 0, -4.4]`):
 * - 2 uniformed SSN Security Watchmen (unified `AvatarRig` + peaked `#0b3d91` cap + gold badge)
 * - Dual red-and-white striped boom barriers hinging smoothly from `0°` to `78°` on ID verify
 * - Physical Rapier barrier collider strictly while `!idVerified`
 * - `E` interactable (`id: 'gate-id-check'`) flashing the nostalgic SSN Student ID Card overlay
 */
export function GateSecurity() {
  const idVerified = useSession((s) => s.idVerified)
  const northArmRef = useRef<THREE.Group>(null)
  const southArmRef = useRef<THREE.Group>(null)
  const guard1Ref = useRef<THREE.Group>(null)
  const armAngle = useRef(0)

  const [bx] = [GATE_SECURITY_ANCHOR.barrierX]
  const nPivot = GATE_SECURITY_ANCHOR.northPivot
  const sPivot = GATE_SECURITY_ANCHOR.southPivot
  const w1 = GATE_SECURITY_ANCHOR.watchman1
  const w2 = GATE_SECURITY_ANCHOR.watchman2

  useInteractable({
    id: 'gate-id-check',
    position: [440.5, 1.2, -5.8],
    radius: 7.5,
    label: idVerified ? 'Flash SSN ID again' : 'ID card enga? Show your SSN ID!',
    onInteract: () => {
      const wasVerified = useSession.getState().idVerified
      flashIdCard()
      uiChime('collect')
      toast({
        kind: 'note',
        title: wasVerified ? 'Main Gate Watchman' : 'ID Verified!',
        text: wasVerified
          ? 'Watchman smiles: Looking sharp, alumni!'
          : "Okay, go inside! Don't be late for 8 AM class.",
      })
    },
  })

  useFrame(({ clock }, dt) => {
    const target = idVerified ? OPEN_ANGLE : 0
    const alpha = Math.min(1, dt * 3.8)
    armAngle.current += (target - armAngle.current) * alpha
    if (northArmRef.current) northArmRef.current.rotation.x = -armAngle.current
    if (southArmRef.current) southArmRef.current.rotation.x = armAngle.current

    // Gentle friendly beckoning sway while waiting for ID, calm nod once verified.
    if (guard1Ref.current) {
      const t = clock.getElapsedTime()
      guard1Ref.current.rotation.z = idVerified ? 0 : Math.sin(t * 2.8) * 0.03
      guard1Ref.current.rotation.x = idVerified && Math.sin(t * 1.4) > 0.7 ? 0.04 : 0
    }
  })

  // Avatar faces local -Z; orient both watchmen toward player spawn [444, 0, -4.4].
  const ry1 = Math.atan2(-(444 - w1[0]), -(-4.4 - w1[2]))
  const ry2 = Math.atan2(-(444 - w2[0]), -(-4.4 - w2[2]))

  return (
    <group name="ssn-gate-security">
      {/* Watchman 1 — ID checker right beside north boom pedestal */}
      <group ref={guard1Ref} position={[w1[0], 0, w1[2]]} rotation={[0, ry1, 0]}>
        <Avatar colors={{ skin: '#9a6642', hair: '#1c1816', top: '#c3a878', bottom: '#2f3b4a' }} pose="idle" />
        <SecurityCapAndBadge />
      </group>

      {/* Watchman 2 — Cabin guard beside south pier cabin */}
      <group position={[w2[0], 0, w2[2]]} rotation={[0, ry2, 0]}>
        <Avatar colors={{ skin: '#8c5a38', hair: '#2a2420', top: '#c3a878', bottom: '#2f3b4a' }} pose="idle" />
        <SecurityCapAndBadge />
      </group>

      {/* Dual red-and-white striped boom barriers */}
      <BarrierPedestal p={nPivot} />
      <group ref={northArmRef} position={[nPivot[0], 0.96, nPivot[2]]}>
        <StripedBoomArm dir={1} />
      </group>

      <BarrierPedestal p={sPivot} />
      <group ref={southArmRef} position={[sPivot[0], 0.96, sPivot[2]]}>
        <StripedBoomArm dir={-1} />
      </group>

      {/* Solid Rapier barrier blocker strictly while !idVerified */}
      {!idVerified && (
        <RigidBody type="fixed" colliders={false} position={[bx, 1.1, -4.4]}>
          <CuboidCollider args={[0.25, 1.2, 8.2]} />
        </RigidBody>
      )}
    </group>
  )
}
