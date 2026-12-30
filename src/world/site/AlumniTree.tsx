import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Batch, BatchMesh, Colliders, Signboard, kitUniforms, rng, type BoxCollider } from '../../kit'
import { ALUMNI_TREE } from '../ssnLandmarks'

/**
 * Grand SSN Alumni Memories Tree beside the Main Auditorium east door (`[285, -82.1]`):
 * - Grounded multi-trunk gnarled banyan/rain-tree base (`y = -0.20..4.2 m`) + flaring buttress roots
 * - Wide lush layered `InstancedMesh` canopy (`r ≈ 7.8 m, y = 3.8..9.6 m`)
 * - Circular cream stone seating bench (`r = 2.6..3.4 m, y = -0.20..0.48 m`) with solid colliders
 * - Warm string-light garlands + gently swaying hanging amber memory ribbons & wooden plaques
 * - Stone-paved apron + straight walkway connecting Main Auditorium east door (`[271.5, -82.1]`)
 * - Crisp `Signboard` prompting visitors to press `E` (wired to live Supabase `plaque_memories` in `SetPieces.tsx`)
 */
export function AlumniTree() {
  const ribbonsRef = useRef<THREE.Group>(null)
  const lightRef = useRef<THREE.PointLight>(null)

  const data = useMemo(() => {
    const b = new Batch()
    const [tx, tz] = ALUMNI_TREE.center // [285, -82.1]
    const colliders: BoxCollider[] = []
    const r = rng(1996)

    // 1. Stone apron (`r = 4.6 m`) + straight walkway directly from Main Auditorium east door (`[271.5, -82.1]`).
    b.geometry('concrete', new THREE.CircleGeometry(4.6, 40).rotateX(-Math.PI / 2), [tx, 0.056, tz], { color: '#d8d2c6' })
    b.geometry('concrete', new THREE.RingGeometry(4.42, 4.72, 40).rotateX(-Math.PI / 2), [tx, 0.06, tz], { color: '#c4b89c' })
    // Straight stone path x = 271.5..281.5, z = -83.8..-80.4.
    b.quad('approach', [[271.5, 0.058, -80.4], [282.0, 0.058, -80.4], [282.0, 0.058, -83.8], [271.5, 0.058, -83.8]], { color: '#dcd6ca' })
    b.box('concrete', [276.7, 0.062, -80.32], [10.4, 0.02, 0.14], { color: '#c6bfb2' })
    b.box('concrete', [276.7, 0.062, -83.88], [10.4, 0.02, 0.14], { color: '#c6bfb2' })

    // 2. Sculptural multi-trunk gnarled bark base + buttress roots reaching y = -0.20 solidly.
    const barkColors = ['#4d3829', '#5a4230', '#443023']
    b.tube('timber', [tx, -0.2, tz], [tx, 4.4, tz], 0.92, { r2: 0.62, seg: 10, caps: true, color: barkColors[0] })
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.18
      const rootCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx + Math.cos(a) * 1.65, -0.2, tz + Math.sin(a) * 1.65),
        new THREE.Vector3(tx + Math.cos(a) * 1.05, 0.85, tz + Math.sin(a) * 1.05),
        new THREE.Vector3(tx + Math.cos(a + 0.25) * 0.55, 2.8, tz + Math.sin(a + 0.25) * 0.55),
        new THREE.Vector3(tx + Math.cos(a + 0.4) * 1.9, 4.7, tz + Math.sin(a + 0.4) * 1.9),
        new THREE.Vector3(tx + Math.cos(a + 0.48) * 4.4, 5.9 + (i % 2) * 0.5, tz + Math.sin(a + 0.48) * 4.4),
      ])
      b.geometry('timber', new THREE.TubeGeometry(rootCurve, 18, 0.28, 7, false), [0, 0, 0], { color: barkColors[i % barkColors.length] })
    }
    // Secondary boughs spreading wide beneath the canopy dome.
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.52
      const limb = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx + Math.cos(a) * 0.4, 3.8, tz + Math.sin(a) * 0.4),
        new THREE.Vector3(tx + Math.cos(a) * 3.1, 5.3, tz + Math.sin(a) * 3.1),
        new THREE.Vector3(tx + Math.cos(a + 0.15) * 5.8, 6.2 + (i % 2) * 0.4, tz + Math.sin(a + 0.15) * 5.8),
      ])
      b.geometry('timber', new THREE.TubeGeometry(limb, 14, 0.19, 6, false), [0, 0, 0], { color: '#533c2c' })
    }

    // 3. Circular cream stone seating bench (`r = 2.6..3.4 m, y = -0.20..0.48 m`) around trunk!
    const ringPts = (rIn: number, rOut: number, y0: number, y1: number) => {
      const shape = new THREE.Shape()
      shape.absarc(0, 0, rOut, 0, Math.PI * 2, false)
      const hole = new THREE.Path()
      hole.absarc(0, 0, rIn, 0, Math.PI * 2, true)
      shape.holes.push(hole)
      const g = new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 32 })
      g.rotateX(-Math.PI / 2)
      g.translate(tx, y0, tz)
      g.computeVertexNormals()
      return g
    }
    b.geometry('concrete', ringPts(2.72, 3.28, -0.2, 0.4), [0, 0, 0], { color: '#cbc4b6' })
    b.geometry('stone', ringPts(2.58, 3.44, 0.4, 0.5), [0, 0, 0], { color: '#efe9dc' })
    // Subtle dark soil mound & marigold/jasmine border inside bench ring.
    b.geometry('earth', new THREE.CircleGeometry(2.72, 32).rotateX(-Math.PI / 2), [tx, 0.36, tz], { color: '#5b4534' })
    // Thin gold brass accent ring framing the stone bench rim.
    b.geometry('paint', new THREE.TorusGeometry(3.44, 0.035, 6, 40).rotateX(Math.PI / 2), [tx, 0.45, tz], { color: '#d99b26' })

    // Solid octagonal collider wrapping trunk + stone bench (walk up cleanly to r = 3.55 m!).
    const side = 3.4 * 1.847759
    const q45 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4)
    colliders.push(
      { p: [tx, 1.0, tz], h: [side / 2, 1.2, side / 2] },
      { p: [tx, 1.0, tz], h: [side / 2, 1.2, side / 2], q: [q45.x, q45.y, q45.z, q45.w] },
    )

    // Warm base ground glow pool underneath the banyan canopy.
    b.quad('lampPool', [[tx - 8.5, 0.072, tz + 8.5], [tx + 8.5, 0.072, tz + 8.5], [tx + 8.5, 0.072, tz - 8.5], [tx - 8.5, 0.072, tz - 8.5]], {
      uv: [[0, 0], [1, 0], [1, 1], [0, 1]],
      color: '#ffdb8a',
    })

    // 4. Warm golden string-light garlands draped under the canopy (`r = 4.5..7.2 m`).
    for (let gIdx = 0; gIdx < 12; gIdx++) {
      const a0 = (gIdx / 12) * Math.PI * 2
      const a1 = ((gIdx + 1) / 12) * Math.PI * 2
      const rad = 6.2
      const pts: THREE.Vector3[] = []
      for (let k = 0; k <= 8; k++) {
        const t = k / 8
        const a = a0 + (a1 - a0) * t
        const sag = Math.sin(t * Math.PI) * 0.72
        pts.push(new THREE.Vector3(tx + Math.cos(a) * rad, 4.95 - sag, tz + Math.sin(a) * rad))
      }
      b.geometry('steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.018, 4, false), [0, 0, 0], { color: '#2b241c' })
      for (let k = 1; k < 8; k += 2) {
        const p = pts[k]
        b.box('lampGlow', [p.x, p.y - 0.08, p.z], [0.12, 0.16, 0.12], { color: '#ffd985' })
      }
    }

    // 5. Lush layered `InstancedMesh` canopy (~360 organic clusters spanning `r ≈ 7.8 m, y = 3.8..9.6 m`).
    const COUNT = 360
    const clusterGeo = new THREE.IcosahedronGeometry(0.95, 0)
    const clusterMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.0 })
    const canopyMesh = new THREE.InstancedMesh(clusterGeo, clusterMat, COUNT)
    canopyMesh.name = 'alumni-tree-canopy'
    const greens = ['#245329', '#2f652e', '#387633', '#438437', '#529239', '#204a26']
    const col = new THREE.Color()
    const inst = new THREE.Object3D()
    for (let i = 0; i < COUNT; i++) {
      const u = Math.pow(r(), 0.56) // fuller outer umbrella crown
      const rad = u * 7.8
      const a = r() * Math.PI * 2
      const domeY = Math.sqrt(Math.max(0.05, 1 - Math.pow(rad / 8.2, 2))) * 3.8
      const y = 4.2 + domeY * (0.65 + r() * 0.45) + (r() - 0.35) * 1.4
      const sx = 0.85 + r() * 0.9
      const sy = 0.55 + r() * 0.55
      const sz = 0.85 + r() * 0.9
      inst.position.set(tx + Math.cos(a) * rad, y, tz + Math.sin(a) * rad)
      inst.rotation.set(r() * 3.14, r() * 6.28, r() * 3.14)
      inst.scale.set(sx, sy, sz)
      inst.updateMatrix()
      canopyMesh.setMatrixAt(i, inst.matrix)

      col.set(y > 6.8 ? greens[3 + Math.floor(r() * 2)] : greens[Math.floor(r() * 4)])
      col.offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.06)
      canopyMesh.setColorAt(i, col)
    }
    canopyMesh.instanceMatrix.needsUpdate = true
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true
    canopyMesh.castShadow = true
    canopyMesh.receiveShadow = true

    // 6. Hanging memory ribbons & glowing wooden plaques swaying beneath canopy (`r = 3.6..6.8 m`).
    const ribbonItems: { x: number; y: number; z: number; len: number; color: string; glow: boolean }[] = []
    const ribbonColors = ['#d99b26', '#f2b824', '#0b3d91', '#e03a82', '#f7efe0', '#c2410c']
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + (r() - 0.5) * 0.14
      const rad = 3.6 + r() * 3.2
      const topY = 4.65 + (r() - 0.5) * 0.65
      ribbonItems.push({
        x: Math.cos(a) * rad,
        y: topY,
        z: Math.sin(a) * rad,
        len: 0.75 + r() * 0.95,
        color: ribbonColors[i % ribbonColors.length],
        glow: i % 3 === 0,
      })
    }

    // Small signboard stand post on the west approach facing Main Auditorium door!
    const sx = tx - 4.8
    const sz = tz + 2.8
    b.box('steel', [sx, 0.9, sz], [0.1, 1.8, 0.1], { color: '#072863' })
    b.box('concrete', [sx, 0.06, sz], [0.55, 0.24, 0.55], { color: '#d0cabd' })
    colliders.push({ p: [sx, 0.9, sz], h: [0.35, 0.9, 0.35] })

    return {
      b,
      tx,
      tz,
      signPos: [sx, 2.0, sz] as [number, number, number],
      canopyMesh,
      clusterGeo,
      clusterMat,
      colliders,
      ribbonItems,
    }
  }, [])

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime()
    if (ribbonsRef.current) {
      ribbonsRef.current.rotation.y = Math.sin(t * 0.35) * 0.015
      ribbonsRef.current.rotation.z = Math.sin(t * 0.7) * 0.01
    }
    if (lightRef.current) {
      lightRef.current.intensity = 1.2 + kitUniforms.uNight.value * 11.0
    }
  })

  useEffect(() => () => {
    data.clusterGeo.dispose()
    data.clusterMat.dispose()
  }, [data])

  return (
    <group name="ssn-alumni-memories-tree" dispose={null}>
      <BatchMesh batch={data.b} />
      <primitive object={data.canopyMesh} dispose={null} />
      <group ref={ribbonsRef} position={[data.tx, 0, data.tz]}>
        {data.ribbonItems.map((rb, idx) => (
          <group key={idx} position={[rb.x, rb.y, rb.z]}>
            <mesh position={[0, -rb.len / 2, 0]}>
              <boxGeometry args={[0.045, rb.len, 0.012]} />
              <meshStandardMaterial color={rb.color} roughness={0.65} />
            </mesh>
            <mesh position={[0, -rb.len - 0.1, 0]}>
              <boxGeometry args={[0.22, 0.16, 0.03]} />
              <meshStandardMaterial
                color={rb.glow ? '#ffe49e' : '#f4ece0'}
                emissive={rb.glow ? '#ffbe4d' : '#d99b26'}
                emissiveIntensity={rb.glow ? 0.55 : 0.12}
                roughness={0.5}
              />
            </mesh>
          </group>
        ))}
      </group>
      <Signboard
        position={data.signPos}
        rotation={[0, -Math.PI / 2, 0]}
        width={4.6}
        height={1.15}
        lines={['SSN ALUMNI MEMORIES TREE', 'Share & Read · Press E']}
        color="#fff6dd"
        background="#072863"
        border
        subScale={0.44}
        glow={0.32}
      />
      <pointLight ref={lightRef} position={[data.tx, 3.8, data.tz]} color="#ffcf7a" distance={18} decay={2} intensity={1.2} />
      <Colliders list={data.colliders} />
    </group>
  )
}
