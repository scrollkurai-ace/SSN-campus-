import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { uiChime } from '../../env'
import { makeCanvas } from '../../kit/textures'
import { registerInteractable } from '../../player'
import { openCoffeeModal } from '../session'

interface BoardSpot {
  readonly id: string
  readonly p: readonly [number, number]
  readonly ry: number
}

/** Grounded wooden & brass support boards beside Main Canteen, Ashwins Store, and Alumni Memories Tree. */
const BOARDS: readonly BoardSpot[] = [
  { id: 'canteen', p: [-196.2, -41.6], ry: Math.PI / 2 },
  { id: 'ashwins', p: [12.4, -56.4], ry: Math.PI / 2 },
  { id: 'alumni-tree', p: [281.5, -76.5], ry: 0 },
]

function paintBoardTexture(): CanvasTexture {
  const W = 512, H = 300, [canvas, g] = makeCanvas(W, H)
  g.fillStyle = '#072863'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = '#d99b26'
  g.lineWidth = 12
  g.strokeRect(12, 12, W - 24, H - 24)
  g.fillStyle = '#ffe59c'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '800 34px "Helvetica Neue", Arial, sans-serif'
  g.fillText('Support the Creator', W / 2, 86)
  g.fillStyle = '#ffffff'
  g.font = '700 40px "Helvetica Neue", Arial, sans-serif'
  g.fillText('Buy a Canteen Chai ☕', W / 2, 152)
  g.fillStyle = '#d99b26'
  g.font = '600 24px "Helvetica Neue", Arial, sans-serif'
  g.fillText('Press E · UPI & Global', W / 2, 224)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** 3D wooden/brass "Support the Creator — Buy a Canteen Chai ☕" boards opening `CoffeeSupportModal` on `E`. */
export function CoffeeBoards() {
  const tex = useMemo(paintBoardTexture, [])

  useEffect(() => {
    const offs = BOARDS.map((b) =>
      registerInteractable({
        id: `coffee-board:${b.id}`,
        position: [b.p[0], 1.25, b.p[1]],
        radius: 4.2,
        pull: 1.0,
        label: 'Support the Creator — Buy a Canteen Chai ☕',
        onInteract: () => {
          uiChime('tap')
          openCoffeeModal()
        },
      }),
    )
    return () => {
      offs.forEach((off) => off())
      tex.dispose()
    }
  }, [tex])

  return (
    <group name="ssn-coffee-boards">
      {BOARDS.map((b) => (
        <group key={b.id} position={[b.p[0], 0, b.p[1]]} rotation={[0, b.ry, 0]}>
          {/* Twin grounded timber posts reaching y = -0.20 */}
          {[-0.78, 0.78].map((px) => (
            <group key={px}>
              <mesh position={[px, 0.9, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.12, 2.2, 0.12]} />
                <meshStandardMaterial color="#6e4726" roughness={0.82} />
              </mesh>
              <mesh position={[px, -0.06, 0]} receiveShadow>
                <boxGeometry args={[0.26, 0.28, 0.26]} />
                <meshStandardMaterial color="#d2ccc0" roughness={0.86} />
              </mesh>
            </group>
          ))}
          {/* Brass frame backing */}
          <mesh position={[0, 1.56, 0]} castShadow>
            <boxGeometry args={[1.92, 1.18, 0.1]} />
            <meshStandardMaterial color="#d99b26" metalness={0.72} roughness={0.3} />
          </mesh>
          {/* Front & back printed faces (no z-fighting, offset ±0.056 m) */}
          <mesh position={[0, 1.56, 0.056]}>
            <planeGeometry args={[1.76, 1.03]} />
            <meshStandardMaterial map={tex} roughness={0.52} emissive="#ffdfa0" emissiveMap={tex} emissiveIntensity={0.22} />
          </mesh>
          <mesh position={[0, 1.56, -0.056]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.76, 1.03]} />
            <meshStandardMaterial map={tex} roughness={0.52} emissive="#ffdfa0" emissiveMap={tex} emissiveIntensity={0.22} />
          </mesh>
          {/* Small protective timber eaves cap */}
          <mesh position={[0, 2.22, 0]} castShadow>
            <boxGeometry args={[2.12, 0.12, 0.36]} />
            <meshStandardMaterial color="#59381d" roughness={0.85} />
          </mesh>
          <RigidBody type="fixed" colliders={false}>
            <CuboidCollider args={[0.98, 1.1, 0.14]} position={[0, 1.1, 0]} />
          </RigidBody>
        </group>
      ))}
    </group>
  )
}
