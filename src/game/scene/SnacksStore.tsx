import { useFrame } from '@react-three/fiber'
import { CuboidCollider, RigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, SRGBColorSpace, type MeshStandardMaterial, type PointLight } from 'three'
import { SNACKS_STORE_ANCHOR } from '../../data/ssnMapLayout'
import { nightFactor } from '../../env'
import { Signboard } from '../../kit'
import { makeCanvas } from '../../kit/textures'
import { AvatarLite, registerInteractable } from '../../player'
import { setPlayerBoostUntil, setPlayerEating } from '../../player/state'
import { clearSnack, openSnacksMenu, toast, useSession } from '../session'

const [CX, CZ] = SNACKS_STORE_ANCHOR.center // [72.45, 145.2]
const PATIO_Y = 0.056
const PLINTH_Y = 0.14
const COUNTER_TOP_Y = 1.08

const BLUE = '#0b3d91'
const DEEP_BLUE = '#072863'
const GOLD = '#d99b26'
const CREAM = '#efe8da'
const TERRACOTTA = '#a5523f'
const STEEL = '#2d3540'

function makeCounterTileTex(): CanvasTexture {
  const [canvas, g] = makeCanvas(256, 128)
  g.fillStyle = CREAM
  g.fillRect(0, 0, 256, 128)
  const cw = 32, ch = 32
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 8; col++) {
      g.fillStyle = (row + col) % 2 === 0 ? BLUE : '#f3ece0'
      g.fillRect(col * cw + 2, row * ch + 2, cw - 4, ch - 4)
      if ((row + col) % 2 === 1) {
        g.strokeStyle = 'rgba(217,155,38,0.45)'
        g.lineWidth = 1.5
        g.strokeRect(col * cw + 5, row * ch + 5, cw - 10, ch - 10)
      }
    }
  }
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeMenuBoardTex(): CanvasTexture {
  const W = 512, H = 640, [canvas, g] = makeCanvas(W, H)
  g.fillStyle = '#182430'
  g.fillRect(0, 0, W, H)
  g.strokeStyle = GOLD
  g.lineWidth = 12
  g.strokeRect(14, 14, W - 28, H - 28)

  g.textAlign = 'center'
  g.fillStyle = '#ffe299'
  g.font = '800 34px "Segoe UI", Arial, sans-serif'
  g.fillText('CAMPUS SNACKS', W / 2, 74)
  g.fillStyle = '#d4e2f7'
  g.font = '600 22px "Segoe UI", Arial, sans-serif'
  g.fillText('& BEVERAGES MENU', W / 2, 108)

  g.strokeStyle = GOLD
  g.lineWidth = 3
  g.beginPath(); g.moveTo(48, 134); g.lineTo(W - 48, 134); g.stroke()

  const items: readonly [string, string][] = [
    ['Egg / Veg Puff', '₹20'],
    ['Crispy Samosa', '₹15'],
    ['Filter Coffee', '₹15'],
    ['Masala Chai', '₹15'],
    ['Chilled Rose Milk', '₹35'],
    ['Cold Coffee', '₹40'],
    ['Hot Maggi', '₹45'],
    ['Bread Omelette', '₹45'],
    ['Soft Drinks & Snacks', '₹20+'],
  ]
  items.forEach(([name, price], i) => {
    const y = 186 + i * 48
    g.textAlign = 'left'
    g.fillStyle = '#f8f5ee'
    g.font = '600 24px "Segoe UI", Arial, sans-serif'
    g.fillText(name, 48, y)
    g.textAlign = 'right'
    g.fillStyle = '#ffd670'
    g.font = '700 24px "Segoe UI", Arial, sans-serif'
    g.fillText(price, W - 48, y)
    g.fillStyle = 'rgba(255,255,255,0.08)'
    g.fillRect(48, y + 14, W - 96, 1.5)
  })
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function makeCoolerHeaderTex(): CanvasTexture {
  const [canvas, g] = makeCanvas(256, 64)
  g.fillStyle = '#07407a'
  g.fillRect(0, 0, 256, 64)
  g.fillStyle = '#dff8ff'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = '800 26px "Segoe UI", Arial, sans-serif'
  g.fillText('CHILLED DRINKS', 128, 32)
  const tex = new CanvasTexture(canvas)
  tex.colorSpace = SRGBColorSpace
  return tex
}

const DRINK_COLORS = ['#ef476f', '#ff9f1c', '#2ec4b6', '#8338ec', '#3a86ff', '#06d6a0', '#d62828', '#f77f00'] as const

/** Compact café hangout table topped with tiny chai tumblers & a puff plate. */
function CafeTable({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, PATIO_Y, z]}>
      <mesh position={[0, 0.34, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.055, 0.08, 0.68, 10]} />
        <meshStandardMaterial color={STEEL} metalness={0.65} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <cylinderGeometry args={[0.26, 0.28, 0.06, 12]} />
        <meshStandardMaterial color="#8c8a84" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.70, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.37, 0.05, 16]} />
        <meshStandardMaterial color="#dcd6c9" roughness={0.78} />
      </mesh>
      {/* Two steel chai tumblers + plate */}
      <mesh position={[-0.14, 0.76, -0.06]}>
        <cylinderGeometry args={[0.032, 0.026, 0.075, 10]} />
        <meshStandardMaterial color="#cfd6de" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0.14, 0.76, 0.09]}>
        <cylinderGeometry args={[0.032, 0.026, 0.075, 10]} />
        <meshStandardMaterial color="#cfd6de" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0.02, 0.735, -0.1]}>
        <cylinderGeometry args={[0.1, 0.09, 0.018, 12]} />
        <meshStandardMaterial color="#d99b26" roughness={0.55} />
      </mesh>
      <mesh position={[0.02, 0.76, -0.1]}>
        <boxGeometry args={[0.09, 0.038, 0.065]} />
        <meshStandardMaterial color="#c98732" roughness={0.82} />
      </mesh>
    </group>
  )
}

/**
 * Campus Snacks, Food & Beverages Store tucked cleanly in the 10.1 m breezeway
 * between Civil & EEE (x1 = 67.4) and Chemical Engineering (x0 = 77.5).
 * Open front faces North (-Z) toward connecting road `osm-road-384463570`.
 * Strict Y separation, grounded plinth/patio reaching y = -0.20, glowing cooler,
 * glass snack display case, side menu board, shaded benches (registered in `stoneBenches.ts`),
 * friendly shopkeeper + browsing student (`AvatarLite`).
 */
export function SnacksStore() {
  const activeSnack = useSession((s) => s.activeSnack)
  const mealBuffUntil = useSession((s) => s.mealBuffUntil)
  const lampRef = useRef<PointLight | null>(null)
  const coolerMatRef = useRef<MeshStandardMaterial | null>(null)
  const bulbMatRef = useRef<MeshStandardMaterial | null>(null)
  const lastSnackKey = useRef<string | null>(null)

  const tex = useMemo(
    () => ({
      tile: makeCounterTileTex(),
      menu: makeMenuBoardTex(),
      cooler: makeCoolerHeaderTex(),
    }),
    [],
  )

  useEffect(() => {
    const off = registerInteractable({
      id: 'campus-snacks-counter',
      position: [CX, 1.15, CZ - 2.65],
      radius: 4.2,
      pull: 0.9,
      label: 'Grab Snacks & Beverages',
      onInteract: () => openSnacksMenu(),
    })
    return () => {
      off()
      tex.tile.dispose()
      tex.menu.dispose()
      tex.cooler.dispose()
    }
  }, [tex])

  // Sync snack refresh animation & stamina boost without teleporting away from the store!
  useEffect(() => {
    setPlayerBoostUntil(mealBuffUntil)
    if (!activeSnack) {
      lastSnackKey.current = null
      if (!useSession.getState().eatingMeal) setPlayerEating(false)
      return
    }
    setPlayerEating(true)
    const key = `${activeSnack.id}-${activeSnack.until}`
    if (lastSnackKey.current !== key) {
      lastSnackKey.current = key
      toast({ kind: 'note', title: `${activeSnack.label} · +28% Speed`, text: activeSnack.quote })
    }
    const left = Math.max(0, activeSnack.until - Date.now())
    const timer = window.setTimeout(() => {
      clearSnack()
      if (!useSession.getState().eatingMeal) setPlayerEating(false)
    }, left)
    return () => window.clearTimeout(timer)
  }, [activeSnack, mealBuffUntil])

  useFrame(() => {
    const nf = nightFactor.current
    if (lampRef.current) lampRef.current.intensity = 2.0 + nf * 22.0
    if (coolerMatRef.current) coolerMatRef.current.emissiveIntensity = 0.65 + nf * 2.1
    if (bulbMatRef.current) bulbMatRef.current.emissiveIntensity = 0.6 + nf * 2.2
  })

  return (
    <group name="campus-snacks-store" position={[CX, 0, CZ]}>
      {/* Grounded stone hangout patio connecting Civil & EEE and Chemical (y = -0.20..0.056, strictly clear of road z = 135.59) */}
      <mesh position={[0, -0.072, -0.65]} receiveShadow>
        <boxGeometry args={[9.1, 0.256, 17.3]} />
        <meshStandardMaterial color="#dfd6c6" roughness={0.86} />
      </mesh>
      {/* Subtle stone curb trim around north road edge (z = 135.9) */}
      <mesh position={[0, 0.036, -9.26]} receiveShadow>
        <boxGeometry args={[9.14, 0.045, 0.14]} />
        <meshStandardMaterial color="#bfb5a3" roughness={0.88} />
      </mesh>

      {/* Kiosk foundation plinth reaching y = -0.20..0.14 */}
      <mesh position={[0, -0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 0.34, 4.6]} />
        <meshStandardMaterial color="#cbc3b4" roughness={0.84} />
      </mesh>

      {/* Rear (South), West, East walls */}
      <mesh position={[0, 1.72, 1.86]} castShadow receiveShadow>
        <boxGeometry args={[5.8, 3.16, 0.28]} />
        <meshStandardMaterial color={CREAM} roughness={0.86} />
      </mesh>
      <mesh position={[-2.76, 1.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 3.16, 4.0]} />
        <meshStandardMaterial color={CREAM} roughness={0.86} />
      </mesh>
      <mesh position={[2.76, 1.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 3.16, 4.0]} />
        <meshStandardMaterial color={CREAM} roughness={0.86} />
      </mesh>
      {/* Royal-blue exterior dado skirt proud by 0.025 m (zero z-fighting) */}
      <mesh position={[0, 0.56, 2.02]}>
        <boxGeometry args={[5.84, 0.84, 0.04]} />
        <meshStandardMaterial color={BLUE} roughness={0.78} />
      </mesh>
      <mesh position={[-2.92, 0.56, 0]}>
        <boxGeometry args={[0.04, 0.84, 4.04]} />
        <meshStandardMaterial color={BLUE} roughness={0.78} />
      </mesh>
      <mesh position={[2.92, 0.56, 0]}>
        <boxGeometry args={[0.04, 0.84, 4.04]} />
        <meshStandardMaterial color={BLUE} roughness={0.78} />
      </mesh>

      {/* Open-front lower wall & tiled serving counter facing North (-Z) */}
      <mesh position={[0, 0.57, -1.85]} castShadow receiveShadow>
        <boxGeometry args={[5.8, 0.86, 0.3]} />
        <meshStandardMaterial color={CREAM} roughness={0.84} />
      </mesh>
      {/* Royal-blue & cream decorative front tile strip proud at z = -2.012 */}
      <mesh position={[0, 0.57, -2.012]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[5.2, 0.78]} />
        <meshStandardMaterial map={tex.tile} roughness={0.55} />
      </mesh>
      {/* Granite serving counter slab */}
      <mesh position={[0, 1.04, -1.82]} castShadow receiveShadow>
        <boxGeometry args={[5.96, 0.08, 0.72]} />
        <meshStandardMaterial color="#ebe4d6" roughness={0.62} />
      </mesh>

      {/* Front steel-and-blue corner pillars + eaves fascia */}
      {[-2.76, 2.76].map((px) => (
        <mesh key={px} position={[px, 2.18, -1.86]} castShadow>
          <boxGeometry args={[0.24, 2.24, 0.24]} />
          <meshStandardMaterial color={BLUE} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0, 3.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.36, 0.32, 4.64]} />
        <meshStandardMaterial color={TERRACOTTA} roughness={0.84} />
      </mesh>
      <mesh position={[0, 3.22, -2.35]}>
        <boxGeometry args={[6.4, 0.24, 0.08]} />
        <meshStandardMaterial color={DEEP_BLUE} roughness={0.72} />
      </mesh>

      {/* Sloped striped royal-blue & cream overhang awning extending North (-Z) */}
      <group position={[0, 3.04, -2.62]} rotation={[0.24, 0, 0]}>
        {[-2.52, -1.68, -0.84, 0, 0.84, 1.68, 2.52].map((sx, idx) => (
          <mesh key={sx} position={[sx, 0, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.84, 0.07, 1.56]} />
            <meshStandardMaterial color={idx % 2 === 0 ? BLUE : '#f4e5c0'} roughness={0.82} />
          </mesh>
        ))}
        {/* Gold scalloped front valance */}
        <mesh position={[0, -0.1, -0.78]}>
          <boxGeometry args={[5.9, 0.16, 0.04]} />
          <meshStandardMaterial color={GOLD} roughness={0.7} />
        </mesh>
      </group>
      {/* Side iron brackets supporting awning */}
      {[-2.76, 2.76].map((bx) => (
        <mesh key={`br-${bx}`} position={[bx, 2.86, -2.42]} rotation={[-0.68, 0, 0]}>
          <boxGeometry args={[0.06, 0.06, 1.1]} />
          <meshStandardMaterial color={STEEL} metalness={0.72} roughness={0.35} />
        </mesh>
      ))}

      {/* Main readable 3D Signboard facing North toward the connecting road */}
      <Signboard
        position={[0, 4.02, -2.02]}
        rotation={[0, Math.PI, 0]}
        width={5.6}
        height={1.06}
        lines={['Campus Snacks & Beverages', 'ChemE – Civil Break Corner']}
        color="#ffffff"
        background={DEEP_BLUE}
        border
        subScale={0.42}
        glow={0.34}
      />

      {/* Side-wall Menu Board (West wall facing Civil & EEE walkway + small front pillar copy) */}
      <group position={[-2.94, 1.92, -0.45]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.56, 1.94, 0.06]} />
          <meshStandardMaterial color={GOLD} metalness={0.55} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0, 0.036]}>
          <planeGeometry args={[1.44, 1.82]} />
          <meshStandardMaterial map={tex.menu} roughness={0.52} emissive="#ffeaad" emissiveMap={tex.menu} emissiveIntensity={0.22} />
        </mesh>
      </group>
      {/* Readable Menu Board facing North beside the counter (East front pillar) */}
      <group position={[2.76, 1.95, -2.02]} rotation={[0, Math.PI, 0]}>
        <mesh>
          <boxGeometry args={[0.78, 0.98, 0.05]} />
          <meshStandardMaterial color={GOLD} metalness={0.55} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <planeGeometry args={[0.7, 0.9]} />
          <meshStandardMaterial map={tex.menu} roughness={0.52} emissive="#ffeaad" emissiveMap={tex.menu} emissiveIntensity={0.24} />
        </mesh>
      </group>

      {/* Glass Snack Display Case on left counter (puffs, samosas, biscuit jars) */}
      <group position={[-1.4, COUNTER_TOP_Y, -1.78]}>
        {/* Chrome base & corners */}
        <mesh position={[0, 0.025, 0]}>
          <boxGeometry args={[1.9, 0.05, 0.56]} />
          <meshStandardMaterial color="#cfd6de" metalness={0.78} roughness={0.26} />
        </mesh>
        {[-0.92, 0.92].map((cx) =>
          [-0.25, 0.25].map((cz) => (
            <mesh key={`${cx}-${cz}`} position={[cx, 0.38, cz]}>
              <boxGeometry args={[0.04, 0.72, 0.04]} />
              <meshStandardMaterial color="#b9c2cc" metalness={0.82} roughness={0.22} />
            </mesh>
          )),
        )}
        {/* Two inner steel snack trays */}
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[1.82, 0.02, 0.48]} />
          <meshStandardMaterial color="#dde2e7" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.46, 0]}>
          <boxGeometry args={[1.82, 0.02, 0.48]} />
          <meshStandardMaterial color="#dde2e7" metalness={0.72} roughness={0.28} />
        </mesh>
        {/* Golden triangular samosas on lower tray */}
        {[-0.68, -0.46, -0.24, -0.02].map((sx) => (
          <mesh key={`sam-${sx}`} position={[sx, 0.28, 0.06]} rotation={[0, 0.35, 0]} castShadow>
            <coneGeometry args={[0.072, 0.11, 4]} />
            <meshStandardMaterial color="#d48c28" roughness={0.78} />
          </mesh>
        ))}
        {/* Flaky egg/veg puffs on lower right */}
        {[0.28, 0.52, 0.74].map((px) => (
          <mesh key={`puff-${px}`} position={[px, 0.265, 0.02]} castShadow>
            <boxGeometry args={[0.15, 0.068, 0.11]} />
            <meshStandardMaterial color="#c97b28" roughness={0.76} />
          </mesh>
        ))}
        {/* Top tray biscuit jars with bright lids */}
        {[-0.6, -0.22, 0.18, 0.58].map((jx, idx) => (
          <group key={`jar-${jx}`} position={[jx, 0.56, 0]}>
            <mesh>
              <cylinderGeometry args={[0.085, 0.082, 0.18, 12]} />
              <meshStandardMaterial color={['#f2c572', '#a86434', '#f4d35e', '#d67846'][idx]} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.1, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 0.032, 12]} />
              <meshStandardMaterial color={[BLUE, '#c81e1e', GOLD, '#1f7a4c'][idx]} roughness={0.45} />
            </mesh>
          </group>
        ))}
        {/* Clear glass case shell */}
        <mesh position={[0, 0.39, 0]}>
          <boxGeometry args={[1.88, 0.68, 0.54]} />
          <meshStandardMaterial color="#d8f0ff" transparent opacity={0.2} roughness={0.1} metalness={0.15} depthWrite={false} />
        </mesh>
      </group>

      {/* Glowing Glass-Door Beverage Cooler visible right behind the east half of the counter */}
      <group position={[1.82, PLINTH_Y, -0.28]}>
        <mesh position={[0, 1.04, 0.28]} castShadow>
          <boxGeometry args={[1.16, 2.08, 0.16]} />
          <meshStandardMaterial color="#252c36" metalness={0.62} roughness={0.36} />
        </mesh>
        {[-0.54, 0.54].map((cx) => (
          <mesh key={`cw-${cx}`} position={[cx, 1.04, 0]}>
            <boxGeometry args={[0.08, 2.08, 0.68]} />
            <meshStandardMaterial color="#252c36" metalness={0.62} roughness={0.36} />
          </mesh>
        ))}
        {/* Glowing cool cyan-white interior backplate */}
        <mesh position={[0, 0.96, 0.18]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.0, 1.78]} />
          <meshStandardMaterial
            ref={coolerMatRef}
            color="#d8f8ff"
            emissive="#88e5ff"
            emissiveIntensity={0.85}
            roughness={0.3}
          />
        </mesh>
        {/* Backlit header strip */}
        <mesh position={[0, 1.98, -0.34]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[1.06, 0.2]} />
          <meshStandardMaterial map={tex.cooler} emissive="#9beeff" emissiveMap={tex.cooler} emissiveIntensity={0.95} roughness={0.35} />
        </mesh>
        {/* 4 racks of chilled colorful bottles & cans */}
        {[0.32, 0.72, 1.12, 1.52].map((ry, ri) => (
          <group key={ry} position={[0, ry, -0.02]}>
            <mesh>
              <boxGeometry args={[0.98, 0.025, 0.42]} />
              <meshStandardMaterial color="#d4dce3" metalness={0.75} roughness={0.28} />
            </mesh>
            {[-0.36, -0.18, 0, 0.18, 0.36].map((bx, bi) => (
              <mesh key={bx} position={[bx, 0.125, -0.04]}>
                <cylinderGeometry args={[0.042, 0.048, ri % 2 === 0 ? 0.21 : 0.15, 10]} />
                <meshStandardMaterial color={DRINK_COLORS[(ri * 3 + bi) % DRINK_COLORS.length]} roughness={0.26} metalness={0.18} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Glass cooler door */}
        <mesh position={[0, 0.96, -0.34]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.98, 1.76]} />
          <meshStandardMaterial color="#ccf2ff" transparent opacity={0.18} roughness={0.08} metalness={0.2} depthWrite={false} />
        </mesh>
      </group>

      {/* Warm overhead pendant lamps under awning + 1 interior lamp */}
      {[
        [-1.7, 2.58, -2.55],
        [0, 2.58, -2.55],
        [1.7, 2.58, -2.55],
        [0, 2.75, -0.5],
      ].map(([lx, ly, lz], i) => (
        <group key={`lamp-${i}`} position={[lx, ly, lz]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.016, 0.016, 0.56, 6]} />
            <meshStandardMaterial color={STEEL} roughness={0.5} />
          </mesh>
          <mesh>
            <coneGeometry args={[0.2, 0.15, 10]} />
            <meshStandardMaterial color={DEEP_BLUE} metalness={0.45} roughness={0.42} />
          </mesh>
          <mesh position={[0, -0.055, 0]}>
            <sphereGeometry args={[0.068, 8, 8]} />
            <meshStandardMaterial
              ref={i === 1 ? bulbMatRef : undefined}
              color="#fff3c4"
              emissive="#ffc966"
              emissiveIntensity={1.25}
              roughness={0.25}
            />
          </mesh>
        </group>
      ))}
      <pointLight ref={lampRef} position={[0, 2.55, -2.75]} color="#ffd28a" intensity={2.0} distance={24} decay={2} />

      {/* Two cozy round hangout café tables flanking the front patio aisle (clear of bench knees!) */}
      <CafeTable x={-2.05} z={-6.2} />
      <CafeTable x={2.05} z={-6.2} />

      {/* Shaded patio pergola canopy ribs spanning high over West & East benches (no path blocking) */}
      {[-3.95, 3.95].map((px) => (
        <group key={`perg-${px}`}>
          {[-7.55, -4.85].map((pz) => (
            <mesh key={pz} position={[px, 1.48, pz]} castShadow>
              <boxGeometry args={[0.14, 2.96, 0.14]} />
              <meshStandardMaterial color="#6e4726" roughness={0.82} />
            </mesh>
          ))}
          <mesh position={[px * 0.88, 2.98, -6.2]} castShadow>
            <boxGeometry args={[1.15, 0.1, 3.1]} />
            <meshStandardMaterial color="#8c5e35" roughness={0.82} />
          </mesh>
          <mesh position={[px * 0.88, 3.06, -6.2]}>
            <boxGeometry args={[1.22, 0.05, 3.18]} />
            <meshStandardMaterial color="#216a64" roughness={0.78} />
          </mesh>
        </group>
      ))}

      {/* Patio shade umbrella over South bench (pole behind bench at local z = +6.15 so seat stays clear!) */}
      <group position={[0, PATIO_Y, 6.2]}>
        <mesh position={[0, 1.32, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.05, 2.64, 8]} />
          <meshStandardMaterial color={STEEL} metalness={0.65} roughness={0.38} />
        </mesh>
        <mesh position={[0, 2.68, -0.35]} castShadow receiveShadow>
          <coneGeometry args={[1.65, 0.56, 8]} />
          <meshStandardMaterial color={BLUE} roughness={0.8} />
        </mesh>
        <mesh position={[0, 2.98, -0.35]}>
          <sphereGeometry args={[0.08, 8, 6]} />
          <meshStandardMaterial color={GOLD} roughness={0.45} metalness={0.5} />
        </mesh>
      </group>

      {/* Friendly shopkeeper NPC standing behind the serving counter (Unified AvatarLite, facing North!) */}
      <group position={[-0.25, PLINTH_Y, -0.6]} rotation={[0, 0, 0]}>
        <AvatarLite
          colors={{ skin: '#8a5a3c', hair: '#1d1613', top: '#0b3d91', bottom: '#2b3550' }}
          pose="idle"
        />
        <mesh position={[0, 1.02, -0.14]}>
          <boxGeometry args={[0.28, 0.48, 0.03]} />
          <meshStandardMaterial color="#f4f1ea" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.69, 0]}>
          <cylinderGeometry args={[0.12, 0.13, 0.08, 12]} />
          <meshStandardMaterial color={GOLD} roughness={0.62} />
        </mesh>
      </group>

      {/* Student NPC pausing beside the counter looking at the chilled beverage cooler */}
      <group position={[2.15, PATIO_Y, -3.35]} rotation={[0, Math.PI, 0]}>
        <AvatarLite
          colors={{ skin: '#a9744f', hair: '#120f0e', top: '#f4f1ea', bottom: '#2b3550' }}
          pose="idle"
          backpack
        />
      </group>

      {/* Tight non-overlapping colliders (2.15 m walkways left clear on both West and East sides!) */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[2.9, 1.65, 2.0]} position={[0, 1.65, 0]} />
        <CuboidCollider args={[0.38, 0.36, 0.38]} position={[-2.05, 0.42, -6.2]} />
        <CuboidCollider args={[0.38, 0.36, 0.38]} position={[2.05, 0.42, -6.2]} />
        <CuboidCollider args={[0.09, 1.48, 0.09]} position={[-3.95, 1.48, -7.55]} />
        <CuboidCollider args={[0.09, 1.48, 0.09]} position={[-3.95, 1.48, -4.85]} />
        <CuboidCollider args={[0.09, 1.48, 0.09]} position={[3.95, 1.48, -7.55]} />
        <CuboidCollider args={[0.09, 1.48, 0.09]} position={[3.95, 1.48, -4.85]} />
      </RigidBody>
    </group>
  )
}
