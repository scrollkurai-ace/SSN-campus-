import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Colliders, kitUniforms, rng, useKitClock, type BoxCollider } from '../../kit'
import { makeCanvas } from '../../kit/textures'
import { FOUNTAIN } from '../ssnLandmarks'

const POOL_R = 4.25
const INNER_R = 4.02
const WATER_Y = 0.44

/** Procedural bright turquoise mosaic tile texture for the circular fountain pool floor & inner wall. */
function makeMosaicTexture(): THREE.CanvasTexture {
  const S = 512
  const [canvas, g] = makeCanvas(S, S)
  const r = rng(108)
  g.fillStyle = '#0e74a8'
  g.fillRect(0, 0, S, S)
  const cells = 16
  const step = S / cells
  const tones = ['#0da2e0', '#18b2ee', '#0a8dc9', '#25bef2', '#139bd4', '#087eb5']
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      g.fillStyle = tones[Math.floor(r() * tones.length)]
      g.fillRect(x * step + 2, y * step + 2, step - 4, step - 4)
      // Subtle highlight specular corner on wet ceramic tile.
      g.fillStyle = 'rgba(255,255,255,0.16)'
      g.fillRect(x * step + 3, y * step + 3, (step - 6) * 0.45, 3)
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(5, 5)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Procedural fluted vertical-panel grey granite texture for the outer stone basin wall & column. */
function makeFlutedStoneTexture(repeatX = 12, repeatY = 1): THREE.CanvasTexture {
  const S = 256
  const [canvas, g] = makeCanvas(S, S)
  const r = rng(311)
  g.fillStyle = '#b4b8bc'
  g.fillRect(0, 0, S, S)
  const panels = 4
  const pw = S / panels
  for (let i = 0; i < panels; i++) {
    const grad = g.createLinearGradient(i * pw, 0, (i + 1) * pw, 0)
    grad.addColorStop(0, '#8d9298')
    grad.addColorStop(0.22, '#c8ccd0')
    grad.addColorStop(0.7, '#b4b9be')
    grad.addColorStop(1, '#7e848b')
    g.fillStyle = grad
    g.fillRect(i * pw + 2, 0, pw - 4, S)
  }
  for (let k = 0; k < 280; k++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(30,36,42,0.08)'
    g.fillRect(r() * S, r() * S, 2 + r() * 4, 2 + r() * 3)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Procedural carved bands & medallions matching the reference stone globe finial (`9b812dec.jpg`). */
function makeCarvedGlobeTexture(): THREE.CanvasTexture {
  const S = 512
  const [canvas, g] = makeCanvas(S, S)
  const r = rng(519)
  g.fillStyle = '#8b9096'
  g.fillRect(0, 0, S, S)
  for (let k = 0; k < 900; k++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(25,30,36,0.1)'
    g.fillRect(r() * S, r() * S, 3 + r() * 5, 3 + r() * 5)
  }
  // Carved dark equatorial & meridian channels.
  g.strokeStyle = '#3f454d'
  g.lineWidth = 14
  g.beginPath()
  g.moveTo(0, S / 2)
  g.lineTo(S, S / 2)
  g.stroke()
  g.strokeStyle = '#b4bac0'
  g.lineWidth = 6
  for (const dy of [-18, 18]) {
    g.beginPath()
    g.moveTo(0, S / 2 + dy)
    g.lineTo(S, S / 2 + dy)
    g.stroke()
  }
  for (let i = 0; i < 6; i++) {
    const x = (i + 0.5) * (S / 6)
    g.strokeStyle = '#3f454d'
    g.lineWidth = 11
    g.beginPath()
    g.moveTo(x, 0)
    g.lineTo(x, S)
    g.stroke()
    g.strokeStyle = '#a8afb6'
    g.lineWidth = 4
    g.beginPath()
    g.moveTo(x - 10, 0)
    g.lineTo(x - 10, S)
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Shimmering white splash/mist ring where the 360° umbrella curtain hits the turquoise pool. */
function makeSplashRing(radius: number, count = 220): THREE.Mesh {
  const pos: number[] = [], corner: number[] = [], seed: number[] = [], idx: number[] = []
  const r = rng(707)
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (r() - 0.5) * 0.08
    const rr = radius + (r() - 0.5) * 0.34
    const nx = Math.cos(a) * rr
    const nz = Math.sin(a) * rr
    const size = 0.09 + r() * 0.14
    const phase = r()
    const speed = 1.6 + r() * 1.4
    const base = pos.length / 3
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(nx, WATER_Y + 0.02, nz)
      corner.push(cx, cy, size)
      seed.push(phase, speed, (r() - 0.5) * 0.14, r())
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corner, 3))
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4))
  g.setIndex(idx)
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, WATER_Y + 0.25, 0), radius + 1.2)

  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: kitUniforms.uTime, uNight: kitUniforms.uNight },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec3 aCorner;
      attribute vec4 aSeed;
      uniform float uTime;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        float t = fract(uTime * aSeed.y * 0.45 + aSeed.x);
        vLife = t;
        vUv = aCorner.xy;
        vec3 p = position;
        p.y += sin(t * 3.14159) * (0.28 + 0.24 * aSeed.w);
        p.xz += normalize(p.xz + vec2(0.001)) * (t * 0.26 - 0.06);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xy += aCorner.xy * aCorner.z * (0.75 + 1.45 * t);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uNight;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        float d = length(vUv);
        float alpha = smoothstep(1.0, 0.15, d) * sin(vLife * 3.14159) * 0.72;
        if (alpha < 0.01) discard;
        vec3 col = mix(vec3(0.95, 0.99, 1.0), vec3(1.0, 0.92, 0.78), uNight * 0.45);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  })
  const mesh = new THREE.Mesh(g, m)
  mesh.name = 'fountain-splash-ring'
  mesh.renderOrder = 4
  return mesh
}

/**
 * Exact iconic SSN Circular Umbrella Fountain at `[0, 0]` (matching reference `9b812dec.jpg`):
 * - Low circular grey fluted stone basin (`r = 4.25 m`, `y = -0.20..0.52`) + rounded coping torus rim
 * - Bright turquoise mosaic-tiled pool floor & inner wall + gently rippling translucent water (`y = 0.44`)
 * - Fluted grey stone central pedestal (`y = 0.08..2.22`) + wide saucer bowl (`r = 1.65 m`)
 * - Carved stone sphere/globe finial (`r = 0.56 m` at `y = 2.98`)
 * - 360° cascading umbrella/bell water sheet (`LatheGeometry` w/ animated streaky water shader) + splash ring
 */
export function Fountain() {
  useKitClock()
  const lightRef = useRef<THREE.PointLight>(null)

  const assets = useMemo(() => {
    const mosaic = makeMosaicTexture()
    const flutedWall = makeFlutedStoneTexture(14, 1)
    const flutedCol = makeFlutedStoneTexture(3, 1)
    const globeTex = makeCarvedGlobeTexture()

    const wallOuterGeo = new THREE.CylinderGeometry(POOL_R + 0.14, POOL_R + 0.18, 0.72, 48, 1, true)
    const wallInnerGeo = new THREE.CylinderGeometry(INNER_R, INNER_R, 0.44, 48, 1, true)
    const floorGeo = new THREE.CircleGeometry(INNER_R + 0.02, 48).rotateX(-Math.PI / 2)
    const copingGeo = new THREE.TorusGeometry(POOL_R - 0.04, 0.2, 12, 48).rotateX(Math.PI / 2)
    const waterGeo = new THREE.CircleGeometry(INNER_R, 48).rotateX(-Math.PI / 2)
    const innerTopLipGeo = new THREE.RingGeometry(INNER_R, POOL_R + 0.14, 48).rotateX(-Math.PI / 2)

    // Pedestal base plinth + fluted column + ring collars.
    const pedBaseGeo = new THREE.CylinderGeometry(0.68, 0.84, 0.26, 24)
    const colGeo = new THREE.CylinderGeometry(0.36, 0.52, 1.88, 24)
    const collarGeo = new THREE.TorusGeometry(0.49, 0.065, 8, 24).rotateX(Math.PI / 2)
    const upperCollarGeo = new THREE.TorusGeometry(0.4, 0.055, 8, 24).rotateX(Math.PI / 2)

    // Wide saucer bowl via LatheGeometry (`r = 1.65 m`, `y = 2.02..2.42`).
    const bowlPts = [
      new THREE.Vector2(0.0, 2.0),
      new THREE.Vector2(0.48, 2.02),
      new THREE.Vector2(1.08, 2.12),
      new THREE.Vector2(1.52, 2.24),
      new THREE.Vector2(1.66, 2.38),
      new THREE.Vector2(1.62, 2.44),
      new THREE.Vector2(1.38, 2.38),
      new THREE.Vector2(0.45, 2.26),
      new THREE.Vector2(0.0, 2.24),
    ]
    const bowlGeo = new THREE.LatheGeometry(bowlPts, 40)

    // Carved stone globe/sphere finial resting on neck above saucer (`r = 0.56 m` at `y = 2.98`).
    const neckGeo = new THREE.CylinderGeometry(0.28, 0.36, 0.26, 20)
    const globeGeo = new THREE.SphereGeometry(0.56, 28, 20)

    // 360° Cascading umbrella/bell water sheet curving smoothly from saucer rim to pool surface.
    const curtainPts: THREE.Vector2[] = []
    const steps = 18
    for (let i = 0; i <= steps; i++) {
      const t = i / steps // 0 at top rim -> 1 at pool surface
      const r = 1.64 + Math.pow(t, 0.72) * 0.91
      const y = 2.38 - Math.pow(t, 1.38) * (2.38 - WATER_Y)
      curtainPts.push(new THREE.Vector2(r, y))
    }
    const curtainGeo = new THREE.LatheGeometry(curtainPts, 56)

    const outerMat = new THREE.MeshStandardMaterial({ map: flutedWall, roughness: 0.82, metalness: 0.0, side: THREE.FrontSide })
    const copingMat = new THREE.MeshStandardMaterial({ color: '#cfd4d8', roughness: 0.76, metalness: 0.0 })
    const innerMat = new THREE.MeshStandardMaterial({ map: mosaic, roughness: 0.28, metalness: 0.05, side: THREE.BackSide })
    const floorMat = new THREE.MeshStandardMaterial({ map: mosaic, roughness: 0.32, metalness: 0.05 })
    const colMat = new THREE.MeshStandardMaterial({ map: flutedCol, roughness: 0.78, metalness: 0.05 })
    const darkStoneMat = new THREE.MeshStandardMaterial({ color: '#7d858e', roughness: 0.76, metalness: 0.04 })
    const bowlMat = new THREE.MeshStandardMaterial({ color: '#5c8fb5', roughness: 0.42, metalness: 0.08 })
    const globeMat = new THREE.MeshStandardMaterial({ map: globeTex, roughness: 0.8, metalness: 0.02 })

    // Gently rippling translucent turquoise water surface shader.
    const waterMat = new THREE.ShaderMaterial({
      uniforms: { uTime: kitUniforms.uTime, uNight: kitUniforms.uNight },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vPos;
        void main() {
          vPos = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uNight;
        varying vec2 vPos;
        void main() {
          float d = length(vPos);
          float r1 = sin(d * 10.0 - uTime * 3.8);
          float r2 = sin(d * 18.0 - uTime * 5.2 + atan(vPos.y, vPos.x) * 3.0) * 0.4;
          float ripple = (r1 + r2) * 0.06;
          float foam = smoothstep(0.32, 0.02, abs(d - 2.55)) * (0.48 + 0.18 * sin(uTime * 6.0 + atan(vPos.y, vPos.x) * 14.0));
          vec3 deep = vec3(0.06, 0.56, 0.86);
          vec3 bright = vec3(0.24, 0.80, 0.98);
          vec3 col = mix(deep, bright, clamp(0.45 + ripple * 2.5 + smoothstep(4.0, 0.5, d) * 0.25, 0.0, 1.0));
          col = mix(col, vec3(0.95, 0.99, 1.0), foam * 0.85);
          col = mix(col, col * vec3(0.55, 0.72, 0.88) + vec3(0.06, 0.14, 0.22), uNight * 0.72);
          float alpha = mix(0.68, 0.88, clamp(foam + d / 6.0, 0.0, 1.0));
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })

    // Animated vertical-scrolling streaky umbrella water curtain shader (double-sided, zero depth fight).
    const curtainMat = new THREE.ShaderMaterial({
      uniforms: { uTime: kitUniforms.uTime, uNight: kitUniforms.uNight },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uNight;
        varying vec2 vUv;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        float hash(float n) { return fract(sin(n) * 43758.5453); }
        void main() {
          float u = vUv.x;
          float v = vUv.y; // 0 = rim top, 1 = pool bottom
          float s1 = sin(u * 140.0 + sin(v * 7.0 - uTime * 4.5) * 1.4) * 0.5 + 0.5;
          float s2 = sin(u * 290.0 - uTime * 2.1 + v * 12.0) * 0.5 + 0.5;
          float wave = fract(v * 2.6 - uTime * 1.85 + s1 * 0.25);
          float streak = mix(0.45, 1.0, pow(s1 * 0.65 + s2 * 0.35, 0.7));
          float shimmer = 0.75 + 0.25 * smoothstep(0.0, 0.5, wave);
          float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.6);
          vec3 baseCol = mix(vec3(0.76, 0.92, 0.99), vec3(1.0, 1.0, 1.0), fresnel * 0.65 + (1.0 - v) * 0.28);
          // Warm golden-amber lantern reflection shimmering through the sheet at night!
          vec3 nightCol = mix(vec3(0.35, 0.74, 0.95), vec3(1.0, 0.84, 0.58), fresnel * 0.55 + v * 0.2);
          vec3 col = mix(baseCol, nightCol, uNight * 0.62);
          float topThick = smoothstep(0.0, 0.08, v);
          float edgeFade = mix(0.92, 0.78, v);
          float alpha = clamp((0.36 + 0.44 * streak * shimmer + 0.24 * fresnel) * edgeFade * (0.65 + 0.35 * topThick), 0.18, 0.9);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })

    const splash = makeSplashRing(2.55, 220)

    // Solid octagonal collider wrapping the stone basin rim (r = 4.35 m).
    const side = 4.35 * 1.847759
    const q45 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4)
    const colliders: BoxCollider[] = [
      { p: [0, 0.28, 0], h: [side / 2, 0.48, side / 2] },
      { p: [0, 0.28, 0], h: [side / 2, 0.48, side / 2], q: [q45.x, q45.y, q45.z, q45.w] },
    ]

    return {
      textures: [mosaic, flutedWall, flutedCol, globeTex],
      geos: [wallOuterGeo, wallInnerGeo, floorGeo, copingGeo, waterGeo, innerTopLipGeo, pedBaseGeo, colGeo, collarGeo, upperCollarGeo, bowlGeo, neckGeo, globeGeo, curtainGeo],
      mats: [outerMat, copingMat, innerMat, floorMat, colMat, darkStoneMat, bowlMat, globeMat, waterMat, curtainMat],
      wallOuterGeo, wallInnerGeo, floorGeo, copingGeo, waterGeo, innerTopLipGeo,
      pedBaseGeo, colGeo, collarGeo, upperCollarGeo, bowlGeo, neckGeo, globeGeo, curtainGeo,
      outerMat, copingMat, innerMat, floorMat, colMat, darkStoneMat, bowlMat, globeMat, waterMat, curtainMat,
      splash,
      colliders,
    }
  }, [])

  useFrame(() => {
    if (lightRef.current) {
      lightRef.current.intensity = 1.5 + kitUniforms.uNight.value * 9.5
    }
  })

  useEffect(() => () => {
    assets.geos.forEach((g) => g.dispose())
    assets.mats.forEach((m) => m.dispose())
    assets.textures.forEach((t) => t.dispose())
    assets.splash.geometry.dispose()
    ;(assets.splash.material as THREE.Material).dispose()
  }, [assets])

  return (
    <group name="ssn-circular-fountain" position={[FOUNTAIN.center[0], 0, FOUNTAIN.center[1]]} dispose={null}>
      {/* Outer fluted grey stone basin wall (-0.20..0.52) */}
      <mesh geometry={assets.wallOuterGeo} material={assets.outerMat} position={[0, 0.16, 0]} castShadow receiveShadow />
      {/* Bright turquoise mosaic tiled inner wall & pool floor */}
      <mesh geometry={assets.wallInnerGeo} material={assets.innerMat} position={[0, 0.3, 0]} receiveShadow />
      <mesh geometry={assets.floorGeo} material={assets.floorMat} position={[0, 0.08, 0]} receiveShadow />
      <mesh geometry={assets.innerTopLipGeo} material={assets.copingMat} position={[0, 0.52, 0]} receiveShadow />
      {/* Smooth rounded light-grey stone coping rim */}
      <mesh geometry={assets.copingGeo} material={assets.copingMat} position={[0, 0.52, 0]} castShadow receiveShadow />
      {/* Rippling clear turquoise water */}
      <mesh geometry={assets.waterGeo} material={assets.waterMat} position={[0, WATER_Y, 0]} renderOrder={1} />

      {/* Central fluted grey stone pedestal column + wide saucer bowl + carved stone globe finial */}
      <mesh geometry={assets.pedBaseGeo} material={assets.darkStoneMat} position={[0, 0.21, 0]} castShadow receiveShadow />
      <mesh geometry={assets.colGeo} material={assets.colMat} position={[0, 1.18, 0]} castShadow receiveShadow />
      <mesh geometry={assets.collarGeo} material={assets.darkStoneMat} position={[0, 0.72, 0]} castShadow />
      <mesh geometry={assets.upperCollarGeo} material={assets.darkStoneMat} position={[0, 1.98, 0]} castShadow />
      <mesh geometry={assets.bowlGeo} material={assets.bowlMat} castShadow receiveShadow />
      <mesh geometry={assets.neckGeo} material={assets.darkStoneMat} position={[0, 2.38, 0]} castShadow />
      <mesh geometry={assets.globeGeo} material={assets.globeMat} position={[0, 2.98, 0]} castShadow receiveShadow />

      {/* 360° Cascading Umbrella/Bell Water Sheet + White Splash/Mist Ring */}
      <mesh geometry={assets.curtainGeo} material={assets.curtainMat} renderOrder={3} />
      <primitive object={assets.splash} dispose={null} />

      {/* Subtle warm underwater/center sheen at dusk & night */}
      <pointLight ref={lightRef} position={[0, 1.5, 0]} color="#c8eeff" distance={15} decay={2} intensity={1.5} />

      <Colliders list={assets.colliders} />
    </group>
  )
}
